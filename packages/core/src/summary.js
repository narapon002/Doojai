import { POS, GROUP_TH, SUIT_THEME, cardName } from "./spreads.js";

// น้ำหนักโทนของไพ่: ไพ่ที่ความหมายตอนหงายเป็นเรื่องยาก และไพ่ที่เป็นกลาง
const HARD = new Set(["m15", "m16", "swords-3", "swords-5", "swords-8", "swords-9", "swords-10", "cups-4", "cups-5", "cups-7", "discs-5", "discs-7"]);
const NEUTRAL = new Set(["m12", "m13", "m18", "swords-4", "swords-7", "wands-5", "wands-7", "wands-10", "cups-8", "m9"]);

export function toneOf(d) {
  const id = d.card.id;
  if (!d.rev) return HARD.has(id) ? -1 : NEUTRAL.has(id) ? 0 : 1;
  return HARD.has(id) || NEUTRAL.has(id) ? -0.5 : -1;
}

/** สรุปผลจากไพ่ที่เปิด: drawn = [{ card, rev }] */
export function summarize(drawn, spread, question = "") {
  const total = drawn.length, up = drawn.filter(d => !d.rev).length, rev = total - up;
  const majors = drawn.filter(d => d.card.group === "major").length;
  const keyIdx = spread === "celtic" ? 9 : 3;
  let sum = 0, w = 0;
  drawn.forEach((d, i) => { const k = i === keyIdx ? 2 : 1; sum += toneOf(d) * k; w += k; });
  const score = sum / w;
  const best = drawn.map((d, i) => ({ i, t: toneOf(d) })).sort((a, b) => b.t - a.t)[0];
  const worst = drawn.map((d, i) => ({ i, t: toneOf(d) })).sort((a, b) => a.t - b.t)[0];
  const P = i => POS[spread][i].t;
  let title, lead;
  const bestTxt = best.t > 0 ? `ตำแหน่ง${P(best.i)}เป็นแรงหนุน` : "ยังไม่มีไพ่ใบไหนหนุนชัดเจน";
  if (score > 0.35) { title = "แนวโน้มดี มีทางไปต่อ"; lead = `ไพ่ส่วนใหญ่ให้พลังบวก ${bestTxt}` + (worst.t < 0 ? ` แต่ยังต้องระวังเรื่องในตำแหน่ง${P(worst.i)}` : ""); }
  else if (score < -0.35) { title = "ยังติดขัด ควรทบทวนก่อน"; lead = `ไพ่ส่วนใหญ่บอกถึงอุปสรรค จุดที่ต้องระวังที่สุดอยู่ที่ตำแหน่ง${P(worst.i)} แก้ตรงนั้นก่อนตัดสินใจใหญ่`; }
  else { title = "มีทั้งโอกาสและอุปสรรค"; lead = `เรื่องนี้ยังไม่ชี้ขาด ${bestTxt} ส่วนตำแหน่ง${P(worst.i)}คือสิ่งที่ต้องจัดการ`; }
  if (question) lead = `สำหรับคำถาม “${question}” ` + lead;
  const chips = [`หงาย ${up} ใบ`, `กลับหัว ${rev} ใบ`, majors ? `ไพ่ชุดใหญ่ ${majors} ใบ` : null].filter(Boolean);
  const notes = [];
  if (majors >= Math.ceil(total / 3)) notes.push(`มีไพ่ชุดใหญ่ ${majors} ใบ เรื่องนี้มีผลต่อชีวิตในระดับใหญ่ ไม่ใช่เรื่องเล็กน้อย`);
  const counts = {};
  drawn.forEach(d => { if (d.card.group !== "major") counts[d.card.group] = (counts[d.card.group] || 0) + 1; });
  const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  if (top && counts[top] >= 2) notes.push(`ธีมเด่นคือ${GROUP_TH[top]} (${counts[top]} ใบ) เกี่ยวกับ${SUIT_THEME[top]}`);
  const k = drawn[keyIdx], kt = toneOf(k);
  notes.unshift(`ตำแหน่ง${P(keyIdx)}ได้ ${cardName(k.card)} (${k.rev ? "กลับหัว" : "หงาย"}) ${kt > 0 ? "ปลายทางเป็นไปในทางที่ดี" : kt < 0 ? "ปลายทางยังต้องระวัง อ่านความหมายใบนี้ให้ละเอียด" : "ปลายทางขึ้นกับการตัดสินใจของคุณ"}`);
  const positions = drawn.map((d, i) => ({
    id: d.card.id, rev: d.rev,
    label: POS[spread][i].t, desc: POS[spread][i].d,
    name: cardName(d.card), orient: d.rev ? "กลับหัว" : "หงาย",
    text: d.rev ? d.card.rev : d.card.up,
    rune: d.card.runeName && !d.rev ? `รูน ${d.card.runeName}: ${d.card.runeMean}` : "",
    fig: d.card.fig
  }));
  return { title, lead, chips, notes, keyIdx, positions, lines: [lead, ...notes] };
}

