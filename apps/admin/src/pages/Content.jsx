import { useState } from "react";
import { CARDS, DB, card, curDeck, fmtDate, pickImage, resetDB, save, toast, today, uid, useDB } from "../store.js";
import { Actions, Badge, Btn, Empty, Err, Field, PageTop, Table, useForm, useUI } from "../ui.jsx";

const LINK_TH = { "free-one": "ดูไพ่ 1 ใบฟรี", sig: "ไพ่ตัวแทนเจ้าชะตา", four: "ไพ่ 4 ใบ", celtic: "เซลติกครอส", heart: "สถานีพักใจ", products: "หน้าแพ็กเกจ", article: "บทความ" };
const BannerPreview = ({ b }) => (
  <div className="bannerprev">{b.img && <img src={b.img} alt="" />}<div className="txt"><b>{b.title || "หัวข้อแบนเนอร์"}</b><span className="muted">{b.subtitle || ""}</span></div></div>
);
function bannerStatus(b) {
  const t = today();
  if (!b.active) return ["ซ่อน", "off"];
  if (b.start && t < b.start) return ["ตั้งเวลาไว้", "gold"];
  if (b.end && t > b.end) return ["หมดเวลาแสดง", "off"];
  return ["แสดงอยู่", "ok"];
}

function BannerForm({ close, b }) {
  const [d, setD, bind] = useForm(b ? { ...b } : { id: uid("b"), title: "", subtitle: "", img: null, link: "free-one", order: DB.banners.length + 1, start: "", end: "", active: true });
  const [err, setErr] = useState("");
  const doSave = () => {
    if (!d.title.trim()) return setErr("ใส่หัวข้อแบนเนอร์");
    if (!Number.isInteger(d.order) || d.order < 1) return setErr("ลำดับต้องเป็นจำนวนเต็มตั้งแต่ 1");
    if (DB.banners.some(x => x.order === d.order && (!b || x.id !== b.id))) return setErr(`ลำดับ ${d.order} มีแบนเนอร์อื่นใช้แล้ว`);
    if (d.start && d.end && d.end < d.start) return setErr("วันหยุดแสดงต้องไม่ก่อนวันเริ่ม");
    if (b) Object.assign(b, d); else DB.banners.push(d);
    if (save(`${b ? "แก้ไข" : "เพิ่ม"}แบนเนอร์ ${d.title}`)) { close(); toast("บันทึกแล้ว"); }
  };
  return (
    <>
      <BannerPreview b={d} />
      <div className="row" style={{ marginTop: 8 }}>
        <Btn onClick={() => pickImage(1600, url => setD(x => ({ ...x, img: url })))}>อัปโหลดภาพพื้นหลัง</Btn>
        {d.img && <Btn className="btn link" onClick={() => setD({ ...d, img: null })}>ลบภาพ</Btn>}
        <span className="muted small">แนะนำ 1600×500 px</span>
      </div>
      <Field label="หัวข้อ" id="b-t"><input className="input" id="b-t" {...bind("title")} /></Field>
      <Field label="ข้อความรอง" id="b-s"><input className="input" id="b-s" {...bind("subtitle")} /></Field>
      <div className="grid2">
        <Field label="เมื่อกดแล้วไปที่" id="b-l"><select className="input" id="b-l" {...bind("link")}>{Object.entries(LINK_TH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="ลำดับ" id="b-o"><input className="input" id="b-o" {...bind("order", "number")} /></Field>
        <Field label="เริ่มแสดง" id="b-st"><input className="input" id="b-st" {...bind("start", "date")} /></Field>
        <Field label="หยุดแสดง" id="b-en"><input className="input" id="b-en" {...bind("end", "date")} /></Field>
      </div>
      <label className="chk" htmlFor="b-act"><input type="checkbox" id="b-act" checked={d.active} onChange={e => setD({ ...d, active: e.target.checked })} />แสดงบนเว็บ</label>
      <Err>{err}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={doSave}>บันทึก</Btn></Actions>
    </>
  );
}

export function Banners() {
  useDB();
  const { open, confirm } = useUI();
  const list = [...DB.banners].sort((a, b) => a.order - b.order);
  return (
    <>
      <PageTop title="แบนเนอร์" sub="แสดงบนหน้าแรก เรียงตามลำดับ"><Btn className="btn primary" onClick={() => open("เพิ่มแบนเนอร์", p => <BannerForm {...p} />)}>+ เพิ่มแบนเนอร์</Btn></PageTop>
      {list.length ? list.map(b => { const [st, cls] = bannerStatus(b); return (
        <div className="panel" key={b.id}>
          <BannerPreview b={b} />
          <div className="row" style={{ marginTop: 10 }}>
            <Badge cls={cls}>{st}</Badge>
            <span className="muted small">ลำดับ {b.order} · ลิงก์ไป {LINK_TH[b.link] || b.link} · {b.start || b.end ? fmtDate(b.start) + " – " + fmtDate(b.end) : "ไม่กำหนดช่วงเวลา"}</span>
            <span className="grow" />
            <Btn className="btn sm" onClick={() => open("แก้ไขแบนเนอร์", p => <BannerForm {...p} b={b} />)}>แก้ไข</Btn>
            <Btn className="btn sm danger" onClick={() => confirm("ลบแบนเนอร์นี้?", () => { DB.banners = DB.banners.filter(x => x !== b); save(`ลบแบนเนอร์ ${b.title}`); }, "ลบ")}>ลบ</Btn>
          </div>
        </div>); }) : <div className="panel empty">ยังไม่มีแบนเนอร์</div>}
    </>
  );
}

function ArticleEditor({ a }) {
  const { go, confirm } = useUI();
  const [d, setD, bind] = useForm(a ? { ...a } : { id: uid("a"), title: "", slug: "", cover: null, excerpt: "", body: "", status: "draft", updated: today() });
  const [err, setErr] = useState("");
  const doSave = status => {
    const x = { ...d, title: d.title.trim(), slug: (d.slug || "").trim().toLowerCase() };
    if (!x.title) return setErr("ใส่หัวข้อบทความ");
    if (!/^[a-z0-9-]{3,60}$/.test(x.slug)) return setErr("ลิงก์บทความใช้ a-z ตัวเลข และขีด - เท่านั้น 3–60 ตัว");
    if (DB.articles.some(y => y.slug === x.slug && y.id !== x.id)) return setErr("ลิงก์นี้มีบทความอื่นใช้แล้ว");
    if (status === "published" && x.body.trim().length < 50) return setErr("เนื้อหาสั้นเกินไปสำหรับเผยแพร่ (อย่างน้อย 50 ตัวอักษร)");
    x.status = status; x.updated = today();
    if (a) Object.assign(a, x); else DB.articles.unshift(x);
    if (save(`${status === "published" ? "เผยแพร่" : "บันทึกร่าง"}บทความ ${x.title}`)) { toast(status === "published" ? "เผยแพร่แล้ว" : "บันทึกร่างแล้ว"); go("articles"); }
  };
  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}><Btn className="btn link" onClick={() => go("articles")}>← รายการบทความ</Btn></div>
      <PageTop title={a ? "แก้ไขบทความ" : "เขียนบทความ"} sub={a ? `สถานะ: ${a.status === "published" ? "เผยแพร่แล้ว" : "ฉบับร่าง"}` : ""}>
        <Btn onClick={() => (a && a.status === "published" ? confirm("บทความนี้เผยแพร่อยู่ การบันทึกเป็นร่างจะถอนบทความออกจากเว็บ ยืนยันไหม?", () => doSave("draft"), "ถอนและบันทึกร่าง") : doSave("draft"))}>บันทึกร่าง</Btn>
        <Btn className="btn primary" onClick={() => doSave("published")}>เผยแพร่</Btn>
      </PageTop>
      <div className="panel">
        <Field label="หัวข้อ" id="ar-t"><input className="input" id="ar-t" {...bind("title")} /></Field>
        <Field label="ลิงก์บทความ (เช่น reversed-cards)" id="ar-s"><input className="input" id="ar-s" {...bind("slug")} /></Field>
        <Field label="คำโปรยสั้น (แสดงในการ์ดหน้าแรกและผลค้นหา Google)" id="ar-e"><textarea className="input" id="ar-e" {...bind("excerpt")} /></Field>
        <label className="f">ภาพปก</label>
        <div className="row">
          {d.cover ? <img className="thumb" style={{ width: 240 }} src={d.cover} alt="ภาพปก" /> : <div className="thumb" style={{ width: 240, visibility: "hidden" }} />}
          <Btn onClick={() => pickImage(1200, url => setD(x => ({ ...x, cover: url })))}>อัปโหลดภาพปก</Btn><span className="muted small">แนะนำ 1200×675 px</span>
        </div>
        <Field label="เนื้อหา (ขึ้นย่อหน้าใหม่ด้วยการเว้นบรรทัด)" id="ar-b"><textarea className="input" id="ar-b" style={{ minHeight: 320 }} {...bind("body")} /></Field>
        <Err>{err}</Err>
      </div>
    </>
  );
}

