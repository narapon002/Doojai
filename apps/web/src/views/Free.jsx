import { useEffect, useRef, useState } from "react";
import { CARDS, FREE_INFO, cardName, fmtLeft, significatorOf, validateBirth } from "@core";
import { useApp, freeLeftMs, markFreeUsed } from "../AppContext.jsx";
import { Btn } from "../components/Common.jsx";
import { CardFace, CardBack } from "../components/Card.jsx";
import BirthFields from "../components/BirthFields.jsx";

function FreeHead({ mode, sub }) {
  const { go } = useApp();
  return (
    <div className="rhead">
      <div><p className="muted small" style={{ margin: 0 }}>{FREE_INFO[mode].name} · ฟรี</p><h2 tabIndex={-1}>{sub}</h2></div>
      <Btn className="btn link" onClick={() => go("spread")}>← เปลี่ยนรูปแบบ</Btn>
    </div>
  );
}
function Upsell({ text }) {
  const { startReading } = useApp();
  return (
    <div className="panel"><h3>อยากรู้ละเอียดกว่านี้?</h3><p className="muted">{text}</p>
      <div className="row"><Btn className="btn primary" onClick={() => startReading("four")}>ไพ่ 4 ใบ</Btn><Btn onClick={() => startReading("celtic")}>เซลติกครอส 10 ใบ</Btn></div>
    </div>
  );
}

