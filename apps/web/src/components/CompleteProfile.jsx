import { useState } from "react";
import { localToday, validateBirth } from "@core";
import { useApp, api } from "../AppContext.jsx";
import { Btn } from "./Common.jsx";

/**
 * ข้อมูลสมาชิกไม่ครบ (สมัครด้วยลิงก์อีเมลแต่เปิดลิงก์บนอุปกรณ์อื่น ข้อมูลฟอร์มจึงไม่ตามมา)
 * ขอให้กรอกช่องที่ขาด อย่างน้อยวันเกิด
 */
export default function CompleteProfile() {
  const { user, setUser, toast } = useApp();
  const [d, setD] = useState({ first: "", last: "", phone: "", birth: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (!user || !user.needsProfile) return null;
  const need = { first: !user.first, last: !user.last, phone: !user.phone };
  const save = async () => {
    const ph = d.phone.replace(/[^0-9]/g, "");
    if ((need.first && !d.first.trim()) || (need.last && !d.last.trim())) { setErr("กรุณากรอกชื่อและนามสกุล"); return; }
    if (need.phone && (ph.length < 9 || ph.length > 10)) { setErr("เบอร์โทรควรมี 9–10 หลัก"); return; }
    const b = validateBirth(d.birth);
    if (b) { setErr(b); return; }
    setBusy(true); setErr("");
    try {
      const u = await api.auth.updateProfile(user, { first: d.first.trim(), last: d.last.trim(), phone: ph, birth: d.birth });
      setUser(u); toast("บันทึกข้อมูลแล้ว");
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const f = (k, label, type, ac) => (
    <div><label htmlFor={"cp-" + k}>{label}</label>
      <input className="input" id={"cp-" + k} type={type} autoComplete={ac} value={d[k]} onChange={e => setD({ ...d, [k]: e.target.value })} /></div>
  );
  return (
    <div className="panel" role="region" aria-labelledby="cp-h">
      <h3 id="cp-h" style={{ marginTop: 0 }}>กรอกข้อมูลให้ครบอีกนิด</h3>
      <p className="muted small" style={{ marginTop: -4 }}>บัญชี {user.email} ยังไม่มีวันเกิด ใช้หาไพ่ตัวแทนและราศีของคุณ</p>
      <div className="co-grid">
        {need.first && f("first", "ชื่อ", "text", "given-name")}
        {need.last && f("last", "นามสกุล", "text", "family-name")}
        {need.phone && f("phone", "เบอร์โทร", "tel", "tel")}
        <div><label htmlFor="cp-birth">วันเดือนปีเกิด</label>
          <input className="input" id="cp-birth" type="date" min="1900-01-01" max={localToday()} autoComplete="bday" value={d.birth} onChange={e => setD({ ...d, birth: e.target.value })} />
          <p className="muted small" style={{ margin: "4px 0 0" }}>ใช้ปี ค.ศ. เช่น 1995</p></div>
      </div>
      <p className="err" role="alert">{err}</p>
      <Btn className="btn primary" onClick={save} disabled={busy}>{busy ? "กำลังบันทึก..." : "บันทึกข้อมูล"}</Btn>
    </div>
  );
}
