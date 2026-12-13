import { useEffect, useRef, useState } from "react";
import { POS, PHASES, SPREAD_INFO, CROSS_POS, cardName, healMsg, significatorOf, summarize, validateBirth, newDeckOrder } from "@core";
import { useApp, drawnCards, sigOf } from "../AppContext.jsx";
import { Btn, HealCard } from "../components/Common.jsx";
import { CardFace, CardBack } from "../components/Card.jsx";
import { SummaryBody } from "../components/Summary.jsx";
import BirthFields from "../components/BirthFields.jsx";

function StepBar() {
  const { session, setPhase } = useApp();
  const phases = PHASES[session.spread], cur = phases.indexOf(session.phase);
  return (
    <ol className="steps" aria-label="ขั้นตอน">
      {SPREAD_INFO[session.spread].steps.map((t, i) => (
        <li key={t} className={i < cur ? "done" : i === cur ? "cur" : ""} aria-current={i === cur ? "step" : undefined}>
          {session.phase === "summary" && phases[i] === "revealing"
            ? <button type="button" className="btn link" style={{ padding: 0, minHeight: 32, color: "inherit", fontSize: "inherit" }} onClick={() => setPhase("revealing")}>{t}</button>
            : t}
        </li>
      ))}
    </ol>
  );
}
function ReadingHead({ backLabel, onBack }) {
  const { session } = useApp();
  const info = SPREAD_INFO[session.spread];
  return (
    <>
      <div className="rhead">
        <div><p className="muted small" style={{ margin: 0 }}>{info.name}</p><h2 tabIndex={-1} className="phase-h">{info.steps[PHASES[session.spread].indexOf(session.phase)]}</h2></div>
        {onBack && <Btn className="btn link" onClick={onBack}>← {backLabel}</Btn>}
      </div>
      <StepBar />
    </>
  );
}
const QuestionLine = ({ q, style }) => (q ? <p className="muted" style={style}>คำถาม: <b style={{ color: "var(--ink)" }}>{q}</b></p> : null);

function PhQuestion() {
  const { session, patchSession, setPhase, go } = useApp();
  const ref = useRef(null);
  const [err, setErr] = useState("");
  useEffect(() => { ref.current && ref.current.focus(); }, []);
  const next = () => {
    const q = session.question.trim();
    if (!q) { setErr("กรุณาพิมพ์คำถามก่อนเลือกไพ่"); ref.current.focus(); return; }
    patchSession({ question: q }); setPhase("picking");
  };
  return (
    <>
      <ReadingHead backLabel="เปลี่ยนรูปแบบ" onBack={() => go("spread")} />
      <div className="panel">
        <label htmlFor="q-input">คำถามของคุณ</label>
        <input ref={ref} className="input" id="q-input" type="text" maxLength={140} placeholder="เช่น ควรย้ายงานในปีนี้หรือไม่" value={session.question}
          onChange={e => { setErr(""); patchSession({ question: e.target.value }); }} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); next(); } }} />
        <p className="err" role="alert">{err}</p>
        <p className="muted small" style={{ marginTop: 8 }}>ถามเรื่องเดียวให้ชัด เช่น เรื่องงาน ความรัก หรือการตัดสินใจ</p>
        <div className="row" style={{ marginTop: 12 }}><Btn className="btn primary lg" onClick={next}>ไปเลือกไพ่</Btn></div>
      </div>
      <div className="panel"><h3>4 ตำแหน่งที่จะได้อ่าน</h3>
        <ol style={{ margin: 0, paddingLeft: 22 }}>{POS.four.map(p => <li key={p.t}><b>{p.t}</b> · <span className="muted">{p.d}</span></li>)}</ol>
      </div>
    </>
  );
}