export function Articles() {
  useDB();
  const { state, go, confirm } = useUI();
  if (state.edit) return <ArticleEditor key={state.edit} a={state.edit === "new" ? null : DB.articles.find(x => x.id === state.edit)} />;
  return (
    <>
      <PageTop title="บทความ" sub="เนื้อหาที่แสดงในหน้าแรกและช่วยให้คนค้นเจอจาก Google"><Btn className="btn primary" onClick={() => go("articles", { edit: "new" })}>+ เขียนบทความ</Btn></PageTop>
      <div className="panel">
        {DB.articles.length ? (
          <Table head={["", "หัวข้อ", "สถานะ", "แก้ไขล่าสุด", ""]}>
            {DB.articles.map(a => (
              <tr key={a.id}>
                <td style={{ width: 100 }}>{a.cover ? <img className="thumb" src={a.cover} alt="" /> : <div className="thumb" />}</td>
                <td><b>{a.title}</b><div className="muted small">{a.excerpt}</div></td>
                <td><Badge cls={a.status === "published" ? "ok" : "gold"}>{a.status === "published" ? "เผยแพร่แล้ว" : "ฉบับร่าง"}</Badge></td><td>{fmtDate(a.updated)}</td>
                <td><div className="row"><Btn className="btn sm" onClick={() => go("articles", { edit: a.id })}>แก้ไข</Btn>
                  <Btn className="btn sm danger" onClick={() => confirm(`ลบบทความ "${a.title}"?`, () => { DB.articles = DB.articles.filter(x => x !== a); save(`ลบบทความ ${a.title}`); }, "ลบ")}>ลบ</Btn></div></td>
              </tr>
            ))}
          </Table>
        ) : <Empty>ยังไม่มีบทความ</Empty>}
      </div>
    </>
  );
}

