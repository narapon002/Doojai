/**
 * ชั้นข้อมูลแบบต้นแบบ: เก็บทุกอย่างใน localStorage ของเบราว์เซอร์
 * - ล็อกอินและจ่ายเงินเป็นแบบจำลอง รหัสยืนยัน 6 หลักสุ่มใหม่ทุกครั้งและแสดงบนหน้าเว็บ (ไม่ได้ส่งอีเมลจริง)
 * - ใช้คีย์เดียวกับเว็บต้นแบบเดิม ข้อมูลที่ทดลองไว้จึงยังอยู่
 * ห้ามใช้โหมดนี้รับเงินจริง
 */
import { DEFAULT_PRODUCTS, DEFAULT_PROMOS, livePacks } from "../catalog.js";
import { localToday, validateBirth } from "../significator.js";
import { uid } from "../format.js";

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
};

/* กติการหัสยืนยัน (ใช้ค่าเดียวกันในโหมด supabase ฝั่งหน้าเว็บ) */
export const OTP_TTL_MS = 10 * 60e3;
export const OTP_RESEND_MS = 60e3;
export const OTP_MAX_TRIES = 5;

const normEmail = e => String(e || "").trim().toLowerCase();
const accounts = () => store.get("tarot_accounts", {});
const findAccount = email => { const a = accounts(), em = normEmail(email); return a[em] || Object.values(a).find(x => normEmail(x.email) === em) || null; };
const saveAccount = acc => { const a = accounts(); a[normEmail(acc.email)] = { ...acc, email: normEmail(acc.email) }; store.set("tarot_accounts", a); };
const toUser = acc => { const email = normEmail(acc.email); return { ...acc, email, id: email, name: acc.nick || acc.first || email.split("@")[0] }; };
const entKey = u => "tarot_ent:" + normEmail(u.email);
const loadEnt = u => { const e = store.get(entKey(u), null) || {}; return { packs: e.packs || [], payments: e.payments || [], uses: e.uses || {} }; };
const histKey = u => "tarot_h:" + normEmail(u.email);

/** สุ่มรหัส 6 หลักแบบไม่เอนเอียง ด้วย crypto.getRandomValues */
function randomCode() {
  const buf = new Uint32Array(1);
  do { crypto.getRandomValues(buf); } while (buf[0] >= 4294000000);
  return String(buf[0] % 1e6).padStart(6, "0");
}
const waitSec = ms => Math.ceil(ms / 1000);

