/**
 * ชั้นข้อมูลจริงผ่าน Supabase (ฐานข้อมูล Postgres + ล็อกอิน)
 * โครงตาราง สิทธิ์ (RLS) และฟังก์ชันอยู่ที่ supabase/migrations/0001_init.sql
 *
 * สิ่งที่ฝั่งเบราว์เซอร์ทำไม่ได้โดยตั้งใจ (ต้องทำที่เซิร์ฟเวอร์เท่านั้น):
 * - เพิ่มสิทธิ์/แพ็กเกจ  -> Edge Function payment-webhook หลังผู้ให้บริการยืนยันว่าเงินเข้า
 * - หักสิทธิ์              -> ฟังก์ชัน use_credit() ในฐานข้อมูล
 * - ตรวจโค้ดส่วนลด         -> ฟังก์ชัน check_promo() และคำนวณซ้ำใน create-checkout
 */
import { createClient } from "@supabase/supabase-js";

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

export function createSupabaseApi({ url, anonKey }) {
  if (!url || !anonKey) throw new Error("ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY");
  const sb = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

  async function toUser(authUser) {
    if (!authUser) return null;
    const { data: p } = await sb.from("profiles").select("*").eq("id", authUser.id).maybeSingle();
    const prof = p || {};
    const provider = (authUser.app_metadata && authUser.app_metadata.provider) || "email";
    const first = prof.first_name || (authUser.user_metadata && (authUser.user_metadata.full_name || authUser.user_metadata.name)) || "";
    return {
      id: authUser.id, email: authUser.email, first, last: prof.last_name || "", nick: prof.nick || "",
      phone: prof.phone || "", provider, status: prof.status || "active",
      name: prof.nick || first || authUser.email.split("@")[0]
    };
  }
  async function saveProfile(userId, profile) {
    const { error } = await sb.from("profiles").update({
      first_name: profile.first, last_name: profile.last, nick: profile.nick || null, phone: profile.phone
    }).eq("id", userId);
    fail(error, "บันทึกข้อมูลส่วนตัวไม่สำเร็จ");
  }

  return {
    mode: "supabase",
    client: sb,

    auth: {
      async current() { const { data } = await sb.auth.getUser(); return toUser(data.user); },
      onChange(cb) {
        const { data } = sb.auth.onAuthStateChange((_ev, session) => { toUser(session && session.user).then(cb); });
        return () => data.subscription.unsubscribe();
      },
      async startEmailLogin(email) {
        const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
        if (error && /signups not allowed|not found|user not found/i.test(error.message)) return { status: "no_account" };
        fail(error, "ส่งรหัสยืนยันไม่สำเร็จ ลองใหม่อีกครั้ง");
        return { status: "code_sent" };
      },
      async verifyEmailCode(email, code) {
        const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
        fail(error, "รหัสไม่ถูกต้องหรือหมดอายุ");
        return toUser(data.user);
      },
      async startSignUp(profile) {
        const { error } = await sb.auth.signInWithOtp({ email: profile.email, options: { shouldCreateUser: true } });
        fail(error, "ส่งรหัสยืนยันไม่สำเร็จ ลองใหม่อีกครั้ง");
        return { status: "code_sent" };
      },
      async completeSignUp(email, code, profile) {
        const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
        fail(error, "รหัสไม่ถูกต้องหรือหมดอายุ");
        await saveProfile(data.user.id, profile);
        return toUser(data.user);
      },
      async signInWithGoogle() {
        const redirectTo = window.location.origin + window.location.pathname;
        const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
        fail(error, "เปิดหน้าเข้าสู่ระบบ Google ไม่สำเร็จ");
        return null; // เบราว์เซอร์จะถูกพาไปหน้า Google แล้วกลับมาที่เว็บ
      },
      async signOut() { await sb.auth.signOut(); }
    },

    readings: {
      async list() {
        const { data, error } = await sb.from("readings").select("*").order("created_at", { ascending: false }).limit(500);
        fail(error, "โหลดประวัติไม่สำเร็จ");
        return data.map(mapReading);
      },
      async add(u, e) {
        const { data, error } = await sb.from("readings").insert({
          user_id: u.id, spread: e.spread, question: e.question || null, sig: e.sig, title: e.title, lines: e.lines, positions: e.positions
        }).select().single();
        fail(error, "บันทึกผลไม่สำเร็จ");
        return mapReading(data);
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
      async use(u, spread) {
        const { error } = await sb.rpc("use_credit", { p_spread: spread });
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
      demo: false,
      /** สร้างรายการชำระเงินที่เซิร์ฟเวอร์ แล้วพาไปหน้าชำระของผู้ให้บริการ */
      async purchase(_u, { product, promo, method }) {
        const { data, error } = await sb.functions.invoke("create-checkout", {
          body: { productId: product.id, promoCode: promo ? promo.code : null, method, returnUrl: window.location.origin + window.location.pathname }
        });
        if (error) {
          let msg = "เริ่มการชำระเงินไม่สำเร็จ";
          try { const b = await error.context.json(); if (b && b.error) msg = b.error; } catch (e) { /* ignore */ }
          throw new Error(msg);
        }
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
          sb.from("wall_heart_counts").select("*"),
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