function PhBirth() {
  const { session, patchSession, setPhase, go } = useApp();
  const [draft, setDraft] = useState(session.birth ? { ...session.birth } : { date: "", gender: "" });
  const [err, setErr] = useState("");
  const dateRef = useRef(null), genderRef = useRef(null);
  const preview = draft.date && !validateBirth(draft.date) && draft.gender ? significatorOf(draft) : null;
  const submit = () => {
    const e = validateBirth(draft.date) || (!draft.gender ? "กรุณาเลือกเพศ" : "");
    if (e) { setErr(e); (draft.date ? genderRef : dateRef).current.focus(); return; }
    patchSession({ birth: { ...draft }, question: session.question.trim() }); setPhase("sig");
  };
  return (
    <>
      <ReadingHead backLabel="เปลี่ยนรูปแบบ" onBack={() => go("spread")} />
      <div className="panel">
        <p className="muted">เซลติกครอสเริ่มจากไพ่ตัวแทนของคุณ (บางตำราเรียกว่าไพ่เจ้าชะตา) ซึ่งหาจากราศีและอายุ</p>
        <div style={{ display: "grid", gap: 14 }}>
          <div><label htmlFor="cq">คำถามหรือเรื่องที่อยากรู้ (ไม่บังคับ)</label>
            <input className="input" id="cq" type="text" maxLength={140} placeholder="เช่น ภาพรวมชีวิตช่วงนี้ หรือเรื่องงานปีหน้า" value={session.question} onChange={e => patchSession({ question: e.target.value })} /></div>
          <BirthFields idPrefix="birth" birth={draft} dateRef={dateRef} genderRef={genderRef} onChange={b => { setErr(""); setDraft(b); }} />
        </div>
        <div aria-live="polite">{preview && <p className="muted" style={{ margin: "10px 0 0" }}>อายุ {preview.age} ปี · {preview.zodiac} แบบสากล (ธาตุ{preview.element})</p>}</div>
        <p className="err" role="alert">{err}</p>
        <div className="row" style={{ marginTop: 10 }}><Btn className="btn primary lg" onClick={submit}>ดูไพ่ตัวแทนของฉัน</Btn></div>
        <p className="muted small" style={{ marginTop: 12 }}>อายุมากกว่า 20 ปีใช้ราชา/ราชินี อายุ 20 ปีลงมาใช้เจ้าชาย/เจ้าหญิง · ข้อมูลนี้ไม่ถูกส่งออกจากเครื่องคุณ</p>
      </div>
    </>
  );
}

function PhSig() {
  const { session, setPhase } = useApp();
  const s = sigOf(session), c = s.card;
  return (
    <>
      <ReadingHead backLabel="แก้วันเกิด" onBack={() => setPhase("birth")} />
      <div className="panel center">
        <p className="muted" style={{ margin: 0 }}>{s.zodiac} · ธาตุ{s.element} · อายุ {s.age} ปี</p>
        <p className="small muted" style={{ margin: "4px 0 0" }}>ราศีตรวจสอบแบบสากล (เช่น ราศีเมษ 21 มี.ค. – 19 เม.ย.) อาจต่างจากราศีแบบไทย</p>
        <h2 style={{ margin: "4px 0 14px" }}>ไพ่ตัวแทนของคุณ</h2>
        <div style={{ width: 170, margin: "0 auto 14px" }}><CardFace card={c} anim /></div>
        <h3>{c.th}</h3>
        <p className="muted small">{c.en}</p>
        <p style={{ maxWidth: 560, margin: "10px auto" }}>{c.up}</p>
        <p className="note" style={{ maxWidth: 560, margin: "0 auto", textAlign: "left" }}>ไพ่ใบนี้คือตัวคุณในการอ่านครั้งนี้ ไพ่อีก 10 ใบจะเล่าเรื่องที่อยู่รอบตัวคุณ</p>
        <div className="row" style={{ justifyContent: "center", marginTop: 16 }}><Btn className="btn primary lg" onClick={() => setPhase("picking")}>ไปเลือกไพ่ 10 ใบ</Btn></div>
      </div>
    </>
  );
}