export default function Free() {
  const { free, setFree, go, startReading, setShuffling } = useApp();
  const qRef = useRef(null), dateRef = useRef(null), genderRef = useRef(null);
  const [err, setErr] = useState("");
  const upd = p => { setFree(f => ({ ...f, ...p })); window.scrollTo(0, 0); };

  useEffect(() => { if (free && free.step === "question" && qRef.current) qRef.current.focus(); }, [free && free.step]);
  useEffect(() => {
    if (free && free.mode === "one" && free.step === "pick" && !free.shuffled) { setFree(f => ({ ...f, shuffled: true })); setShuffling(true); }
  }, [free, setFree, setShuffling]);

  if (!free) return <div className="panel empty"><p>ยังไม่ได้เลือกรูปแบบ</p><Btn className="btn primary" onClick={() => go("spread")}>เลือกรูปแบบการดูดวง</Btn></div>;
  const f = free;

  if (f.mode === "one") {
    if (f.step === "used") return (
      <>
        <FreeHead mode="one" sub="ใช้สิทธิ์ฟรีของวันนี้แล้ว" />
        <div className="panel center"><div className="ring" aria-hidden="true">ᛟ</div>
          <p>ดูไพ่ 1 ใบฟรีได้ 1 ครั้งทุก 24 ชั่วโมง ดูฟรีได้อีกครั้งในอีก {fmtLeft(freeLeftMs())}</p>
          <p className="muted small">ผลไพ่ 1 ใบไม่ถูกบันทึกไว้ในประวัติ</p></div>
        <Upsell text="ไพ่ 4 ใบและเซลติกครอสตอบได้ละเอียดกว่า และบันทึกผลไว้ดูย้อนหลังได้" />
      </>
    );
    if (f.step === "question") {
      const next = () => upd({ q: f.q.trim(), step: "pick" });
      return (
        <>
          <FreeHead mode="one" sub="ตั้งคำถาม" />
          <div className="panel">
            <label htmlFor="f-q">คำถามของคุณ (ไม่บังคับ)</label>
            <input ref={qRef} className="input" id="f-q" type="text" maxLength={140} placeholder="เช่น วันนี้ควรระวังเรื่องอะไร" value={f.q}
              onChange={e => setFree({ ...f, q: e.target.value })} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); next(); } }} />
            <p className="muted small" style={{ marginTop: 8 }}>ฟรี 1 ครั้งทุก 24 ชั่วโมง ผลไม่ถูกบันทึกไว้ในประวัติ</p>
            <div className="row" style={{ marginTop: 12 }}><Btn className="btn primary lg" onClick={next}>ไปเลือกไพ่</Btn></div>
          </div>
        </>
      );
    }
    if (f.step === "pick") return (
      <>
        <FreeHead mode="one" sub="เลือกไพ่ 1 ใบ" />
        {f.q && <p className="muted">คำถาม: <b style={{ color: "var(--ink)" }}>{f.q}</b></p>}
        <div className="panel" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <p className="muted small" style={{ margin: 0 }}>ไพ่ 78 ใบถูกสับและคว่ำไว้ ตั้งใจแล้วเลือกไพ่ 1 ใบ</p>
          <div className="pick-grid" role="group" aria-label="ไพ่ 78 ใบที่คว่ำอยู่">
            {f.order.map(i => (
              <button key={i} className="pick" type="button" aria-label="เลือกไพ่ใบนี้" onClick={() => { markFreeUsed(); upd({ pick: i, step: "result" }); }}><CardBack /></button>
            ))}
          </div>
        </div>
      </>
    );
    const c = CARDS[f.pick], rev = f.rev[f.pick];
    return (
      <>
        <FreeHead mode="one" sub="ไพ่ของคุณวันนี้" />
        <div className="panel center free-card">
          {f.q && <p className="muted" style={{ margin: "0 0 8px" }}>คำถาม: {f.q}</p>}
          <div style={{ width: 170, margin: "0 auto 14px" }}><CardFace card={c} rev={rev} anim /></div>
          <h3>{cardName(c)} <span className={"badge " + (rev ? "rev" : "up")}>{rev ? "กลับหัว" : "หงาย"}</span></h3>
          <p className="muted small">{c.en}</p>
          <p style={{ margin: "10px auto", textAlign: "left" }}>{rev ? c.rev : c.up}</p>
          {c.runeName && !rev && <p className="note" style={{ textAlign: "left" }}>รูน {c.runeName}: {c.runeMean}</p>}
          <p className="muted small" style={{ marginTop: 12 }}>ผลนี้ไม่ถูกบันทึกไว้ในประวัติ ดูฟรีครั้งต่อไปได้ใน 24 ชั่วโมง</p>
        </div>
        <Upsell text="ไพ่ 1 ใบให้คำตอบสั้น ๆ ถ้าอยากเห็นทั้งความรู้สึก การตอบสนอง และผลหลังเรื่องจบ ลองไพ่ 4 ใบหรือเซลติกครอส" />
      </>
    );
  }

  // ไพ่ตัวแทนเจ้าชะตา
  if (f.step === "birth") {
    const submit = () => {
      const e = validateBirth(f.birth.date) || (!f.birth.gender ? "กรุณาเลือกเพศ" : "");
      if (e) { setErr(e); (f.birth.date ? genderRef : dateRef).current.focus(); return; }
      setErr(""); upd({ sig: significatorOf(f.birth), step: "sig" });
    };
    return (
      <>
        <FreeHead mode="sig" sub="วันเกิดและเพศ" />
        <div className="panel">
          <p className="muted">ไพ่ตัวแทนเจ้าชะตาหาจากราศีและอายุของคุณ</p>
          <div style={{ display: "grid", gap: 14 }}>
            <BirthFields idPrefix="f-birth" birth={f.birth} dateRef={dateRef} genderRef={genderRef} onChange={b => { setErr(""); setFree({ ...f, birth: b }); }} />
          </div>
          <p className="err" role="alert">{err}</p>
          <div className="row" style={{ marginTop: 10 }}><Btn className="btn primary lg" onClick={submit}>ดูไพ่ตัวแทนของฉัน</Btn></div>
          <p className="muted small" style={{ marginTop: 12 }}>อายุมากกว่า 20 ปีใช้ราชา/ราชินี อายุ 20 ปีลงมาใช้เจ้าชาย/เจ้าหญิง · ข้อมูลนี้ไม่ถูกส่งออกจากเครื่องคุณ</p>
        </div>
      </>
    );
  }
  const s = f.sig, c = s.card;
  return (
    <>
      <FreeHead mode="sig" sub="ไพ่ตัวแทนของคุณ" />
      <div className="panel center free-card">
        <p className="muted" style={{ margin: 0 }}>{s.zodiac} · ธาตุ{s.element} · อายุ {s.age} ปี</p>
        <p className="small muted" style={{ margin: "4px 0 0" }}>ราศีตรวจสอบแบบสากล (เช่น ราศีเมษ 21 มี.ค. – 19 เม.ย.) อาจต่างจากราศีแบบไทย</p>
        <div style={{ width: 170, margin: "14px auto" }}><CardFace card={c} anim /></div>
        <h3>{c.th}</h3>
        <p className="muted small">{c.en}</p>
        <p style={{ margin: "10px auto", textAlign: "left" }}>{c.up}</p>
        <p className="note" style={{ textAlign: "left" }}>ไพ่ใบนี้คือตัวแทนของคุณ ใช้เป็นจุดเริ่มต้นของการอ่านแบบเซลติกครอส</p>
        <div className="row" style={{ justifyContent: "center", marginTop: 16 }}>
          <Btn className="btn primary lg" onClick={() => startReading("celtic", { birth: { ...f.birth }, phase: "sig" })}>ดูต่อแบบเซลติกครอส 10 ใบ</Btn>
          <Btn className="btn link" onClick={() => upd({ step: "birth" })}>แก้วันเกิด</Btn>
        </div>
      </div>
    </>
  );
}
