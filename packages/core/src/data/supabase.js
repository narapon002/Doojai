/**
 * ชั้นข้อมูลจริงผ่าน Supabase (ฐานข้อมูล Postgres + ล็อกอิน)
 * โครงตาราง สิทธิ์ (RLS) และฟังก์ชันอยู่ที่ supabase/migrations/0001_init.sql
 *
 * สิ่งที่ฝั่งเบราว์เซอร์ทำไม่ได้โดยตั้งใจ (ต้องทำที่เซิร์ฟเวอร์เท่านั้น):
 * - เพิ่มสิทธิ์/แพ็กเกจ  -> fulfill_payment() เรียกจาก Edge Function (create-checkout โหมดทดลอง / payment-webhook)
 *                          หรือแอดมินผ่าน admin_grant_pack() / admin_revoke_pack()
 * - หักสิทธิ์              -> ฟังก์ชัน use_credit() ในฐานข้อมูล
 * - ตรวจโค้ดส่วนลด         -> ฟังก์ชัน check_promo() และคำนวณซ้ำใน create-checkout
 */
import { createClient } from "@supabase/supabase-js";
import { validateBirth } from "../significator.js";
import { OTP_RESEND_MS, OTP_TTL_MS, OTP_MAX_TRIES } from "./local.js";

const mapPack = r => ({
  id: r.id, productId: r.product_id, name: r.name,
  four: r.quota_four, celtic: r.quota_celtic, usedFour: r.used_four, usedCeltic: r.used_celtic,
  start: r.start_at, expire: r.expire_at, revoked: r.revoked
});
const mapPayment = r => ({
  id: r.id, date: r.paid_at || r.created_at, productId: r.product_id, name: r.product_name,
  price: r.list_price, code: r.promo_code || "", amount: r.amount, method: r.method, status: r.status
});
const mapProduct = r => ({
  id: r.id, name: r.name, type: r.type, price: r.price, fullPrice: r.full_price,
  four: r.quota_four, celtic: r.quota_celtic, days: r.validity_days
});
const mapReading = r => ({
  id: r.id, at: r.created_at, spread: r.spread, question: r.question || "", sig: r.sig,
  title: r.title, lines: r.lines || [], positions: r.positions || []
});

function fail(error, msg) {
  if (error) { console.error(error); throw new Error(msg || error.message); }
}
/** แปลงข้อความผิดพลาดของ Supabase Auth เป็นภาษาไทย (ไม่บอกว่าอีเมลมีบัญชีหรือไม่) */
function authFail(error, fallback) {
  if (!error) return;
  console.error(error);
  const m = String(error.message || "");
  if (error.status === 429 || /rate limit|only request this after|too many/i.test(m)) throw new Error("ขอรหัสบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่");
  if (/expired|invalid|token/i.test(m)) throw new Error("รหัสไม่ถูกต้องหรือหมดอายุ กรุณาตรวจอีกครั้งหรือกดส่งรหัสใหม่");
  if (/network|fetch/i.test(m)) throw new Error("เชื่อมต่อไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่");
  throw new Error(fallback);
}

