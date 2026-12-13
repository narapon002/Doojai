/**
 * ข้อมูลหลังบ้านโหมดต้นแบบ: เก็บทั้งก้อนใน localStorage (คีย์ duujai_admin_v3 เดียวกับต้นแบบเดิม)
 * หน้าต่าง ๆ แก้ DB ตรง ๆ แล้วเรียก save() ซึ่งจะบันทึกและสั่งให้หน้าจอวาดใหม่
 * โหมด Supabase: ดู live.js (ตอนนี้ต่อจริงแล้วเฉพาะการล็อกอินแอดมินและกำแพงกำลังใจ)
 */
import { useSyncExternalStore } from "react";
import { CARDS } from "@core";

export { CARDS };
export const uid = p => p + Math.random().toString(36).slice(2, 8);
export const baht = n => (Math.round(n * 100) / 100).toLocaleString("th-TH") + " บาท";
export const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => ymd(new Date()); // วันที่ตามเวลาเครื่อง (ไทย) ไม่ใช่ UTC
export const DAY = 864e5;
export const isLive = k => !k.revoked && new Date(k.expire) > new Date();
export const toLocalInput = iso => { const d = new Date(iso); return `${ymd(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
export const fmtDT = s => { if (!s) return "-"; const d = new Date(s); return isNaN(d) ? s : d.toLocaleString("th-TH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
export const fmtDate = s => { if (!s) return "-"; const d = new Date(s); return isNaN(d) ? s : d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" }); };
export const ageOf = b => { if (!b) return "-"; const d = new Date(b), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
export const GROUP_TH = { major: "ไพ่ชุดใหญ่", wands: "ชุดคทา", cups: "ชุดถ้วย", swords: "ชุดดาบ", discs: "ชุดเหรียญ" };
export const SPREAD_TH = { one: "ไพ่ 1 ใบ (ฟรี)", sig: "ไพ่ตัวแทน (ฟรี)", four: "ไพ่ 4 ใบ", celtic: "เซลติกครอส 10 ใบ" };
export { CRISIS_RE } from "@core";

const KEY = "duujai_admin_v3";

export function seed() {
  const P = (id, name, type, price, full, quota, days, desc) => ({ id, name, type, price, fullPrice: full, quota, validityDays: days, desc, active: true });
  const products = [
    P("p-four-1", "ไพ่ 4 ใบ · 1 ครั้ง", "single", 39, 39, { four: 1, celtic: 0 }, 180, "จ่ายต่อครั้ง"),
    P("p-four-5", "ไพ่ 4 ใบ · ชุด 5 ครั้ง", "pack", 156, 195, { four: 5, celtic: 0 }, 180, "ใช้ได้ 6 เดือน"),
    P("p-cel-1", "เซลติกครอส · 1 ครั้ง", "single", 69, 69, { four: 0, celtic: 1 }, 180, "จ่ายต่อครั้ง"),
    P("p-cel-5", "เซลติกครอส · ชุด 5 ครั้ง", "pack", 276, 345, { four: 0, celtic: 5 }, 180, "ใช้ได้ 6 เดือน"),
    P("p-month", "สมาชิกรายเดือน", "sub", 299, 299, { four: 12, celtic: 4 }, 30, "ไพ่ 4 ใบ 12 ครั้ง + เซลติกครอส 4 ครั้งต่อเดือน สิทธิ์ไม่ทบ")
  ];
  const promos = [
    { id: "pr0", code: "WELCOME10", name: "ลด 10% สมาชิกใหม่", type: "percent", value: 10, appliesTo: "all", start: "2026-10-01", end: "2026-12-31", maxUses: 1000, used: 0, active: true },
    { id: "pr1", code: "NEWYEAR20", name: "ลด 20% ต้อนรับปีใหม่", type: "percent", value: 20, appliesTo: "all", start: "2026-12-25", end: "2027-01-10", maxUses: 500, used: 0, active: true }
  ];
  const names = [["ณัฐธิดา", "ใจดีสมมติ", "นัท"], ["ภูมิพัฒน์", "ทดลองชัย", "ภูมิ"], ["กมลวรรณ", "ตัวอย่างงาม", "แพร"], ["ธนกร", "ข้อมูลจำลอง", "ต้น"], ["ปวีณา", "สมมติสุข", "ปิ่น"], ["ศุภชัย", "ทดสอบดี", "ชัย"], ["อรอุมา", "จำลองใจ", "อร"], ["วรเมธ", "ตัวอย่างสกุล", "เมธ"], ["ชนิดา", "ทดลองรัก", "ดา"], ["กิตติพัศ", "สมมติวงศ์", "กิต"]];
  const qs = ["งานใหม่จะไปได้ดีไหม", "ความสัมพันธ์ตอนนี้จะเป็นอย่างไร", "ควรย้ายที่อยู่ไหม", "เดือนนี้การเงินเป็นอย่างไร", "", "จะสอบผ่านไหม", "ควรเริ่มธุรกิจเล็ก ๆ ไหม"];
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };
  const tsAgo = n => { const d = new Date(Date.now() - n * DAY); d.setHours(9 + (n % 12), (n * 7) % 60, 0, 0); return d.toISOString(); };
  const members = names.map(([first, last, nick], i) => {
    const id = "u" + (1001 + i);
    const birth = `${1980 + (i * 3) % 25}-${String(1 + (i * 5) % 12).padStart(2, "0")}-${String(3 + (i * 7) % 25).padStart(2, "0")}`;
    const payments = [], packages = [];
    const buy = (pid, ago, promoCode) => {
      const p = products.find(x => x.id === pid);
      const pr = promoCode ? promos.find(x => x.code === promoCode) : null;
      const discount = pr ? Math.round(p.price * pr.value / 100) : 0;
      if (pr) pr.used++;
      const st = tsAgo(ago);
      const pkId = uid("pk");
      packages.push({ id: pkId, productId: pid, start: st, expire: new Date(new Date(st).getTime() + p.validityDays * DAY).toISOString(), quota: { ...p.quota }, used: { four: Math.min(p.quota.four, i % 4), celtic: Math.min(p.quota.celtic, i % 2) }, source: "purchase", note: "" });
      payments.push({ id: uid("pay"), date: tsAgo(ago), productId: pid, listPrice: p.price, discount, amount: p.price - discount, promo: pr ? pr.code : "", method: rnd(["PromptPay", "บัตรเครดิต"]), status: "paid", packageId: pkId });
    };
    if (i % 3 === 0) buy("p-month", 5 + i, i === 3 ? "WELCOME10" : "");
    if (i % 3 === 0 && i > 0) buy("p-month", 35 + i);
    if (i % 2 === 1) buy("p-four-5", 20 + i * 2, i === 1 || i === 5 ? "WELCOME10" : "");
    if (i % 4 === 2) buy("p-cel-1", 3 + i);
    if (i === 7) buy("p-cel-5", 60);
    const readings = Array.from({ length: 2 + (i % 4) }, (_, k) => {
      const spread = rnd(["four", "four", "celtic"]);
      const n = spread === "four" ? 4 : 10;
      const cards = Array.from({ length: n }, () => rnd(CARDS).id);
      return { id: uid("r"), date: daysAgo(k * 6 + i), spread, question: rnd(qs), cards, revs: cards.map(() => Math.random() < 0.4) };
    });
    return { id, first, last, nick, email: `member${i + 1}@example.com`, phone: `08${i}000${String(1000 + i * 37).slice(-4)}`, birth, gender: i % 2 ? "ชาย" : "หญิง", joined: daysAgo(70 + i * 9), status: "active", payments, packages, readings, journalCount: (i * 2) % 5 };
  });
  const wallTexts = ["ช่วงนี้งานหนักมาก แต่ยังสู้อยู่ ขอกำลังใจหน่อย", "เลิกกับแฟนมาได้สองเดือน ยังคิดถึงอยู่เลย", "สอบไม่ผ่านอีกแล้ว เหนื่อยจัง", "ขอบคุณทุกคนที่ส่งกำลังใจมานะ รู้สึกดีขึ้นมาก", "บางวันก็รู้สึกเหงาแม้มีคนรอบตัว", "เพิ่งได้งานใหม่ ตื่นเต้นและกลัวไปพร้อมกัน"];
  const replyTexts = ["เป็นกำลังใจให้นะ ค่อย ๆ ไป", "เคยผ่านแบบนี้มาเหมือนกัน เดี๋ยวมันจะดีขึ้น", "พักบ้างนะ คุณทำดีที่สุดแล้ว", "ยินดีด้วยนะ สู้ ๆ"];
  const ids = members.map(m => m.id);
  const posts = wallTexts.map((text, k) => {
    const author = ids[(k * 3) % ids.length];
    const published = k >= 2;
    const hearts = published ? ids.filter(x => x !== author).filter((_, j) => (j + k) % 3 === 0).map((by, j) => ({ by, date: daysAgo(k - 1 + (j % 2) < 0 ? 0 : k) })) : [];
    const replies = published ? [{ id: uid("rp"), by: ids[(k * 5 + 1) % ids.length], text: replyTexts[k % replyTexts.length], date: daysAgo(Math.max(0, k - 2)), status: "published" }] : [];
    if (k === 4) replies.push({ id: uid("rp"), by: ids[2], text: "กอดนะ ไม่ได้อยู่คนเดียว", date: daysAgo(0), status: "pending" });
    return { id: uid("w"), author, text, date: daysAgo(k + 1), status: published ? "published" : "pending", hearts, replies };
  });
  posts.unshift({ id: uid("w"), author: ids[1], text: "ช่วงนี้ไม่ไหวแล้ว บางทีก็อยากหายไปเลย", date: daysAgo(0), status: "pending", hearts: [], replies: [] });
  return {
    decks: [{ id: "d-line", name: "ไพ่รูนทาโร่ · ลายเส้นทอง", base: true, active: true, created: daysAgo(10), cards: {} }],
    backs: [{ id: "bk-line", name: "หลังไพ่ลายเส้นทอง", img: null, active: true, created: daysAgo(10) }],
    deckSel: "d-line", extraOnlyUpright: true,
    products, promos,
    banners: [{ id: "b1", title: "ดูไพ่ 1 ใบฟรีทุกวัน", subtitle: "เริ่มวันใหม่ด้วยคำตอบสั้น ๆ จากไพ่", img: null, link: "free-one", order: 1, start: "", end: "", active: true }],
    articles: [
      { id: "a1", title: "รู้จักไพ่รูนทาโร่ 78 ใบ", slug: "rune-tarot-78", cover: null, excerpt: "ไพ่ทาโร่คู่กับอักษรรูน ต่างจากไพ่ทั่วไปอย่างไร", body: "", status: "draft", updated: today() },
      { id: "a2", title: "ไพ่กลับหัวหมายถึงอะไร", slug: "reversed-cards", cover: null, excerpt: "อ่านไพ่กลับหัวอย่างไรไม่ให้ตกใจ", body: "", status: "draft", updated: today() }
    ],
    members, posts, archivedSales: [], settings: { freeDaily: 1 }, audit: []
  };
}

/* ---------- ที่เก็บข้อมูลและการแจ้งหน้าจอ ---------- */
let version = 0;
const subs = new Set();
const notify = () => { version++; subs.forEach(f => f()); };
export let DB;
try { DB = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { DB = seed(); }

let toastFn = () => {};
export const setToastFn = f => (toastFn = f);
export const toast = t => toastFn(t);

/** บันทึกการเปลี่ยนแปลง พร้อมเขียนบันทึกการแก้ไข แล้ววาดหน้าจอใหม่ */
export function save(action) {
  if (action) DB.audit.unshift({ t: new Date().toISOString(), who: "แอดมิน (คุณ)", action });
  DB.audit = DB.audit.slice(0, 300);
  let ok = true;
  try { localStorage.setItem(KEY, JSON.stringify(DB)); }
  catch (e) { toast("พื้นที่เก็บในเบราว์เซอร์เต็ม ลองใช้รูปขนาดเล็กลง"); ok = false; }
  notify();
  return ok;
}
export const refresh = notify;
export function resetDB() { DB = seed(); save("รีเซ็ตข้อมูลต้นแบบ"); }
export const useDB = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => version);

/* ---------- ตัวช่วยอ่านข้อมูล ---------- */
export const curDeck = () => DB.decks.find(d => d.id === DB.deckSel) || DB.decks[0];
export const card = (id, deck = curDeck()) => {
  const b = CARDS.find(c => c.id === id); const o = deck.cards[id] || {};
  return { ...b, extraTitle: b.runeName ? `รูน ${b.runeName}` : "", extraText: b.runeMean || "", ...o, _edited: !!deck.cards[id] };
};
export const asset = p => import.meta.env.BASE_URL + p;
export const cardImg = (id, deck = curDeck()) => (deck.cards[id] && deck.cards[id].img) || asset(`cards/${id}.svg`);
export const backImgOf = b => b.img || asset("cards/back.svg");
export const product = id => DB.products.find(p => p.id === id);
export const member = id => DB.members.find(m => m.id === id);
export const who = id => (id === "admin" ? "แอดมิน (ทีมดูใจ)" : (m => (m ? `${m.nick || m.first} · ${m.email}` : "บัญชีที่ถูกลบแล้ว"))(member(id)));
export const whoShort = id => (id === "admin" ? "แอดมิน" : (m => (m ? m.nick || m.first : "บัญชีที่ถูกลบ"))(member(id)));
export const pendingCount = () => DB.posts.reduce((n, p) => n + (p.status === "pending" ? 1 : 0) + p.replies.filter(r => r.status === "pending").length, 0);
export function allSales() {
  return [...DB.members.flatMap(m => m.payments.map(p => ({ ...p, m, pk: m.packages.find(k => k.id === p.packageId) }))), ...(DB.archivedSales || []).map(s => ({ ...s, deleted: true }))];
}

/** เลือกรูปจากเครื่องแล้วย่อขนาดก่อนเก็บ */
export function pickImage(maxW, cb) {
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/svg+xml";
  inp.addEventListener("change", () => {
    const f = inp.files[0]; if (!f) return;
    if (f.size > 8 * 1024 * 1024) { toast("ไฟล์ใหญ่เกิน 8 MB"); return; }
    const r = new FileReader();
    r.onload = () => {
      if (f.type === "image/svg+xml") { if (r.result.length > 400000) { toast("ไฟล์ SVG ใหญ่เกินไป"); return; } cb(r.result); return; }
      const im = new Image();
      im.onload = () => {
        const s = Math.min(1, maxW / im.width), c = document.createElement("canvas");
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        cb(c.toDataURL("image/jpeg", 0.86));
      };
      im.onerror = () => toast("เปิดไฟล์รูปนี้ไม่ได้");
      im.src = r.result;
    };
    r.readAsDataURL(f);
  });
  inp.click();
}