function PhPicking() {
  const { session, patchSession, setPhase, confirmPicks, setShuffling } = useApp();
  const [busy, setBusy] = useState(false);
  const n = POS[session.spread].length, k = session.picked.length, done = k === n;
  const toggle = i => patchSession(s => {
    const at = s.picked.indexOf(i);
    if (at >= 0) return { picked: s.picked.filter(x => x !== i) };
    return s.picked.length < n ? { picked: [...s.picked, i] } : {};
  });
  useEffect(() => { if (!session.shuffled) { patchSession({ shuffled: true }); setShuffling(true); } }, [session.shuffled, patchSession, setShuffling]);
  const phases = PHASES[session.spread];
  return (
    <>
      <ReadingHead backLabel={session.spread === "celtic" ? "ไพ่ตัวแทน" : "แก้คำถาม"} onBack={() => setPhase(phases[phases.indexOf("picking") - 1])} />
      <QuestionLine q={session.question} />
      <div className="panel" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="rhead">
          <p className="count" aria-live="polite" style={{ margin: 0 }}>{done ? `เลือกครบ ${n} ใบแล้ว` : `เลือกใบที่ ${k + 1}: ${POS[session.spread][k].t}`}</p>
          <span className="muted small">{k}/{n}</span>
        </div>
        <div className="tray" style={{ "--n": n }} aria-hidden="true">
          {POS[session.spread].map((p, i) => <div key={i} className={i < k ? "filled" : i === k ? "next" : ""}><b>{i < k ? "✓" : ""}</b>ตำแหน่งที่ {i + 1}</div>)}
        </div>
        <p className="muted small" style={{ margin: 0 }}>ไพ่ 78 ใบถูกสับและคว่ำไว้ ตั้งใจแล้วเลือกไพ่ทีละใบ เลือกซ้ำเพื่อยกเลิก</p>
        <div className="pick-grid" role="group" aria-label="ไพ่ 78 ใบที่คว่ำอยู่">
          {session.order.map(i => {
            const at = session.picked.indexOf(i);
            return (
              <button key={i} className={"pick" + (at >= 0 ? " on" : "")} type="button" aria-pressed={at >= 0 ? "true" : "false"}
                aria-label={at >= 0 ? `ไพ่ที่เลือกเป็นใบที่ ${at + 1} เลือกอีกครั้งเพื่อยกเลิก` : "เลือกไพ่ใบนี้"} disabled={done && at < 0} onClick={() => toggle(i)}>
                {at >= 0 ? <CardBack label={String(at + 1)} /> : <CardBack />}
              </button>
            );
          })}
        </div>
      </div>
      <div className="cta">
        <Btn className="btn primary lg" disabled={!done || busy} onClick={async () => { setBusy(true); await confirmPicks(); setBusy(false); }}>{done ? (busy ? "กำลังเปิดไพ่..." : "เปิดไพ่") : `เลือกอีก ${n - k} ใบ`}</Btn>
        <Btn className="btn ghost" disabled={k === 0} onClick={() => patchSession({ picked: [] })}>ล้างที่เลือก</Btn>
        <Btn className="btn link" onClick={() => patchSession({ ...newDeckOrder(), picked: [], shuffled: false })}>สับไพ่ใหม่</Btn>
      </div>
    </>
  );
}

function DetailPanel({ i, drawn, onReveal }) {
  const { session } = useApp();
  const d = drawn[i], p = POS[session.spread][i];
  if (!d.open) return (
    <div className="panel detail">
      <p className="pq" style={{ margin: 0 }}>ตำแหน่ง {i + 1} · {p.t}</p>
      <p className="muted">{p.d}</p>
      <Btn onClick={() => onReveal(i)}>เปิดไพ่ใบนี้</Btn>
    </div>
  );
  const c = d.card;
  return (
    <div className="panel detail">
      <div className="head"><CardFace card={c} rev={d.rev} />
        <div><p className="pq" style={{ margin: 0 }}>ตำแหน่ง {i + 1} · {p.t}</p><p className="muted small" style={{ margin: "0 0 6px" }}>{p.d}</p>
          <h3>{cardName(c)}</h3><span className={"badge " + (d.rev ? "rev" : "up")}>{d.rev ? "กลับหัว" : "หงาย"}</span></div>
      </div>
      <p className="ml">{d.rev ? c.rev : c.up}</p>
      {c.runeName && !d.rev && <p className="note">รูน {c.runeName}: {c.runeMean}</p>}
    </div>
  );
}

