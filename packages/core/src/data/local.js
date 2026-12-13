/**
 * ชั้นข้อมูลแบบต้นแบบ: เก็บทุกอย่างใน localStorage ของเบราว์เซอร์
 * - ล็อกอินและจ่ายเงินเป็นแบบจำลอง (รหัสยืนยันคือ 123456)
 * - ใช้คีย์เดียวกับเว็บต้นแบบเดิม ข้อมูลที่ทดลองไว้จึงยังอยู่
 * ห้ามใช้โหมดนี้รับเงินจริง
 */
import { DEFAULT_PRODUCTS, DEFAULT_PROMOS, livePacks } from "../catalog.js";
import { localToday } from "../significator.js";

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
};

const DEMO_CODE = "123456";
const accounts = () => store.get("tarot_accounts", {});
const saveAccount = acc => { const a = accounts(); a[acc.email] = acc; store.set("tarot_accounts", a); };
const toUser = acc => ({ ...acc, id: acc.email, name: acc.nick || acc.first || acc.email.split("@")[0] });
const entKey = u => "tarot_ent:" + u.email;
const loadEnt = u => store.get(entKey(u), null) || { packs: [], payments: [] };

export function createLocalApi() {
  const listeners = new Set();
  const emit = u => listeners.forEach(cb => cb(u));
  const setUser = acc => { const u = toUser(acc); store.set("tarot_user", u); emit(u); return u; };

  return {
    mode: "local",
    auth: {
      async current() {
        const u = store.get("tarot_user", null);
        if (u && !u.email) { store.del("tarot_user"); return null; }
        return u ? toUser(u) : null;
      },
      onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
      async startEmailLogin(email) {
        return accounts()[email] ? { status: "code_sent", demoCode: DEMO_CODE } : { status: "no_account" };
      },
      async verifyEmailCode(email, code) {
        if (code !== DEMO_CODE) throw new Error("รหัสไม่ถูกต้อง");
        const acc = accounts()[email];
        if (!acc) throw new Error("ไม่พบบัญชีนี้");
        return setUser(acc);
      },
      async startSignUp(profile) {
        if (accounts()[profile.email]) throw new Error("อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบแทน");
        const acc = { ...profile, provider: "email", created: new Date().toISOString() };
        saveAccount(acc);
        return { status: "done", user: setUser(acc) };
      },
      async completeSignUp() { throw new Error("โหมดต้นแบบไม่ต้องยืนยันรหัสตอนสมัคร"); },
      /** โหมดต้นแบบจำลองหน้าต่าง Google ด้วยอีเมลและชื่อที่ผู้ใช้พิมพ์ */
      async signInWithGoogle(mock) {
        const em = (mock && mock.email || "").trim().toLowerCase();
        let acc = accounts()[em];
        if (!acc) {
          if (!mock.name) throw new Error("กรุณาใส่ชื่อ");
          acc = { email: em, first: mock.name, last: "", nick: "", phone: "", provider: "google", created: new Date().toISOString() };
          saveAccount(acc);
        }
        return setUser(acc);
      },
      async signOut() { store.del("tarot_user"); emit(null); }
    },

    readings: {
      async list(u) { return store.get("tarot_h:" + u.email, []); },
      async add(u, entry) { const h = store.get("tarot_h:" + u.email, []); h.unshift(entry); store.set("tarot_h:" + u.email, h); return entry; },
      async remove(u, id) { store.set("tarot_h:" + u.email, store.get("tarot_h:" + u.email, []).filter(e => e.id !== id)); },
      async clear(u) { store.set("tarot_h:" + u.email, []); }
    },

    journal: {
      key: u => "tarot_journal:" + (u ? u.email : "_guest"),
      async list(u) { return store.get(this.key(u), []); },
      async add(u, entry) { const k = this.key(u); const e = store.get(k, []); e.unshift(entry); store.set(k, e.slice(0, 200)); return entry; },
      async remove(u, id) { const k = this.key(u); store.set(k, store.get(k, []).filter(x => x.id !== id)); }
    },

    credits: {
      async get(u) { return loadEnt(u); },
      async use(u, spread) {
        const e = loadEnt(u);
        const k = livePacks(e.packs, spread)[0];
        if (!k) throw new Error("ไม่มีสิทธิ์คงเหลือ");
        if (spread === "four") k.usedFour++; else k.usedCeltic++;
        store.set(entKey(u), e);
        return e;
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
      /** โหมดต้นแบบ: ให้สิทธิ์ทันทีโดยไม่มีการเก็บเงิน */
      async purchase(u, { product, promo, amount, method }) {
        const e = loadEnt(u), now = new Date();
        const pack = { id: now.getTime().toString(36), productId: product.id, name: product.name, four: product.four, celtic: product.celtic, usedFour: 0, usedCeltic: 0, start: now.toISOString(), expire: new Date(now.getTime() + product.days * 864e5).toISOString() };
        e.packs.push(pack);
        e.payments.unshift({ id: pack.id, date: now.toISOString(), productId: product.id, name: product.name, price: product.price, code: promo ? promo.code : "", amount, method: method === "promptpay" ? "พร้อมเพย์" : "บัตร" });
        store.set(entKey(u), e);
        return { status: "paid", pack };
      }
    },

    wall: { available: false }
  };
}
