import { useState } from "react";

/** ส่วนเล็ก ๆ ที่ใช้หลายหน้า */
export const Btn = ({ children, onClick, className = "btn", ...rest }) => (
  <button type="button" className={className} onClick={onClick} {...rest}>{children}</button>
);

export function CrisisCard() {
  return (
    <div className="panel crisis" role="note">
      <h3>ถ้าตอนนี้รู้สึกหนักมาก คุณไม่ต้องผ่านมันคนเดียว</h3>
      <p>คุยกับนักจิตวิทยาได้ที่ <b>สายด่วนสุขภาพจิต 1323</b> ฟรี ตลอด 24 ชั่วโมง ทั้งโทรและแชต เป็นความลับ</p>
      <p className="small muted">ถ้ามีอันตรายต่อชีวิตตอนนี้ โทร 1669 หรือไปโรงพยาบาลใกล้บ้าน และบอกคนที่ไว้ใจให้อยู่ด้วย</p>
      <div className="row"><a className="btn primary" href="tel:1323">โทร 1323</a></div>
    </div>
  );
}

export function HealCard({ m, focusRef }) {
  return (
    <div className="panel heal" aria-live="polite" tabIndex={focusRef ? -1 : undefined} ref={focusRef}>
      <p className="k">♡ {m.title}</p>
      <p className="answer" style={{ margin: 0 }}>{m.text}</p>
    </div>
  );
}

export function Hotline() {
  return (
    <div className="panel hotline" role="note">
      <div>
        <b>ไม่ต้องผ่านเรื่องหนักใจคนเดียว</b>
        <p className="small muted" style={{ margin: "2px 0 0" }}>สายด่วนสุขภาพจิต 1323 ฟรี ตลอด 24 ชั่วโมง · มีอันตรายต่อชีวิตตอนนี้ โทร 1669</p>
      </div>
      <div className="row"><a className="btn primary sm" href="tel:1323">โทร 1323</a><a className="btn sm" href="tel:1669">โทร 1669</a></div>
    </div>
  );
}

/** ปุ่มที่ต้องกดสองครั้งเพื่อยืนยัน เช่น ลบ */
export function ConfirmButton({ label, confirmLabel = "กดอีกครั้งเพื่อยืนยัน", onConfirm, className = "btn ghost" }) {
  const [armed, setArmed] = useState(false);
  return <Btn className={className} onClick={() => (armed ? onConfirm() : setArmed(true))}>{armed ? confirmLabel : label}</Btn>;
}