function PhRevealing() {
  const { session, patchSession, setPhase, setLive } = useApp();
  const drawn = drawnCards(session), n = drawn.length, opened = drawn.filter(d => d.open).length, all = opened === n;
  const celtic = session.spread === "celtic", sig = sigOf(session);
  const focusDetail = () => requestAnimationFrame(() => { const d = document.querySelector(".detail"); if (d && window.innerWidth <= 760) d.scrollIntoView({ behavior: "smooth", block: "nearest" }); });
  const reveal = i => {
    const c = drawn[i];
    setLive(`ตำแหน่ง ${i + 1} ${POS[session.spread][i].t}: ${c.card.th}${c.rev ? " กลับหัว" : " หงาย"}`);
    patchSession(s => ({ drawn: s.drawn.map((d, j) => (j === i ? { ...d, open: true } : d)), sel: i, justOpened: i }));
    focusDetail();
  };
  const select = i => (drawn[i].open ? (patchSession({ sel: i, justOpened: -1 }), focusDetail()) : reveal(i));
  const nxt = drawn.findIndex(d => !d.open);
  const slot = (d, i, style) => (
    <button key={i} className={"slot" + (session.sel === i ? " sel" : "")} type="button" style={style} onClick={() => select(i)}
      aria-label={`ตำแหน่ง ${i + 1} ${POS[session.spread][i].t} ${d.open ? "เปิดแล้ว " + cardName(d.card) : "ยังคว่ำอยู่ เลือกเพื่อเปิด"}`}>
      {!celtic && <span className="lb">{i + 1}. {POS[session.spread][i].t}</span>}
      {d.open ? <CardFace card={d.card} rev={d.rev} anim={session.justOpened === i} pos={celtic ? i + 1 : null} /> : <CardBack pos={celtic ? i + 1 : null} />}
    </button>
  );
  const board = celtic
    ? <div className="cross" role="group" aria-label="ผังเซลติกครอส">{drawn.map((d, i) => slot(d, i, { left: (CROSS_POS[i][0] / 651 * 100).toFixed(2) + "%", top: (CROSS_POS[i][1] / 753 * 100).toFixed(2) + "%", zIndex: i === 1 ? 2 : 1 }))}</div>
    : <div className="four" role="group" aria-label="ไพ่ 4 ใบ">{drawn.map((d, i) => slot(d, i))}</div>;
  return (
    <>
      <ReadingHead />
      <QuestionLine q={session.question} style={{ margin: 0 }} />
      <div>
        <div className="rhead"><span className="small">{all ? "เปิดครบทุกใบแล้ว" : "เลือกไพ่เพื่อเปิดทีละใบ"}</span><span className="muted small">เปิดแล้ว {opened}/{n}</span></div>
        <div className="progress" style={{ marginTop: 6 }}><i style={{ width: `${opened / n * 100}%` }} /></div>
      </div>
      <div className="reveal">
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {board}
          {celtic && sig && <p className="muted small center" style={{ margin: 0 }}>ไพ่ตัวแทนของคุณ: {sig.label}</p>}
          {celtic && (
            <ol className="plist2" aria-label="รายการ 10 ตำแหน่ง">
              {drawn.map((d, i) => (
                <li key={i}><button type="button" aria-current={session.sel === i ? "true" : "false"} onClick={() => select(i)}>
                  <span className="n">{i + 1}</span>
                  <span className="tx"><span>{POS.celtic[i].t}</span><span className="c">{d.open ? `${d.card.th}${d.rev ? " (กลับหัว)" : ""}` : "ยังไม่เปิด"}</span></span>
                </button></li>
              ))}
            </ol>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <DetailPanel i={session.sel} drawn={drawn} onReveal={reveal} />
          <div className="cta">
            {all ? <Btn className="btn primary lg" onClick={() => setPhase("summary")}>ดูสรุปผล →</Btn>
              : <Btn className="btn primary lg" onClick={() => reveal(nxt)}>เปิดใบถัดไป</Btn>}
            {!all && <Btn className="btn ghost" onClick={() => patchSession(s => ({ drawn: s.drawn.map(d => ({ ...d, open: true })), justOpened: -1 }))}>เปิดทั้งหมด</Btn>}
          </div>
        </div>
      </div>
    </>
  );
}

function PhSummary() {
  const { session, setPhase, user, go, saveReading, patchSession, startReading } = useApp();
  const drawn = drawnCards(session), sig = sigOf(session);
  const sum = summarize(drawn, session.spread, session.question);
  const save = async () => {
    if (!user) { go("account", { returnTo: "reading" }); return; }
    if (await saveReading(session)) patchSession({ saved: true });
  };
  return (
    <>
      <ReadingHead backLabel="กลับไปดูไพ่" onBack={() => setPhase("revealing")} />
      <Btn className="btn wide" onClick={() => setPhase("revealing")}>{session.spread === "celtic" ? "← ดูผังไพ่ที่เปิดแล้ว" : "← ดูไพ่ที่เปิดแล้ว"}</Btn>
      <SummaryBody sum={sum} question={session.question} sigLabel={sig && sig.label} />
      <HealCard m={healMsg(drawn)} />
      <div className="panel"><h3>พักใจสักนิดไหม</h3>
        <p className="muted">ถ้ามีเรื่องค้างอยู่ในใจหลังดูไพ่ เขียนระบายในสมุดส่วนตัว หรือส่งกำลังใจให้คนอื่นบนกำแพงได้</p>
        <div className="row">
          <Btn onClick={() => go("heart", { heartCtx: { label: SPREAD_INFO[session.spread].name + (session.question ? " · " + session.question : ""), drawn }, heartTab: "journal", heartResult: null })}>ระบายความรู้สึก</Btn>
          <Btn className="btn link" onClick={() => go("heart", { heartTab: "wall", heartResult: null })}>ไปที่กำแพงกำลังใจ</Btn>
        </div>
      </div>
      <div className="cta">
        {session.saved ? <Btn onClick={() => go("history", { histFilter: "all" })}>✓ บันทึกในประวัติแล้ว · ดูประวัติ</Btn> : <Btn className="btn primary lg" onClick={save}>บันทึกผลนี้</Btn>}
        <Btn onClick={() => go("spread")}>ดูดวงใหม่</Btn>
      </div>
      <div className="row">
        <Btn className="btn link" onClick={() => startReading(session.spread, { question: session.question, birth: session.birth, force: true, phase: session.spread === "celtic" ? "sig" : "picking" })}>
          {session.question ? "สุ่มไพ่ใหม่ คำถามเดิม" : "สุ่มไพ่ใหม่ ข้อมูลเดิม"}
        </Btn>
      </div>
    </>
  );
}

export default function Reading() {
  const { session, go } = useApp();
  const phase = session && session.phase;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const h = document.querySelector("#main .phase-h");
    if (h && !document.querySelector(".shuf")) h.focus({ preventScroll: true });
  }, [phase]);
  if (!session) return <div className="panel empty"><p>ยังไม่ได้เริ่มดูดวง</p><Btn className="btn primary" onClick={() => go("spread")}>เลือกรูปแบบการดูดวง</Btn></div>;
  const P = { question: PhQuestion, birth: PhBirth, sig: PhSig, picking: PhPicking, revealing: PhRevealing, summary: PhSummary }[phase];
  return <P />;
}
