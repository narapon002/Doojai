export function fmtDate(iso) {
  try { return new Date(iso).toLocaleString("th-TH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch (e) { return iso; }
}
export function fmtDay(iso) {
  try { return new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" }); }
  catch (e) { return iso; }
}
export function fmtLeft(ms) {
  const m = Math.ceil(ms / 6e4);
  const hh = Math.floor(m / 60), mm = m % 60;
  return (hh ? `${hh} ชั่วโมง ` : "") + `${mm} นาที`;
}
export const isEmail = s => /^\S+@\S+\.\S+$/.test(s);
export const uid = (p = "") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