/* ข้อมูลฟอร์มสมัครที่รอผู้ใช้กดลิงก์ยืนยัน (โหมด link) เก็บในเครื่องชั่วคราว ผูกกับอีเมล อายุ 1 ชม. */
const PENDING_PREFIX = "doojai_pending_profile:";
const PENDING_TTL_MS = 60 * 60e3;
const pendingKey = email => PENDING_PREFIX + String(email || "").trim().toLowerCase();
function savePending(profile) {
  try { localStorage.setItem(pendingKey(profile.email), JSON.stringify({ profile, exp: Date.now() + PENDING_TTL_MS })); } catch (e) { /* ignore */ }
}
function takePending(email) {
  try {
    const k = pendingKey(email), o = JSON.parse(localStorage.getItem(k) || "null");
    if (!o) return null;
    if (!(o.exp > Date.now())) { localStorage.removeItem(k); return null; }
    return o.profile;
  } catch (e) { return null; }
}
/** ล้างข้อมูลชั่วคราว: all=true ลบทุกอีเมล (ตอนออกจากระบบ) ไม่อย่างนั้นลบเฉพาะที่หมดอายุ */
function sweepPending(all = false) {
  try {
    Object.keys(localStorage).filter(k => k.startsWith(PENDING_PREFIX)).forEach(k => {
      const o = all ? null : JSON.parse(localStorage.getItem(k) || "null");
      if (!o || !(o.exp > Date.now())) localStorage.removeItem(k);
    });
  } catch (e) { /* ignore */ }
}
const dropPending = email => { try { localStorage.removeItem(pendingKey(email)); } catch (e) { /* ignore */ } };

