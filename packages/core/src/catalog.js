/**
 * สินค้าและโค้ดส่วนลดตั้งต้น ใช้ในโหมด local
 * โหมด supabase อ่านจากตาราง products และตรวจโค้ดด้วยฟังก์ชัน check_promo ที่เซิร์ฟเวอร์
 */
export const DEFAULT_PRODUCTS = [
  { id: "p-four-1", name: "ไพ่ 4 ใบ · 1 ครั้ง", type: "single", price: 39, fullPrice: 39, four: 1, celtic: 0, days: 180 },
  { id: "p-four-5", name: "ไพ่ 4 ใบ · ชุด 5 ครั้ง", type: "pack", price: 156, fullPrice: 195, four: 5, celtic: 0, days: 180 },
  { id: "p-cel-1", name: "เซลติกครอส · 1 ครั้ง", type: "single", price: 69, fullPrice: 69, four: 0, celtic: 1, days: 180 },
  { id: "p-cel-5", name: "เซลติกครอส · ชุด 5 ครั้ง", type: "pack", price: 276, fullPrice: 345, four: 0, celtic: 5, days: 180 },
  { id: "p-month", name: "สมาชิกรายเดือน", type: "sub", price: 299, fullPrice: 299, four: 12, celtic: 4, days: 30 }
];

export const DEFAULT_PROMOS = [
  { code: "WELCOME10", type: "percent", value: 10, start: "2026-10-01", end: "2026-12-31", appliesTo: "all" },
  { code: "NEWYEAR20", type: "percent", value: 20, start: "2026-12-25", end: "2027-01-10", appliesTo: "all" }
];

/** คำนวณส่วนลด (ใช้แสดงผลฝั่งเบราว์เซอร์ ยอดจริงต้องคำนวณซ้ำที่เซิร์ฟเวอร์) */
export function discountFor(promo, price) {
  if (!promo) return 0;
  return promo.type === "amount" ? Math.min(promo.value, price - 1) : Math.round(price * promo.value / 100);
}

export const packLeft = (k, spread) => (spread === "four" ? k.four - k.usedFour : k.celtic - k.usedCeltic);
export const isLivePack = (k, now = new Date()) => !k.revoked && new Date(k.expire) > now;
export function livePacks(packs, spread) {
  return packs.filter(k => isLivePack(k) && packLeft(k, spread) > 0).sort((a, b) => a.expire.localeCompare(b.expire));
}
export const creditsOf = (packs, spread) => livePacks(packs, spread).reduce((n, k) => n + packLeft(k, spread), 0);

/** ข้อความระยะเวลาใช้งานของสินค้า */
export const validityLabel = days => (days === 30 ? "30 วัน" : days === 180 ? "6 เดือน" : days % 30 === 0 ? `${days / 30} เดือน` : `${days} วัน`);
/** เปอร์เซ็นต์ที่ลดจากราคาเต็ม (ปัดเป็นจำนวนเต็ม) */
export const discountPct = p => (p && p.fullPrice > p.price ? Math.round((1 - p.price / p.fullPrice) * 100) : 0);

/**
 * สถานะแพ็กเกจสำหรับแสดงผล: active | used | expired | revoked
 * เรียง: ที่ยังใช้ได้ก่อน (หมดอายุใกล้สุดก่อน) แล้วตามด้วยที่ใช้ไม่ได้แล้ว (ล่าสุดก่อน)
 */
export function packStatus(k, now = new Date()) {
  if (k.revoked) return "revoked";
  if (new Date(k.expire) <= now) return "expired";
  if (packLeft(k, "four") <= 0 && packLeft(k, "celtic") <= 0) return "used";
  return "active";
}
export function sortPacks(packs, now = new Date()) {
  const act = [], old = [];
  packs.forEach(k => (packStatus(k, now) === "active" ? act : old).push(k));
  act.sort((a, b) => a.expire.localeCompare(b.expire));
  old.sort((a, b) => b.expire.localeCompare(a.expire));
  return [...act, ...old];
}
