import { useState } from "react";
import { DB, baht, fmtDate, product, save, toast, today, uid, useDB } from "../store.js";
import { Actions, Badge, Btn, Empty, Err, Field, PageTop, Table, useForm, useUI } from "../ui.jsx";

const TYPE_TH = { single: "จ่ายต่อครั้ง", pack: "ชุดหลายครั้ง", sub: "รายเดือน" };

function ProductForm({ close, p }) {
  const [d, setD, bind] = useForm(p ? JSON.parse(JSON.stringify(p)) : { id: uid("p-"), name: "", type: "pack", price: 0, fullPrice: 0, quota: { four: 0, celtic: 0 }, validityDays: 180, desc: "", active: true });
  const [err, setErr] = useState("");
  const q = k => ({ type: "number", min: "0", value: d.quota[k], onChange: e => setD({ ...d, quota: { ...d.quota, [k]: e.target.value === "" ? "" : +e.target.value } }) });
  const doSave = () => {
    const x = { ...d, validityDays: d.type === "sub" ? 30 : d.validityDays };
    const ints = [x.price, x.fullPrice, x.quota.four, x.quota.celtic, x.validityDays];
    if (!x.name.trim()) return setErr("ใส่ชื่อสินค้า");
    if (ints.some(v => !Number.isInteger(v))) return setErr("ราคา สิทธิ์ และอายุใช้งานต้องเป็นจำนวนเต็ม");
    if (x.price <= 0) return setErr("ราคาขายต้องมากกว่า 0 บาท (บริการฟรีไม่ต้องสร้างเป็นสินค้า)");
    if (x.fullPrice < x.price) return setErr("ราคาปกติต้องไม่น้อยกว่าราคาขาย");
    if (x.quota.four < 0 || x.quota.celtic < 0 || x.quota.four + x.quota.celtic <= 0) return setErr("ต้องมีสิทธิ์อย่างน้อย 1 ครั้ง และไม่ติดลบ");
    if (x.validityDays < 1 || x.validityDays > 730) return setErr("อายุใช้งาน 1–730 วัน");
    x.name = x.name.trim();
    if (p) Object.assign(p, x); else DB.products.push(x);
    if (save(`${p ? "แก้ไข" : "สร้าง"}สินค้า ${x.name} ราคา ${x.price}`)) { close(); toast("บันทึกแล้ว"); }
  };
  return (
    <>
      <Field label="ชื่อสินค้า" id="p-n"><input className="input" id="p-n" {...bind("name")} /></Field>
      <Field label="คำอธิบายสั้น" id="p-d"><input className="input" id="p-d" {...bind("desc")} /></Field>
      <div className="grid3">
        <Field label="ประเภท" id="p-t"><select className="input" id="p-t" value={d.type} onChange={e => setD({ ...d, type: e.target.value, validityDays: e.target.value === "sub" ? 30 : d.validityDays })}>{Object.entries(TYPE_TH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="ราคาขาย (บาท)" id="p-pr"><input className="input" id="p-pr" {...bind("price", "number")} /></Field>
        <Field label="ราคาปกติ (บาท)" id="p-fp"><input className="input" id="p-fp" {...bind("fullPrice", "number")} /></Field>
      </div>
      <div className="grid3">
        <Field label="สิทธิ์ไพ่ 4 ใบ" id="p-q4"><input className="input" id="p-q4" {...q("four")} /></Field>
        <Field label="สิทธิ์เซลติก" id="p-qc"><input className="input" id="p-qc" {...q("celtic")} /></Field>
        <Field label="อายุใช้งาน (วัน)" id="p-v"><input className="input" id="p-v" disabled={d.type === "sub"} {...bind("validityDays", "number")} /></Field>
      </div>
      <label className="chk" htmlFor="p-act"><input type="checkbox" id="p-act" checked={d.active} onChange={e => setD({ ...d, active: e.target.checked })} />เปิดขาย</label>
      <p className="muted small">อายุใช้งานนับเป็นช่วง 24 ชั่วโมงตั้งแต่ซื้อสำเร็จ รายเดือนใช้ 30 วันเสมอ</p>
      {p && <p className="note">การแก้ราคามีผลกับการซื้อครั้งต่อไปเท่านั้น แพ็กเกจที่ลูกค้าซื้อไปแล้วไม่เปลี่ยน</p>}
      <Err>{err}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={doSave}>บันทึก</Btn></Actions>
    </>
  );
}

export function Products() {
  useDB();
  const { open } = useUI();
  return (
    <>
      <PageTop title="สินค้า / แพ็กเกจ" sub="ราคาและสิทธิ์ที่ลูกค้าซื้อได้"><Btn className="btn primary" onClick={() => open("สร้างสินค้า", p => <ProductForm {...p} />)}>+ สร้างสินค้า</Btn></PageTop>
      <div className="panel">
        <Table head={["ชื่อ", "ประเภท", "ราคา", "สิทธิ์", "อายุใช้งาน", "สถานะ", ""]}>
          {DB.products.map(p => (
            <tr key={p.id}>
              <td><b>{p.name}</b>{p.desc && <div className="muted small">{p.desc}</div>}</td><td>{TYPE_TH[p.type]}</td>
              <td>{baht(p.price)}{p.fullPrice > p.price && <div className="muted small" style={{ textDecoration: "line-through" }}>{baht(p.fullPrice)}</div>}</td>
              <td>ไพ่ 4 ใบ {p.quota.four} · เซลติก {p.quota.celtic}{p.type === "sub" ? " ต่อเดือน" : ""}</td>
              <td>{p.type === "sub" ? "30 วัน (รายเดือน)" : `${p.validityDays} วัน`}</td>
              <td><Badge cls={p.active ? "ok" : "off"}>{p.active ? "เปิดขาย" : "ปิดขาย"}</Badge></td>
              <td><Btn className="btn sm" onClick={() => open("แก้ไขสินค้า", x => <ProductForm {...x} p={p} />)}>แก้ไข</Btn></td>
            </tr>
          ))}
        </Table>
      </div>
      <p className="note" style={{ marginTop: 12 }}>ไพ่ 1 ใบ (วันละครั้ง) และไพ่ตัวแทนเจ้าชะตาเป็นบริการฟรี ไม่ต้องสร้างเป็นสินค้า ส่วนพักใจฟรีเสมอ</p>
    </>
  );
}

export function promoStatus(x) {
  const t = today();
  if (!x.active) return ["ปิด", "off"];
  if (x.start && t < x.start) return ["ยังไม่เริ่ม", "gold"];
  if (x.end && t > x.end) return ["หมดเขต", "off"];
  if (x.maxUses && x.used >= x.maxUses) return ["ใช้ครบแล้ว", "off"];
  return ["ใช้งานอยู่", "ok"];
}

function PromoForm({ close, x }) {
  const [d, setD, bind] = useForm(x ? JSON.parse(JSON.stringify(x)) : { id: uid("pr"), code: "", name: "", type: "percent", value: 10, appliesTo: "all", start: today(), end: "", maxUses: 0, used: 0, active: true });
  const [picked, setPicked] = useState(DB.products.map(p => p.id).filter(id => d.appliesTo === "all" || d.appliesTo.includes(id)));
  const [err, setErr] = useState("");
  const doSave = () => {
    const code = d.code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return setErr("โค้ดต้องเป็นตัวอังกฤษหรือตัวเลข 3–20 ตัว");
    if (DB.promos.some(y => y.code === code && (!x || y.id !== x.id))) return setErr("โค้ดนี้มีอยู่แล้ว");
    if (!picked.length) return setErr("เลือกสินค้าอย่างน้อย 1 รายการ");
    if (!Number.isInteger(d.value) || d.value <= 0) return setErr("มูลค่าส่วนลดต้องเป็นจำนวนเต็มมากกว่า 0");
    if (d.type === "percent" && d.value > 90) return setErr("ส่วนลดเปอร์เซ็นต์ต้องไม่เกิน 90%");
    const minPrice = Math.min(...picked.map(id => product(id).price));
    if (d.type === "amount" && d.value >= minPrice) return setErr(`ส่วนลดต้องน้อยกว่าราคาสินค้าที่ถูกที่สุดที่เลือก (${minPrice} บาท)`);
    if (!Number.isInteger(d.maxUses) || d.maxUses < 0) return setErr("จำนวนครั้งสูงสุดต้องเป็นจำนวนเต็ม 0 ขึ้นไป");
    if (d.maxUses && d.maxUses < d.used) return setErr(`มีคนใช้ไปแล้ว ${d.used} ครั้ง จำนวนสูงสุดต้องไม่น้อยกว่านี้`);
    if (!d.start) return setErr("กรุณาใส่วันเริ่ม");
    if (d.end && d.end < d.start) return setErr("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม");
    if (!x && d.end && d.end < today()) return setErr("วันสิ้นสุดผ่านไปแล้ว");
    const y = { ...d, code, appliesTo: picked.length === DB.products.length ? "all" : picked };
    if (x) Object.assign(x, y); else DB.promos.push(y);
    if (save(`${x ? "แก้ไข" : "สร้าง"}โปรโมชั่น ${code}`)) { close(); toast("บันทึกแล้ว"); }
  };
  return (
    <>
      <div className="grid2">
        <Field label={x && x.used ? "โค้ด (มีคนใช้แล้ว แก้ไม่ได้)" : "โค้ด (ภาษาอังกฤษ/ตัวเลข)"} id="pr-c"><input className="input" id="pr-c" disabled={!!(x && x.used)} {...bind("code")} /></Field>
        <Field label="ชื่อโปรโมชั่น" id="pr-n"><input className="input" id="pr-n" {...bind("name")} /></Field>
      </div>
      <div className="grid3">
        <Field label="ประเภทส่วนลด" id="pr-t"><select className="input" id="pr-t" {...bind("type")}><option value="percent">ลดเป็นเปอร์เซ็นต์</option><option value="amount">ลดเป็นบาท</option></select></Field>
        <Field label="มูลค่าส่วนลด" id="pr-v"><input className="input" id="pr-v" {...bind("value", "number")} /></Field>
        <Field label="จำนวนครั้งสูงสุด (0 = ไม่จำกัด)" id="pr-m"><input className="input" id="pr-m" {...bind("maxUses", "number")} /></Field>
      </div>
      <div className="grid2">
        <Field label="เริ่ม" id="pr-s"><input className="input" id="pr-s" {...bind("start", "date")} /></Field>
        <Field label="สิ้นสุด (เว้นว่าง = ไม่มีวันสิ้นสุด)" id="pr-e"><input className="input" id="pr-e" {...bind("end", "date")} /></Field>
      </div>
      <label className="f">ใช้กับสินค้า</label>
      {DB.products.map(p => (
        <label key={p.id} className="chk" htmlFor={"pa-" + p.id}><input type="checkbox" id={"pa-" + p.id} checked={picked.includes(p.id)} onChange={e => setPicked(e.target.checked ? [...picked, p.id] : picked.filter(i => i !== p.id))} />{p.name}</label>
      ))}
      <label className="chk" htmlFor="pr-act"><input type="checkbox" id="pr-act" checked={d.active} onChange={e => setD({ ...d, active: e.target.checked })} />เปิดใช้งาน</label>
      <Err>{err}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={doSave}>บันทึก</Btn></Actions>
    </>
  );
}

export function Promos() {
  useDB();
  const { open, confirm } = useUI();
  return (
    <>
      <PageTop title="โปรโมชั่น" sub="โค้ดส่วนลดสำหรับสินค้า"><Btn className="btn primary" onClick={() => open("สร้างโปรโมชั่น", p => <PromoForm {...p} />)}>+ สร้างโปรโมชั่น</Btn></PageTop>
      <div className="panel">
        {DB.promos.length ? (
          <Table head={["โค้ด", "ชื่อ", "ส่วนลด", "ใช้กับ", "ช่วงเวลา", "ใช้แล้ว", "สถานะ", ""]}>
            {DB.promos.map(x => { const [st, cls] = promoStatus(x); return (
              <tr key={x.id}>
                <td><b>{x.code}</b></td><td>{x.name}</td><td>{x.type === "percent" ? `${x.value}%` : baht(x.value)}</td>
                <td>{x.appliesTo === "all" ? "ทุกสินค้า" : x.appliesTo.map(id => (product(id) || {}).name || id).join(", ")}</td>
                <td>{fmtDate(x.start)} – {fmtDate(x.end)}</td><td>{x.used}{x.maxUses ? "/" + x.maxUses : ""}</td><td><Badge cls={cls}>{st}</Badge></td>
                <td><div className="row"><Btn className="btn sm" onClick={() => open("แก้ไขโปรโมชั่น", p => <PromoForm {...p} x={x} />)}>แก้ไข</Btn>
                  <Btn className="btn sm danger" onClick={() => confirm(`ลบโปรโมชั่น ${x.code}?`, () => { DB.promos = DB.promos.filter(y => y !== x); save(`ลบโปรโมชั่น ${x.code}`); }, "ลบ")}>ลบ</Btn></div></td>
              </tr>); })}
          </Table>
        ) : <Empty>ยังไม่มีโปรโมชั่น</Empty>}
      </div>
      <p className="note" style={{ marginTop: 12 }}>ไม่ควรใช้ข้อความกดดันแบบนับถอยหลังในโปรโมชั่น เพื่อให้เข้ากับโทนอ่อนโยนของดูใจ</p>
    </>
  );
}