/* ---------- พักใจ ---------- */
export const CRISIS_RE = /(อยากตาย|ฆ่าตัวตาย|ไม่อยากอยู่|ไม่อยากมีชีวิต|จบชีวิต|ทำร้ายตัวเอง|กรีด|ตายไปซะ|อยากหายไป|ไม่อยากตื่น)/;
const HEAL_TONE = {
  up: "ไพ่ส่วนใหญ่บอกว่าคุณมีแรงมากกว่าที่คิด ค่อย ๆ ก้าวไปทีละนิดก็พอ ไม่ต้องรีบ",
  mid: "ชีวิตช่วงนี้มีทั้งเรื่องดีและเรื่องหนักปนกัน การยอมรับว่าเหนื่อยไม่ได้แปลว่าแพ้",
  down: "วันที่หนักไม่ได้แปลว่าคุณอ่อนแอ การได้เล่าออกมาคือก้าวแรกของการดูแลหัวใจตัวเอง"
};
const HEAL_SUIT = {
  cups: "ใจที่อ่อนโยนของคุณควรได้รับความอ่อนโยนกลับคืนมาบ้าง ลองใจดีกับตัวเองวันนี้",
  swords: "ถ้าความคิดวนซ้ำจนเหนื่อย ลองหายใจเข้าลึก ๆ ช้า ๆ สามครั้ง แล้วเขียนสิ่งที่กังวลออกมา",
  wands: "ไฟในตัวคุณยังไม่ดับ พักให้พอแล้วค่อยลุกขึ้นใหม่ก็ยังทัน",
  discs: "เรื่องเงินหรือความมั่นคงอาจหนักใจ แต่ทีละก้าวเล็ก ๆ ที่ทำได้จริงจะพาคุณไปถึง",
  major: "ช่วงนี้เป็นจุดเปลี่ยนสำคัญ ความรู้สึกที่สับสนเป็นเรื่องธรรมดาของการเติบโต"
};
export function healMsg(drawn) {
  if (!drawn || !drawn.length) return { title: "ข้อความเติมใจ", text: "ขอบคุณที่ดูแลความรู้สึกของตัวเอง คุณไม่ได้อยู่คนเดียว ค่อย ๆ หายใจ แล้วให้เวลากับหัวใจสักหน่อยนะ" };
  const t = drawn.reduce((s, d) => s + toneOf(d), 0) / drawn.length;
  const counts = {};
  drawn.forEach(d => (counts[d.card.group] = (counts[d.card.group] || 0) + 1));
  const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  return { title: "ข้อความเติมใจจากไพ่ของคุณ", text: `${HEAL_TONE[t > 0.3 ? "up" : t < -0.3 ? "down" : "mid"]} ${HEAL_SUIT[top]}` };
}
