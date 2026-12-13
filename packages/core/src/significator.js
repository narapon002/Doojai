import { byId } from "./spreads.js";

/** ราศีแบบสากล (tropical) : [เดือน, วันเริ่ม, ชื่อ, ธาตุ] */
export const ZODIAC = [
  [1, 20, "ราศีกุมภ์", "ลม"], [2, 19, "ราศีมีน", "น้ำ"], [3, 21, "ราศีเมษ", "ไฟ"], [4, 20, "ราศีพฤษภ", "ดิน"],
  [5, 21, "ราศีเมถุน", "ลม"], [6, 21, "ราศีกรกฎ", "น้ำ"], [7, 23, "ราศีสิงห์", "ไฟ"], [8, 23, "ราศีกันย์", "ดิน"],
  [9, 23, "ราศีตุล", "ลม"], [10, 23, "ราศีพิจิก", "น้ำ"], [11, 22, "ราศีธนู", "ไฟ"], [12, 22, "ราศีมังกร", "ดิน"]
];
export const ELEMENT_SUIT = { "ไฟ": "wands", "น้ำ": "cups", "ลม": "swords", "ดิน": "discs" };

export function zodiacOf(m, d) {
  let z = ZODIAC[ZODIAC.length - 1];
  for (const r of ZODIAC) if (m > r[0] || (m === r[0] && d >= r[1])) z = r;
  return { name: z[2], element: z[3] };
}
export function ageOf(m, d, y, now = new Date()) {
  let a = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) a--;
  return a;
}
/** หาไพ่ตัวแทนจากวันเกิด (YYYY-MM-DD) และเพศ: อายุเกิน 20 ปีใช้ราชา/ราชินี */
export function significatorOf(birth) {
  const y = +birth.date.slice(0, 4), m = +birth.date.slice(5, 7), d = +birth.date.slice(8, 10);
  const z = zodiacOf(m, d), age = ageOf(m, d, y);
  const adult = age > 20;
  const rank = birth.gender === "หญิง" ? (adult ? "queen" : "princess") : (adult ? "king" : "prince");
  const card = byId(`${ELEMENT_SUIT[z.element]}-${rank}`);
  return { age, zodiac: z.name, element: z.element, card, label: card.th };
}

export function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function validateBirth(date) {
  if (!date) return "กรุณาเลือกวันเดือนปีเกิด";
  const y = +date.slice(0, 4);
  if (y > 2200) return "กรุณาใช้ปี ค.ศ. เช่น 1995";
  if (date > localToday()) return "วันเกิดต้องไม่เป็นวันในอนาคต";
  if (y < 1900) return "กรุณาตรวจปีเกิดอีกครั้ง (ใช้ปี ค.ศ.)";
  return "";
}