export function Audit() {
  useDB();
  return (
    <>
      <PageTop title="บันทึกการแก้ไข" sub="ทุกการเปลี่ยนแปลงจากหน้าแอดมิน เก็บล่าสุด 300 รายการ" />
      <div className="panel">
        {DB.audit.length ? <Table head={["เวลา", "ผู้แก้ไข", "รายการ"]}>{DB.audit.map((x, i) => <tr key={i}><td style={{ whiteSpace: "nowrap" }}>{new Date(x.t).toLocaleString("th-TH")}</td><td>{x.who}</td><td>{x.action}</td></tr>)}</Table> : <Empty>ยังไม่มีการแก้ไข</Empty>}
      </div>
    </>
  );
}

export function Settings() {
  useDB();
  const { confirm, go } = useUI();
  const [free, setFree] = useState(DB.settings.freeDaily);
  const download = () => {
    const out = CARDS.map(c => { const x = card(c.id); return { id: c.id, th: x.th, en: x.en, up: x.up, rev: x.rev, extraTitle: x.extraTitle, extraText: x.extraText, customImage: !!(curDeck().cards[c.id] || {}).img }; });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" })); a.download = "duujai-cards.json";
    document.body.append(a); a.click(); a.remove();
  };
  return (
    <>
      <PageTop title="ตั้งค่า" />
      <div className="panel"><h2>การแสดงผลไพ่</h2>
        <label className="chk" htmlFor="s-only"><input type="checkbox" id="s-only" checked={DB.extraOnlyUpright} onChange={e => { DB.extraOnlyUpright = e.target.checked; save(`ตั้งค่า ความหมายเสริมเฉพาะไพ่หงาย = ${e.target.checked}`); toast("บันทึกแล้ว"); }} />แสดงความหมายเสริมเฉพาะไพ่หงาย</label>
        <div className="row" style={{ marginTop: 12 }}>
          <label htmlFor="s-free">ดูไพ่ 1 ใบฟรีได้วันละ</label>
          <input className="input" id="s-free" type="number" min="0" max="10" style={{ width: 100 }} value={free} onChange={e => setFree(e.target.value)}
            onBlur={() => { const v = Math.max(0, Math.min(10, Math.round(+free || 0))); setFree(v); DB.settings.freeDaily = v; save(`ตั้งค่า ไพ่ 1 ใบฟรีต่อวัน = ${v}`); toast("บันทึกแล้ว"); }} />
          <span>ครั้ง</span>
        </div>
      </div>
      <div className="panel"><h2>ข้อมูลต้นแบบ</h2>
        <p className="muted">ข้อมูลทั้งหมดในหน้านี้เก็บในเบราว์เซอร์เครื่องนี้ ดาวน์โหลดไว้สำรองหรือส่งให้ทีมพัฒนาได้</p>
        <div className="row">
          <Btn onClick={download}>ดาวน์โหลดเนื้อหาชุดไพ่ที่เลือก (JSON)</Btn>
          <Btn className="btn danger" onClick={() => confirm("ล้างการแก้ไขทั้งหมดในต้นแบบนี้ และสร้างข้อมูลสมมติใหม่?", () => { resetDB(); go("dash"); toast("รีเซ็ตแล้ว"); }, "ล้างข้อมูล")}>ล้างข้อมูลและเริ่มข้อมูลสมมติใหม่</Btn>
        </div>
      </div>
    </>
  );
}