export function createLocalApi() {
  const listeners = new Set();
  const emit = u => listeners.forEach(cb => cb(u));
  const setUser = acc => { const u = toUser(acc); store.set("tarot_user", u); emit(u); return u; };

  /* รหัสยืนยันที่รออยู่ เก็บในหน่วยความจำเท่านั้น (รีโหลดแล้วต้องขอใหม่) ยังไม่สร้างบัญชีจนกว่ารหัสถูก */
  const pending = new Map();
  function issueCode(email, purpose, profile, resend) {
    const now = Date.now(), old = pending.get(email);
    // ภายใน 60 วินาทีหลังส่งรหัสล่าสุด ห้ามออกรหัสใหม่ทุกกรณี (ขอส่งใหม่, ถูกล็อก, ต่างประเภท)
    if (old && now - old.sentAt < OTP_RESEND_MS) {
      const wait = `กรุณารอ ${waitSec(old.sentAt + OTP_RESEND_MS - now)} วินาทีก่อนขอรหัสใหม่`;
      if (resend || old.purpose !== purpose) throw new Error(wait);
      // กดถัดไปซ้ำ: กลับไปที่รหัสเดิม ไม่สุ่มใหม่ ถ้ารหัสเดิมถูกล็อกก็ยังล็อกอยู่จนขอใหม่ได้
      old.profile = profile || old.profile;
      const locked = old.tries >= OTP_MAX_TRIES ? `กรอกรหัสผิดครบ 5 ครั้งแล้ว ${wait}` : "";
      return { status: "code_sent", demoCode: old.code, resendAt: old.sentAt + OTP_RESEND_MS, notice: locked };
    }
    const rec = { code: randomCode(), purpose, profile: profile || null, sentAt: now, exp: now + OTP_TTL_MS, tries: 0 };
    pending.set(email, rec);
    return { status: "code_sent", demoCode: rec.code, resendAt: now + OTP_RESEND_MS };
  }
  function checkCode(email, code, purpose) {
    const rec = pending.get(email);
    if (!rec || rec.purpose !== purpose) throw new Error("ไม่พบรหัสยืนยัน กรุณากดส่งรหัสใหม่");
    if (Date.now() > rec.exp) throw new Error("รหัสหมดอายุแล้ว กรุณากดส่งรหัสอีกครั้ง");
    if (rec.tries >= OTP_MAX_TRIES) throw new Error("กรอกรหัสผิดครบ 5 ครั้งแล้ว กรุณากดส่งรหัสอีกครั้ง");
    if (String(code) !== rec.code) {
      rec.tries++;
      const left = OTP_MAX_TRIES - rec.tries;
      throw new Error(left > 0 ? `รหัสไม่ถูกต้อง กรอกได้อีก ${left} ครั้ง` : "กรอกรหัสผิดครบ 5 ครั้งแล้ว กรุณากดส่งรหัสอีกครั้ง");
    }
    pending.delete(email);
    return rec;
  }
  function checkProfile(p) {
    const b = validateBirth(p && p.birth);
    if (b) throw new Error(b);
  }

  return {
    mode: "local",
    /* โหมด local แสดงรหัส 6 หลักบนจอเสมอ */
    otp: { ttlMs: OTP_TTL_MS, resendMs: OTP_RESEND_MS, maxTries: OTP_MAX_TRIES },
    auth: {
      verifyMode: "code",
      async current() {
        const u = store.get("tarot_user", null);
        if (!u || !u.email) { if (u) store.del("tarot_user"); return null; }
        const acc = findAccount(u.email);
        if (!acc) { store.del("tarot_user"); return null; } // บัญชีถูกลบไปแล้ว
        return toUser(acc);
      },
      onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
      async startEmailLogin(email, { resend = false } = {}) {
        const em = normEmail(email);
        if (!findAccount(em)) return { status: "no_account" };
        return issueCode(em, "login", null, resend);
      },
      async verifyEmailCode(email, code) {
        const em = normEmail(email);
        checkCode(em, code, "login");
        const acc = findAccount(em);
        if (!acc) throw new Error("ไม่พบบัญชีนี้");
        return setUser(acc);
      },
      /** ขั้นที่ 1 ของการสมัครด้วยอีเมล: ตรวจข้อมูลแล้วออกรหัส ยังไม่สร้างบัญชี */
      async startSignUp(profile, { resend = false } = {}) {
        const em = normEmail(profile.email);
        if (findAccount(em)) throw new Error("อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบแทน");
        checkProfile(profile);
        return issueCode(em, "signup", { ...profile, email: em }, resend);
      },
      /** ขั้นที่ 2: รหัสถูกจึงสร้างบัญชีและเข้าสู่ระบบ */
      async completeSignUp(email, code, profile) {
        const em = normEmail(email);
        const rec = checkCode(em, code, "signup");
        if (findAccount(em)) throw new Error("อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบแทน");
        const p = { ...(rec.profile || {}), ...(profile || {}) };
        checkProfile(p);
        const acc = { email: em, first: p.first, last: p.last, nick: p.nick || "", phone: p.phone, birth: p.birth, provider: "email", created: new Date().toISOString() };
        saveAccount(acc);
        return setUser(acc);
      },
      /** โหมดต้นแบบจำลองหน้าต่าง Google ด้วยอีเมลและชื่อที่ผู้ใช้พิมพ์ */
      async signInWithGoogle(mock) {
        const em = normEmail(mock && mock.email);
        let acc = findAccount(em);
        if (!acc) {
          if (!mock.name) throw new Error("กรุณาใส่ชื่อ");
          acc = { email: em, first: mock.name, last: "", nick: "", phone: "", provider: "google", created: new Date().toISOString() };
          saveAccount(acc);
        }
        return setUser(acc);
      },
      async signOut() { store.del("tarot_user"); emit(null); },
      cancelPending() { /* โหมด local ไม่เก็บข้อมูลฟอร์มค้าง (รหัสอยู่ในหน่วยความจำ) */ },
      /** กรอกข้อมูลที่ขาดหลังล็อกอิน (เติมเฉพาะช่องว่าง) */
      async updateProfile(u, profile) {
        const b = validateBirth(profile.birth);
        if (b) throw new Error(b);
        const acc = findAccount(u.email);
        if (!acc) throw new Error("ไม่พบบัญชีนี้");
        ["first", "last", "nick", "phone", "birth"].forEach(k => { if (!acc[k] && profile[k]) acc[k] = profile[k]; });
        saveAccount(acc);
        return setUser(acc);
      }
    },

    readings: {
      async list(u) { return store.get(histKey(u), []); },
      async add(u, entry) {
        const h = store.get(histKey(u), []);
        if (h.some(e => e.id === entry.id)) return entry; // บันทึกซ้ำ (เช่นกดซ้ำ) ไม่เพิ่มรายการ
        h.unshift(entry); store.set(histKey(u), h); return entry;
      },
      async remove(u, id) { store.set(histKey(u), store.get(histKey(u), []).filter(e => e.id !== id)); },
      async clear(u) { store.set(histKey(u), []); }
    },

    journal: {
      key: u => "tarot_journal:" + (u ? u.email : "_guest"),
      async list(u) { return store.get(this.key(u), []); },
      async add(u, entry) { const k = this.key(u); const e = store.get(k, []); e.unshift(entry); store.set(k, e.slice(0, 200)); return entry; },
      async remove(u, id) { const k = this.key(u); store.set(k, store.get(k, []).filter(x => x.id !== id)); }
    },

    credits: {
      async get(u) { const { packs, payments } = loadEnt(u); return { packs, payments }; },
      /**
       * หักสิทธิ์ 1 ครั้ง  key = รหัสการดูดวง ถ้าเคยหักด้วย key นี้แล้วจะไม่หักซ้ำ
       * (กันกดรัวและกันรีโหลดระหว่างเปิดไพ่)
       */
      async use(u, spread, key) {
        const e = loadEnt(u);
        if (key && e.uses[key]) {
          if (e.uses[key].spread !== spread) throw new Error("รหัสการดูนี้ใช้กับการดูแบบอื่นไปแล้ว");
          return { packs: e.packs, payments: e.payments, already: true };
        }
        const k = livePacks(e.packs, spread)[0];
        if (!k) { const err = new Error("ไม่มีสิทธิ์คงเหลือ"); err.code = "no_credit"; throw err; }
        if (spread === "four") k.usedFour++; else k.usedCeltic++;
        if (key) e.uses[key] = { pack: k.id, spread, at: new Date().toISOString() };
        store.set(entKey(u), e);
        return { packs: e.packs, payments: e.payments };
      }
    },

    catalog: {
      async products() { return DEFAULT_PRODUCTS; },
      async checkPromo(code, productId) {
        const pr = DEFAULT_PROMOS.find(p => p.code === code), t = localToday();
        if (!pr || (pr.appliesTo !== "all" && !pr.appliesTo.includes(productId))) return { ok: false, error: "ไม่พบโค้ดนี้" };
        if (t < pr.start) return { ok: false, error: "notyet", start: pr.start };
        if (pr.end && t > pr.end) return { ok: false, error: "โค้ดนี้หมดเขตแล้ว" };
        return { ok: true, promo: pr };
      }
    },

    checkout: {
      demo: true,
      mode: "mock",
      /** โหมดต้นแบบ: ให้สิทธิ์ทันทีโดยไม่มีการเก็บเงิน */
      async purchase(u, { product, promo, amount, method }) {
        if (!u || !u.email) throw new Error("กรุณาเข้าสู่ระบบก่อนชำระเงิน");
        const e = loadEnt(u), now = new Date(), id = uid("pk");
        // อายุนับเป็นช่วง 24 ชม. ตั้งแต่เวลาที่ซื้อ
        const pack = { id, productId: product.id, name: product.name, four: product.four, celtic: product.celtic, usedFour: 0, usedCeltic: 0, start: now.toISOString(), expire: new Date(now.getTime() + product.days * 864e5).toISOString() };
        e.packs.push(pack);
        e.payments.unshift({ id: uid("pay"), packId: id, date: now.toISOString(), productId: product.id, name: product.name, price: product.price, code: promo ? promo.code : "", amount, method: method === "promptpay" ? "พร้อมเพย์" : "บัตร", status: "paid" });
        store.set(entKey(u), e);
        return { status: "paid", pack };
      }
    },

    wall: { available: false }
  };
}
