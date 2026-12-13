import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export const UICtx = createContext(null);
export const useUI = () => useContext(UICtx);

export const Btn = ({ children, onClick, className = "btn", ...rest }) => <button type="button" className={className} onClick={onClick} {...rest}>{children}</button>;

export function Field({ label, id, children }) {
  return <div><label className="f" htmlFor={id}>{label}</label>{children}</div>;
}
export const Err = ({ children }) => <p className="err" role="alert">{children}</p>;
export const Badge = ({ cls, children, style }) => <span className={"badge " + cls} style={style}>{children}</span>;

export function Switch({ on, label, onToggle }) {
  return (
    <button type="button" className={"sw" + (on ? " on" : "")} role="switch" aria-checked={on ? "true" : "false"} aria-label={label} onClick={onToggle}>
      <span className="knob" aria-hidden="true" /><span>{on ? "เปิดใช้งาน" : "ปิดอยู่"}</span>
    </button>
  );
}
export const PageTop = ({ title, sub, children }) => (
  <div className="top"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="row">{children}</div></div>
);
export const Table = ({ head, children, className }) => (
  <div className="tbl"><table className={className}><thead><tr>{head.map((t, i) => <th key={i}>{t}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
);
export const Empty = ({ children }) => <p className="empty">{children}</p>;

/** หน้าต่างซ้อน: Body เป็นคอมโพเนนต์ที่รับ close แล้ววาดปุ่มของตัวเอง */
export function Modal({ title, Body, onClose }) {
  const box = useRef(null), last = useRef(document.activeElement);
  useEffect(() => {
    const f = box.current && box.current.querySelector("input,select,textarea,button:not(.btn.link)");
    if (f) f.focus();
    const key = e => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    const el = last.current;
    return () => { document.removeEventListener("keydown", key); if (el && document.contains(el)) el.focus(); };
  }, [onClose]);
  return (
    <div className="modal-wrap" role="dialog" aria-modal="true" aria-labelledby="mt" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="panel" ref={box}><h2 id="mt">{title}</h2><Body close={onClose} /></div>
    </div>
  );
}
export const Actions = ({ children }) => <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>{children}</div>;

export function useModalApi() {
  const [modal, setModal] = useState(null);
  const close = useCallback(() => setModal(null), []);
  const open = useCallback((title, Body) => setModal({ title, Body, key: Date.now() }), []);
  const confirm = (text, onYes, yesLabel = "ยืนยัน") => open("ยืนยัน", ({ close }) => (
    <><p>{text}</p><Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn danger" onClick={() => { close(); onYes(); }}>{yesLabel}</Btn></Actions></>
  ));
  const reason = (title, text, yesLabel, onYes) => open(title, ({ close }) => {
    const [r, setR] = useState(""), [err, setErr] = useState("");
    return (
      <>
        <p>{text}</p>
        <Field label="เหตุผล (บันทึกไว้ตรวจสอบ)" id="rs-in"><textarea className="input" id="rs-in" rows={2} maxLength={200} value={r} onChange={e => setR(e.target.value)} /></Field>
        <Err>{err}</Err>
        <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn danger" onClick={() => { if (r.trim().length < 3) { setErr("กรุณาใส่เหตุผล"); return; } close(); onYes(r.trim()); }}>{yesLabel}</Btn></Actions>
      </>
    );
  });
  return { modal, open, close, confirm, reason };
}

/** ช่องกรอกที่ผูกกับ object ฟอร์ม */
export function useForm(init) {
  const [d, setD] = useState(init);
  const bind = (k, type = "text") => ({
    value: d[k] ?? "", type,
    onChange: e => setD(x => ({ ...x, [k]: type === "number" ? (e.target.value === "" ? "" : +e.target.value) : e.target.value }))
  });
  return [d, setD, bind];
}