export function createSupabaseApi({ url, anonKey, paymentMode, emailVerify }) {
  if (!url || !anonKey) throw new Error("ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY");
  // ต้องตรงกับ PAYMENT_MODE ของ Edge Function create-checkout (ค่าตั้งต้น mock = จ่ายเงินจำลอง)
  const mockPay = (paymentMode || "mock").trim() !== "live";
  // link = ยืนยันอีเมลด้วยลิงก์ (ใช้ได้กับเทมเพลตตั้งต้นของ Supabase) / code = รหัส 6 หลัก (ต้องแก้เทมเพลต ต้องมี SMTP ของตัวเอง)
  const verifyMode = (emailVerify || "link").trim() === "code" ? "code" : "link";
  const redirectTo = () => window.location.origin + window.location.pathname;
  sweepPending();
  const sb = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

  async function toUser(authUser) {
    if (!authUser) return null;
    const { data: p } = await sb.from("profiles").select("*").eq("id", authUser.id).maybeSingle();
    const prof = p || {};
    const provider = (authUser.app_metadata && authUser.app_metadata.provider) || "email";
    const first = prof.first_name || (authUser.user_metadata && (authUser.user_metadata.full_name || authUser.user_metadata.name)) || "";
    return {
      id: authUser.id, email: authUser.email, first, last: prof.last_name || "", nick: prof.nick || "",
      phone: prof.phone || "", birth: prof.birth_date || "", provider, status: prof.status || "active",
      name: prof.nick || first || authUser.email.split("@")[0],
      // สมัครด้วยอีเมลแต่ข้อมูลยังไม่ครบ (เช่น เปิดลิงก์ยืนยันบนอุปกรณ์อื่น) หน้าเว็บจะขอให้กรอกเพิ่ม
      needsProfile: provider === "email" && !prof.birth_date
    };
  }
  /** กลับมาจากลิงก์ยืนยัน: ถ้ามีข้อมูลฟอร์มของอีเมลนี้ค้างในเครื่อง บันทึกลงโปรไฟล์แล้วลบทิ้ง */
  let applying = null;
  async function applyPending(authUser) {
    if (!authUser || !authUser.email) return;
    const prof = takePending(authUser.email);
    if (!prof) return;
    if (!applying) {
      applying = saveProfile(authUser.id, prof)
        .then(() => dropPending(authUser.email))
        .catch(e => console.error(e))
        .finally(() => { applying = null; });
    }
    await applying;
  }
  async function loadUser(authUser) { await applyPending(authUser); return toUser(authUser); }
  /**
   * บันทึกข้อมูลจากฟอร์มสมัคร (รวมวันเกิด) ผ่าน RPC complete_profile:
   * upsert แถวของตัวเอง เติมเฉพาะช่องที่ยังว่าง (สมัครซ้ำด้วยอีเมลเดิมไม่เขียนทับข้อมูลเก่า)
   */
  async function saveProfile(_userId, profile) {
    const { error } = await sb.rpc("complete_profile", {
      p_first: profile.first || null, p_last: profile.last || null, p_nick: profile.nick || null,
      p_phone: profile.phone || null, p_birth: profile.birth || null
    });
    fail(error, "บันทึกข้อมูลส่วนตัวไม่สำเร็จ");
  }
  /* หน่วงการขอรหัสซ้ำ 60 วินาทีฝั่งหน้าเว็บ (Supabase มีจำกัดของตัวเองอีกชั้น) */
  const lastSent = new Map();
  function guardResend(email, resend) {
    const t = lastSent.get(email), now = Date.now();
    if (resend && t && now - t < OTP_RESEND_MS) throw new Error(`กรุณารอ ${Math.ceil((t + OTP_RESEND_MS - now) / 1000)} วินาทีก่อนขอรหัสใหม่`);
    if (!resend && t && now - t < OTP_RESEND_MS) {
      // ส่งไปแล้ว ไม่ส่งซ้ำ ถ้ารหัสเดิมถูกล็อกก็แจ้งให้รอ
      const notice = (wrong.get(email) || 0) >= OTP_MAX_TRIES ? `กรอกรหัสผิดครบ 5 ครั้งแล้ว กรุณารอ ${Math.ceil((t + OTP_RESEND_MS - now) / 1000)} วินาทีก่อนขอรหัสใหม่` : "";
      return { status: verifyMode === "link" ? "link_sent" : "code_sent", resendAt: t + OTP_RESEND_MS, notice };
    }
    return null;
  }
  /* นับกรอกรหัสผิดฝั่งหน้าเว็บ (โหมด code) ครบ 5 ครั้งต้องขอรหัสใหม่ เหมือนโหมด local */
  const wrong = new Map();
  const lockMsg = "กรอกรหัสผิดครบ 5 ครั้งแล้ว กรุณากดส่งรหัสอีกครั้ง";
  async function verifyCode(email, code) {
    if ((wrong.get(email) || 0) >= OTP_MAX_TRIES) throw new Error(lockMsg);
    const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
    if (error) {
      const n = (wrong.get(email) || 0) + 1;
      wrong.set(email, n);
      if (n >= OTP_MAX_TRIES) throw new Error(lockMsg);
      try { authFail(error, "รหัสไม่ถูกต้องหรือหมดอายุ"); } catch (e) { throw new Error(`${e.message} (กรอกได้อีก ${OTP_MAX_TRIES - n} ครั้ง)`); }
    }
    wrong.delete(email); lastSent.delete(email);
    return data;
  }
  const sent = email => { const t = Date.now(); lastSent.set(email, t); wrong.delete(email); return { status: verifyMode === "link" ? "link_sent" : "code_sent", resendAt: t + OTP_RESEND_MS }; };

  return {
    mode: "supabase",
    client: sb,
    otp: { ttlMs: OTP_TTL_MS, resendMs: OTP_RESEND_MS, maxTries: OTP_MAX_TRIES },

    auth: {
      verifyMode,
      async current() { const { data } = await sb.auth.getUser(); return loadUser(data.user); },
      onChange(cb) {
        // ห้ามเรียก Supabase ตรง ๆ ใน callback ของ onAuthStateChange (ค้างได้) จึงเลื่อนไปทำหลัง callback จบ
        const { data } = sb.auth.onAuthStateChange((_ev, session) => {
          const au = session && session.user;
          setTimeout(() => { loadUser(au).then(cb).catch(e => console.error(e)); }, 0);
        });
        return () => data.subscription.unsubscribe();
      },
      /** กรอกข้อมูลที่ขาดหลังล็อกอิน (เติมเฉพาะช่องว่าง) */
      async updateProfile(u, profile) {
        const b = validateBirth(profile.birth);
        if (b) throw new Error(b);
        await saveProfile(u.id, profile);
        const { data } = await sb.auth.getUser();
        return toUser(data.user);
      },
      /** โหมด link: ส่งลิงก์เข้าสู่ระบบ / โหมด code: ส่งรหัส 6 หลัก */
      async startEmailLogin(email, { resend = false } = {}) {
        const skip = guardResend(email, resend);
        if (skip) return skip;
        const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, ...(verifyMode === "link" ? { emailRedirectTo: redirectTo() } : {}) } });
        if (error && /signups not allowed|not found|user not found/i.test(error.message)) return { status: "no_account" };
        authFail(error, verifyMode === "link" ? "ส่งลิงก์ยืนยันไม่สำเร็จ ลองใหม่อีกครั้ง" : "ส่งรหัสยืนยันไม่สำเร็จ ลองใหม่อีกครั้ง");
        return sent(email);
      },
      async verifyEmailCode(email, code) {
        const data = await verifyCode(email, code);
        return toUser(data.user);
      },
      /**
       * ขั้นที่ 1: ส่งรหัส 6 หลักไปอีเมล
       * Supabase สร้างแถวใน auth.users (ยังไม่ยืนยัน) ตั้งแต่ตอนส่งรหัส แต่ยังไม่มี session
       * แถวใน profiles ถูกสร้างเมื่อยืนยันรหัสแล้วเท่านั้น (trigger handle_new_user)
       */
      async startSignUp(profile, { resend = false } = {}) {
        const b = validateBirth(profile.birth);
        if (b) throw new Error(b);
        // โหมด link: เก็บข้อมูลฟอร์มไว้ในเครื่อง บันทึกลงโปรไฟล์เมื่อกลับมาจากลิงก์ด้วยอีเมลเดียวกัน
        if (verifyMode === "link") savePending({ email: profile.email, first: profile.first, last: profile.last, nick: profile.nick, phone: profile.phone, birth: profile.birth });
        const skip = guardResend(profile.email, resend);
        if (skip) return skip;
        const { error } = await sb.auth.signInWithOtp({ email: profile.email, options: { shouldCreateUser: true, ...(verifyMode === "link" ? { emailRedirectTo: redirectTo() } : {}) } });
        authFail(error, verifyMode === "link" ? "ส่งลิงก์ยืนยันไม่สำเร็จ ลองใหม่อีกครั้ง" : "ส่งรหัสยืนยันไม่สำเร็จ ลองใหม่อีกครั้ง");
        return sent(profile.email);
      },
      /** ขั้นที่ 2: ยืนยันรหัส แล้วบันทึกโปรไฟล์รวมวันเกิด */
      async completeSignUp(email, code, profile) {
        const data = await verifyCode(email, code);
        await saveProfile(data.user.id, profile);
        return toUser(data.user);
      },
      async signInWithGoogle() {
        const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });
        fail(error, "เปิดหน้าเข้าสู่ระบบ Google ไม่สำเร็จ");
        return null; // เบราว์เซอร์จะถูกพาไปหน้า Google แล้วกลับมาที่เว็บ
      },
      /** ผู้ใช้ย้อนกลับไปแก้อีเมล: ลบข้อมูลฟอร์มที่ค้างของอีเมลเดิมทันที */
      cancelPending(email) { dropPending(email); },
      async signOut() {
        sweepPending(true); // ไม่ทิ้งข้อมูลส่วนตัวของใครไว้บนเครื่อง
        await sb.auth.signOut();
      }
    },

    readings: {
      async list() {
        const { data, error } = await sb.from("readings").select("*").order("created_at", { ascending: false }).limit(500);
        fail(error, "โหลดประวัติไม่สำเร็จ");
        return data.map(mapReading);
      },
      /** e.id = รหัสการดูจากหน้าเว็บ ใช้เป็น client_key กันบันทึกซ้ำ (on conflict do nothing) */
      async add(u, e) {
        const row = { user_id: u.id, client_key: e.id || null, spread: e.spread, question: e.question || null, sig: e.sig, title: e.title, lines: e.lines, positions: e.positions };
        const { data, error } = await sb.from("readings").upsert(row, { onConflict: "user_id,client_key", ignoreDuplicates: true }).select();
        fail(error, "บันทึกผลไม่สำเร็จ");
        if (data && data.length) return mapReading(data[0]);
        // บันทึกไว้แล้ว: คืนรายการเดิม
        const old = await sb.from("readings").select("*").eq("user_id", u.id).eq("client_key", e.id).maybeSingle();
        fail(old.error, "บันทึกผลไม่สำเร็จ");
        return { ...mapReading(old.data), duplicate: true };
      },
      async remove(_u, id) { const { error } = await sb.from("readings").delete().eq("id", id); fail(error, "ลบไม่สำเร็จ"); },
      async clear(u) { const { error } = await sb.from("readings").delete().eq("user_id", u.id); fail(error, "ลบไม่สำเร็จ"); }
    },

    /** สมุดระบายใจ: ผู้ใช้ที่ยังไม่ล็อกอินเก็บในเครื่องเท่านั้น */
    journal: {
      async list(u) {
        if (!u) return JSON.parse(localStorage.getItem("tarot_journal:_guest") || "[]");
        const { data, error } = await sb.from("journal_entries").select("*").order("created_at", { ascending: false }).limit(200);
        fail(error, "โหลดสมุดไม่สำเร็จ");
        return data.map(r => ({ id: r.id, at: r.created_at, text: r.text, ctx: r.ctx || "" }));
      },
      async add(u, entry) {
        if (!u) {
          const e = JSON.parse(localStorage.getItem("tarot_journal:_guest") || "[]");
          e.unshift(entry); localStorage.setItem("tarot_journal:_guest", JSON.stringify(e.slice(0, 200)));
          return entry;
        }
        const { error } = await sb.from("journal_entries").insert({ user_id: u.id, text: entry.text, ctx: entry.ctx || null });
        fail(error, "บันทึกไม่สำเร็จ");
        return entry;
      },
      async remove(u, id) {
        if (!u) {
          const e = JSON.parse(localStorage.getItem("tarot_journal:_guest") || "[]").filter(x => x.id !== id);
          localStorage.setItem("tarot_journal:_guest", JSON.stringify(e));
          return;
        }
        const { error } = await sb.from("journal_entries").delete().eq("id", id);
        fail(error, "ลบไม่สำเร็จ");
      }
    },

    credits: {
      async get() {
        const [pk, pay] = await Promise.all([
          sb.from("packs").select("*").order("created_at", { ascending: true }),
          sb.from("payments").select("*").in("status", ["paid", "refunded"]).order("created_at", { ascending: false })
        ]);
        fail(pk.error, "โหลดสิทธิ์ไม่สำเร็จ"); fail(pay.error, "โหลดประวัติการซื้อไม่สำเร็จ");
        return { packs: pk.data.map(mapPack), payments: pay.data.map(mapPayment) };
      },
      /** key = รหัสการดูดวง use_credit() จะไม่หักซ้ำถ้าเคยหักด้วย key นี้แล้ว */
      async use(u, spread, key) {
        const { error } = await sb.rpc("use_credit", { p_spread: spread, p_key: key || null });
        if (error && /ไม่มีสิทธิ์คงเหลือ/.test(error.message)) { const err = new Error("ไม่มีสิทธิ์คงเหลือ"); err.code = "no_credit"; throw err; }
        fail(error, "หักสิทธิ์ไม่สำเร็จ");
        return this.get(u);
      }
    },

    catalog: {
      async products() {
        const { data, error } = await sb.from("products").select("*").eq("active", true).order("sort");
        fail(error, "โหลดราคาไม่สำเร็จ");
        return data.map(mapProduct);
      },
      async checkPromo(code, productId) {
        const { data, error } = await sb.rpc("check_promo", { p_code: code, p_product: productId });
        if (error) return { ok: false, error: "ตรวจโค้ดไม่สำเร็จ" };
        const r = Array.isArray(data) ? data[0] : data;
        if (!r || !r.ok) return { ok: false, error: (r && r.reason) || "ไม่พบโค้ดนี้", start: r && r.start_date };
        return { ok: true, promo: { code, type: r.type, value: r.value } };
      }
    },

    checkout: {
      demo: mockPay,
      mode: mockPay ? "mock" : "live",
      /**
       * สร้างรายการชำระเงินที่เซิร์ฟเวอร์ (ราคาและโค้ดตรวจที่เซิร์ฟเวอร์)
       * โหมดทดลอง: เซิร์ฟเวอร์ให้สิทธิ์ทันที คืน { status: "paid", pack }
       * โหมดจริง: คืน { status: "redirect", url } ไปหน้าชำระของผู้ให้บริการ
       */
      async purchase(_u, { product, promo, method }) {
        const { data, error } = await sb.functions.invoke("create-checkout", {
          body: { productId: product.id, promoCode: promo ? promo.code : null, method, clientMode: mockPay ? "mock" : "live", returnUrl: window.location.origin + window.location.pathname }
        });
        if (error) {
          let msg = "เริ่มการชำระเงินไม่สำเร็จ";
          try { const b = await error.context.json(); if (b && b.error) msg = b.error; } catch (e) { /* ignore */ }
          throw new Error(msg);
        }
        // เซิร์ฟเวอร์ตอบโหมดของตัวเองกลับมา ต้องตรงกับที่หน้าเว็บแสดง (ป้ายทดลอง) ไม่ตรงให้หยุด
        if (data && data.mode && data.mode !== (mockPay ? "mock" : "live")) throw new Error("โหมดชำระเงินของเว็บกับเซิร์ฟเวอร์ไม่ตรงกัน กรุณาติดต่อผู้ดูแล");
        if (data && data.status === "paid" && data.pack) return { status: "paid", pack: data.pack };
        if (data && data.url) return { status: "redirect", url: data.url };
        throw new Error("ผู้ให้บริการชำระเงินไม่ได้ส่งลิงก์ชำระเงินกลับมา");
      }
    },

    wall: {
      available: true,
      async load(u) {
        const [pub, mine, counts, hearts] = await Promise.all([
          sb.from("wall_posts").select("id,text,reply_to,from_admin,created_at,status").eq("status", "published").order("created_at", { ascending: false }).limit(300),
          u ? sb.from("wall_posts").select("id,text,reply_to,from_admin,created_at,status").eq("author", u.id).eq("status", "pending") : { data: [] },
          sb.rpc("wall_heart_counts"),
          u ? sb.from("wall_hearts").select("post_id").eq("user_id", u.id) : { data: [] }
        ]);
        fail(pub.error, "โหลดกำแพงไม่สำเร็จ");
        const c = {}; (counts.data || []).forEach(r => (c[r.post_id] = r.hearts));
        const my = {}; (hearts.data || []).forEach(r => (my[r.post_id] = true));
        const map = r => ({ id: r.id, text: r.text, replyTo: r.reply_to, fromAdmin: r.from_admin, at: r.created_at, pending: r.status === "pending" });
        return { posts: pub.data.map(map), mine: (mine.data || []).map(map), hearts: c, myHearts: my };
      },
      async submit(u, text, replyTo) {
        const { error } = await sb.from("wall_posts").insert({ author: u.id, text, reply_to: replyTo || null });
        fail(error, "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง");
      },
      async setHeart(u, postId, on) {
        const q = on
          ? sb.from("wall_hearts").insert({ post_id: postId, user_id: u.id })
          : sb.from("wall_hearts").delete().eq("post_id", postId).eq("user_id", u.id);
        const { error } = await q;
        fail(error, "ส่งกำลังใจไม่สำเร็จ");
      }
    }
  };
}
