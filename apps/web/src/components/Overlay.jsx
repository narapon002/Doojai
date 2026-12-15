import { useEffect, useRef, useState } from "react";
import { fmtDate, fmtDay, discountFor, validityLabel } from "@core";
import { useApp, api } from "../AppContext.jsx";
import { Btn } from "./Common.jsx";
import AuthBox from "./AuthBox.jsx";

/** หน้าต่างซ้อนกลางจอ พร้อมกักโฟกัสและปิดด้วย Esc */
export default function OverlayHost() {
  const { overlay, closeOverlay } = useApp();
  const scrim = useRef(null);
  useEffect(() => {
    if (!overlay || !scrim.current) return;
    const f = scrim.current.querySelector("input,button");
    if (f) f.focus();
  }, [overlay && overlay.type]);
  // Esc ปิดหน้าต่างได้เสมอ แม้โฟกัสหลุดไปที่ body
  useEffect(() => {
    if (!overlay) return undefined;
    const esc = e => { if (e.key === "Escape") { e.preventDefault(); closeOverlay(); } };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [overlay, closeOverlay]);
  if (!overlay) return null;
  const onKey = e => {
    if (e.key !== "Tab") return;
    const f = [...scrim.current.querySelectorAll("button,input,a[href]")].filter(x => !x.disabled);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  return (
    <div className="scrim" ref={scrim} onKeyDown={onKey} onClick={e => { if (e.target === scrim.current) closeOverlay(); }}>
      {overlay.type === "confirmRestart" && <ConfirmRestart {...overlay} />}
      {overlay.type === "checkout" && <Checkout pid={overlay.pid} />}
    </div>
  );
}

function ConfirmRestart({ spread, opt }) {
  const { closeOverlay, startReading, go } = useApp();
  return (
    <div className="panel sheet" role="dialog" aria-modal="true" aria-labelledby="cf-h">
      <h3 id="cf-h">เริ่มดูดวงใหม่?</h3>
      <p className="muted">การดูดวงที่ทำค้างไว้ยังไม่ได้บันทึก ถ้าเริ่มใหม่ ผลเดิมจะหายไป</p>
      <div className="row">
        <Btn className="btn primary" onClick={() => { closeOverlay(); startReading(spread, { ...opt, force: true }); }}>เริ่มใหม่</Btn>
        <Btn className="btn ghost" onClick={() => go("reading")}>กลับไปทำต่อ</Btn>
      </div>
    </div>
  );
}

function FakeQr() {
  return (
    <figure className="qr-wrap">
      <div className="qr" aria-label="ตัวอย่าง QR พร้อมเพย์ ไม่ใช่ QR จริง" role="img">
        {Array.from({ length: 121 }, (_, i) => {
          const x = i % 11, y = (i / 11) | 0;
          const fin = (a, b) => x >= a && x < a + 3 && y >= b && y < b + 3;
          const on = fin(0, 0) || fin(8, 0) || fin(0, 8) ? !(x % 8 === 1 && y % 8 === 1) : ((x * 7919 + y * 104729 + x * y * 31) % 11) < 5;
          return <i key={i} className={on ? "on" : ""} />;
        })}
      </div>
      <figcaption aria-hidden="true">ตัวอย่าง</figcaption>
    </figure>
  );
}

function Checkout({ pid }) {
  const { user, products, closeOverlay, refreshEnt, credit, session, nav, setNav, go, startReading } = useApp();
  const P = products.find(p => p.id === pid);
  const [step, setStep] = useState(user ? "pay" : "info");
  const [fromInfo, setFromInfo] = useState(false);
  const [codeIn, setCodeIn] = useState("");
  const [promo, setPromo] = useState(null);
  const [codeMsg, setCodeMsg] = useState({ text: "", cls: "small" });
  const [method, setMethod] = useState("promptpay");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [pack, setPack] = useState(null);
  const headRef = useRef(null);
  const firstStep = useRef(true);
  // เปลี่ยนขั้น (เช่น ล็อกอินเสร็จ) ย้ายโฟกัสไปหัวข้อ ไม่ให้หลุดไป body
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    if (headRef.current) headRef.current.focus();
  }, [step]);
  if (!P) return null;
  const disc = discountFor(promo, P.price), total = P.price - disc;
  const demo = api.checkout.demo;

  const apply = async () => {
    const c = codeIn.trim().toUpperCase();
    if (!c) { setPromo(null); setCodeMsg({ text: "", cls: "small" }); return; }
    const r = await api.catalog.checkPromo(c, P.id);
    if (r.ok) { setPromo(r.promo); setCodeMsg({ text: `ใช้โค้ด ${c} แล้ว`, cls: "small ok" }); }
    else { setPromo(null); setCodeMsg({ text: r.error === "notyet" ? `โค้ดนี้ใช้ได้ตั้งแต่ ${fmtDay(String(r.start))}` : r.error, cls: "small err" }); }
  };
  const pay = async () => {
    setBusy(true); setErr("");
    try {
      const r = await api.checkout.purchase(user, { product: P, promo, amount: total, method });
      if (r.status === "redirect") { window.location.assign(r.url); return; }
      await refreshEnt();
      setPack(r.pack); setStep("done");
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const head = (
    <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        <p className="small muted" style={{ margin: 0 }}>{step === "info" ? "ขั้นที่ 1 จาก 2 · บัญชีผู้ใช้" : step === "pay" ? (fromInfo ? "ขั้นที่ 2 จาก 2 · ชำระเงิน" : "ชำระเงิน") : "เรียบร้อย"}</p>
        <h3 id="co-h" ref={headRef} tabIndex={-1} style={{ margin: "2px 0 0" }}>{step === "done" ? "ซื้อแพ็กเกจสำเร็จ" : P.name}</h3>
      </div>
      <Btn className="btn link" onClick={closeOverlay} aria-label="ปิด">✕</Btn>
    </div>
  );
  const ps = nav.pendingStart;
  const clearPending = () => setNav({ pendingStart: null, promoNotice: null });

  return (
    <div className="panel sheet checkout" role="dialog" aria-modal="true" aria-labelledby="co-h">
      {head}
      {step === "info" && (
        <AuthBox resume={{ pid, pendingStart: nav.pendingStart, promoNotice: nav.promoNotice }} intro="สมัครหรือเข้าสู่ระบบก่อน เพื่อผูกสิทธิ์ที่ซื้อกับบัญชีของคุณ" onDone={() => { setFromInfo(true); setStep("pay"); }} />
      )}
      {step === "pay" && (
        <div>
          {user && <p className="small muted" style={{ margin: "4px 0 10px" }}>บัญชี: {user.first ? `${user.first} ${user.last}` : user.name} · {user.email}</p>}
          <div className="co-sum">
            <div className="co-line"><span>{P.name}</span><span>{P.fullPrice > P.price && <s className="muted" style={{ marginRight: 6 }}>{P.fullPrice} บาท</s>}{P.price} บาท</span></div>
            {promo && <div className="co-line"><span>โค้ด {promo.code} ({promo.type === "amount" ? `−${promo.value} บาท` : `−${promo.value}%`})</span><span>−{disc} บาท</span></div>}
            <div className="co-line total"><span>ยอดชำระ</span><span>{total} บาท</span></div>
            <p className="small muted" style={{ margin: "6px 0 0" }}>
              ได้สิทธิ์ {[P.four ? `ไพ่ 4 ใบ ${P.four} ครั้ง` : "", P.celtic ? `เซลติกครอส ${P.celtic} ครั้ง` : ""].filter(Boolean).join(" + ")} · ใช้ได้ {validityLabel(P.days)}
            </p>
          </div>
          <label htmlFor="co-code">โค้ดส่วนลด (ถ้ามี)</label>
          <div className="row">
            <div style={{ flex: 1 }}>
              <input className="input" id="co-code" placeholder="เช่น WELCOME10" style={{ textTransform: "uppercase" }} value={codeIn}
                onChange={e => setCodeIn(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} />
            </div>
            <Btn onClick={apply}>ใช้โค้ด</Btn>
          </div>
          <p className={codeMsg.cls} role="status" style={{ margin: "4px 0 0" }}>{codeMsg.text}</p>
          <label style={{ marginTop: 12 }}>ช่องทางชำระเงิน</label>
          <div className="seg" role="group" aria-label="ช่องทางชำระเงิน">
            {[["promptpay", "พร้อมเพย์"], ["card", "บัตรเครดิต/เดบิต"]].map(([k, t]) => (
              <button key={k} type="button" aria-pressed={method === k ? "true" : "false"} onClick={() => setMethod(k)}>{t}</button>
            ))}
          </div>
          {method === "promptpay"
            ? <div className="co-qr">{demo && <FakeQr />}<p className="small muted" style={{ margin: 0 }}>{demo ? "สแกนจ่ายด้วยแอปธนาคาร ระบบจะยืนยันให้อัตโนมัติเมื่อได้รับเงิน (ตอนใช้งานจริง)" : "กดชำระแล้วระบบจะแสดง QR พร้อมเพย์ของผู้ให้บริการรับชำระเงิน ยืนยันอัตโนมัติเมื่อได้รับเงิน"}</p></div>
            : <p className="small muted">เมื่อกดชำระ ระบบจะพาไปหน้าชำระด้วยบัตรของผู้ให้บริการรับชำระเงินที่ปลอดภัย เว็บดูใจไม่เก็บเลขบัตร</p>}
          {err && <p className="err" role="alert">{err}</p>}
          <Btn className="btn primary wide" onClick={pay} disabled={busy}>{busy ? "กำลังดำเนินการ..." : demo ? "ยืนยันการชำระเงิน (ทดลอง)" : `ชำระเงิน ${total} บาท`}</Btn>
        </div>
      )}
      {step === "done" && pack && (
        <div>
          <p>ได้สิทธิ์{[pack.four ? ` ไพ่ 4 ใบ ${pack.four} ครั้ง` : "", pack.celtic ? ` เซลติกครอส ${pack.celtic} ครั้ง` : ""].filter(Boolean).join(" +")} ใช้ได้ถึง {fmtDate(pack.expire)}</p>
          <p className="small muted">ดูสิทธิ์คงเหลือและประวัติการซื้อได้ที่หน้าบัญชี</p>
          <div className="row" style={{ marginTop: 10 }}>
            {ps && ps.resume && session && credit(ps.spread)
              ? <Btn className="btn primary" onClick={() => { clearPending(); go("reading"); }}>กลับไปเปิดไพ่ที่เลือกไว้</Btn>
              : ps && credit(ps.spread)
                ? <Btn className="btn primary" onClick={() => { clearPending(); startReading(ps.spread, { question: ps.question, birth: ps.birth, force: true, phase: ps.birth ? "sig" : null }); }}>เริ่มดู{ps.spread === "four" ? "ไพ่ 4 ใบ" : "เซลติกครอส"}เลย</Btn>
                : <Btn className="btn primary" onClick={() => { setNav({ promoNotice: null }); go("spread"); }}>ไปเลือกรูปแบบการดูดวง</Btn>}
            <Btn className="btn ghost" onClick={() => { setNav({ promoNotice: null }); closeOverlay(); }}>ปิด</Btn>
          </div>
        </div>
      )}
      {step !== "done" && demo && <p className="note small" style={{ margin: "8px 0 0" }}>เว็บทดลอง: ไม่มีการเก็บเงินจริง</p>}
    </div>
  );
}
