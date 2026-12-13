import { useCallback, useEffect, useRef, useState } from "react";
import { CRISIS_RE, fmtDate, healMsg } from "@core";
import { useApp, api } from "../AppContext.jsx";
import { Btn, ConfirmButton, CrisisCard, HealCard, Hotline } from "../components/Common.jsx";

export default function Heart() {
  const { nav, setNav } = useApp();
  const tab = nav.heartTab;
  return (
    <>
      <div><h2>พื้นที่พักใจ</h2><p className="muted">ที่นี่ไม่มีใครตัดสินคุณ เล่าออกมาได้เต็มที่ แล้วรับพลังใจกลับไป</p></div>
      <div className="chipsel" role="group" aria-label="เลือกส่วน">
        {[["journal", "สมุดระบายใจ"], ["wall", "กำแพงกำลังใจ"]].map(([k, t]) => (
          <button key={k} type="button" aria-pressed={tab === k ? "true" : "false"} onClick={() => setNav({ heartTab: k, heartResult: null })}>{t}</button>
        ))}
      </div>
      {tab === "journal" ? <Journal /> : <Wall />}
      <Hotline />
      <p className="small muted">พื้นที่นี้ใช้ระบายและให้กำลังใจกัน ไม่ใช่การบำบัด</p>
    </>
  );
}

function Journal() {
  const { user, nav, setNav, go, toast } = useApp();
  const [entries, setEntries] = useState([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const ta = useRef(null), result = useRef(null);
  const reload = useCallback(() => api.journal.list(user).then(setEntries).catch(e => toast(e.message)), [user, toast]);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { if (!nav.heartResult && ta.current) ta.current.focus(); if (nav.heartResult && result.current) result.current.focus(); }, [nav.heartResult]);
  const cloudNote = user && api.mode === "supabase" ? "🔒 เก็บในบัญชีของคุณแบบส่วนตัว ทีมดูใจเปิดอ่านไม่ได้" : "🔒 เก็บเฉพาะในเครื่องนี้ ไม่มีใครอ่านได้นอกจากคุณ";

  const finish = async keep => {
    const t = text.trim();
    if (!t) { setErr("ลองเขียนอะไรสักนิดก่อนนะ"); ta.current.focus(); return; }
    if (keep) {
      try { await api.journal.add(user, { id: String(Date.now()), at: new Date().toISOString(), text: t, ctx: nav.heartCtx ? nav.heartCtx.label : "" }); }
      catch (e) { setErr(e.message); return; }
      reload();
    }
    setText("");
    setNav({ heartResult: { kept: keep, crisis: CRISIS_RE.test(t), heal: healMsg(nav.heartCtx && nav.heartCtx.drawn) } });
  };
  const list = entries.length > 0 && (
    <div className="panel"><h3>สมุดของฉัน</h3>
      <ul className="hlist" style={{ marginTop: 8 }}>
        {entries.slice(0, 30).map(e => (
          <li key={e.id} className="jitem">
            <div><span className="small muted">{fmtDate(e.at)}{e.ctx ? " · " + e.ctx : ""}</span><p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>{e.text}</p></div>
            <ConfirmButton label="ลบ" confirmLabel="กดอีกครั้งเพื่อลบ" className="btn link" onConfirm={async () => { await api.journal.remove(user, e.id); reload(); }} />
          </li>
        ))}
      </ul>
    </div>
  );
  const r = nav.heartResult;
  if (r) return (
    <>
      {r.crisis && <CrisisCard />}
      <HealCard m={r.heal} focusRef={result} />
      <p className="muted">{r.kept ? (user && api.mode === "supabase" ? "เก็บไว้ในสมุดของคุณแล้ว" : "เก็บไว้ในสมุดของคุณแล้ว อ่านย้อนได้เฉพาะในเครื่องนี้") : "ปล่อยวางแล้ว ข้อความนั้นไม่ได้ถูกบันทึกไว้ที่ไหนเลย"}</p>
      <div className="row">
        <Btn onClick={() => setNav({ heartResult: null })}>เขียนอีกครั้ง</Btn>
        <Btn className="btn ghost" onClick={() => setNav({ heartTab: "wall", heartResult: null })}>ส่งกำลังใจบนกำแพง</Btn>
        <Btn className="btn link" onClick={() => go("spread")}>ดูดวงใหม่</Btn>
      </div>
      {list}
    </>
  );
  return (
    <>
      <div className="panel" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label htmlFor="j-text">สมุดระบายใจ</label>
        {nav.heartCtx && <span className="chip" style={{ alignSelf: "flex-start" }}>หลังดูดวง: {nav.heartCtx.label}</span>}
        <textarea ref={ta} className="input area" id="j-text" maxLength={1000} rows={6} placeholder="วันนี้มีอะไรค้างอยู่ในใจไหม เล่าออกมาได้เลย..."
          value={text} onChange={e => { setText(e.target.value); setErr(""); }} />
        <div className="rhead"><span className="small muted">{cloudNote}</span><span className="small muted">{text.length}/1000</span></div>
        <p className="err" role="alert">{err}</p>
        <div className="row"><Btn className="btn primary" onClick={() => finish(true)}>เก็บไว้ในสมุด</Btn><Btn onClick={() => finish(false)}>ปล่อยวาง ไม่บันทึก</Btn></div>
      </div>
      {list}
    </>
  );
}

function SamplePost() {
  const [on, setOn] = useState(false);
  return (
    <div className="sample">
      <p className="sample-label">ตัวอย่างการแสดงผล · ข้อความสมมติ</p>
      <ul className="hlist"><li className="panel post">
        <p style={{ whiteSpace: "pre-wrap", margin: "0 0 6px" }}>ช่วงนี้งานหนักมาก แต่ยังสู้อยู่ ขอกำลังใจหน่อย</p>
        <div className="row"><span className="small muted">เมื่อวาน</span>
          <button type="button" className={"btn sm" + (on ? " on" : "")} aria-pressed={on ? "true" : "false"} onClick={() => setOn(!on)}>{on ? "♥" : "♡"} ให้กำลังใจ {5 + (on ? 1 : 0)}</button>
          <span className="btn link" aria-disabled="true">ตอบกลับ</span></div>
        <ul className="replies">
          <li><span>♡ </span>เป็นกำลังใจให้นะ ค่อย ๆ ไป</li>
          <li><span className="fromadmin">✦ จากทีมดูใจ</span>ทีมดูใจเป็นกำลังใจให้นะ เหนื่อยก็พักได้ คุณทำดีที่สุดแล้ว</li>
        </ul>
      </li></ul>
      <p className="small muted" style={{ margin: "6px 2px 0" }}>จำนวนให้กำลังใจรวมของแอดมินด้วย แต่ไม่บอกว่าใครกด ส่วนข้อความตอบกลับของแอดมินจะมีป้าย "จากทีมดูใจ" เสมอ</p>
    </div>
  );
}

function Composer({ replyTo, onSent }) {
  const { user } = useApp();
  const [text, setText] = useState(""), [err, setErr] = useState(""), [sent, setSent] = useState(null), [busy, setBusy] = useState(false);
  const ref = useRef(null);
  useEffect(() => { if (replyTo && ref.current) ref.current.focus(); }, [replyTo]);
  if (sent) return <div><p className="muted" role="status">{replyTo ? "ส่งข้อความแล้ว ทีมดูใจจะตรวจก่อนขึ้นกำแพง" : "โพสต์แล้ว คุณเห็นโพสต์นี้ทันที คนอื่นจะเห็นหลังทีมดูใจตรวจ"}</p>{CRISIS_RE.test(sent) && <CrisisCard />}</div>;
  const send = async () => {
    const t = text.trim();
    if (!t) { setErr("ลองเขียนอะไรสักนิดก่อนนะ"); ref.current.focus(); return; }
    setBusy(true);
    try { await api.wall.submit(user, t, replyTo); setSent(t); onSent && onSent(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <textarea ref={ref} className="input area" maxLength={280} rows={replyTo ? 2 : 3} aria-label={replyTo ? "ข้อความให้กำลังใจ" : "ข้อความบนกำแพง"}
        placeholder={replyTo ? "ส่งคำพูดดี ๆ ให้เขา..." : "อยากระบายหรืออยากให้กำลังใจใคร เขียนได้เลย ไม่ต้องใส่ชื่อ"} value={text} onChange={e => { setText(e.target.value); setErr(""); }} />
      <p className="err" role="alert">{err}</p>
      <div className="row"><Btn className="btn primary sm" onClick={send} disabled={busy}>{replyTo ? "ส่งข้อความ" : "โพสต์"}</Btn></div>
    </div>
  );
}

function PostCard({ p, replies, data, onHeart, onReload }) {
  const { user } = useApp();
  const [reply, setReply] = useState(false);
  const n = data.hearts[p.id] || 0, mine = !!data.myHearts[p.id];
  return (
    <li className="panel post">
      {p.fromAdmin && <span className="fromadmin">✦ จากทีมดูใจ</span>}
      {p.pending && <span className="chip" style={{ marginBottom: 6, display: "inline-block" }}>รอทีมดูใจตรวจ · เห็นเฉพาะคุณ</span>}
      <p style={{ whiteSpace: "pre-wrap", margin: "0 0 6px" }}>{p.text}</p>
      <div className="row">
        <span className="small muted">{fmtDate(p.at)}</span>
        {user && !p.pending ? <button type="button" className={"btn sm" + (mine ? " on" : "")} aria-pressed={mine ? "true" : "false"} onClick={() => onHeart(p.id, !mine)}>{mine ? "♥" : "♡"} ให้กำลังใจ {n || ""}</button>
          : <span className="small muted">♥ {n}</span>}
        {user && !p.pending && <Btn className="btn link" onClick={() => setReply(true)}>ตอบกลับ</Btn>}
      </div>
      {replies.length > 0 && <ul className="replies">{replies.map(r => <li key={r.id}>{r.fromAdmin ? <span className="fromadmin">✦ จากทีมดูใจ</span> : <span>♡ </span>}{r.text}{r.pending ? <span className="small muted"> (รอตรวจ)</span> : null}</li>)}</ul>}
      {reply && <div style={{ marginTop: 8 }}><Composer replyTo={p.id} onSent={onReload} /></div>}
    </li>
  );
}

function Wall() {
  const { user, go, setNav } = useApp();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api.wall.load(user).then(setData).catch(e => setErr(e.message)), [user]);
  useEffect(() => { if (api.wall.available) load(); }, [load]);

  if (!api.wall.available) return (
    <>
      <SamplePost />
      <div className="panel empty">
        <p>กำแพงกำลังใจเปิดใช้เมื่อเว็บเชื่อมฐานข้อมูลแล้ว (โหมด Supabase) ตอนนี้ใช้สมุดระบายใจได้ตามปกติ</p>
        <Btn onClick={() => setNav({ heartTab: "journal" })}>ไปที่สมุดระบายใจ</Btn>
      </div>
    </>
  );
  if (!data) return <div className="panel empty"><p className="muted">{err || "กำลังโหลดกำแพง..."}</p></div>;

  const onHeart = async (id, on) => {
    setData(d => ({ ...d, myHearts: { ...d.myHearts, [id]: on }, hearts: { ...d.hearts, [id]: (d.hearts[id] || 0) + (on ? 1 : -1) } }));
    try { await api.wall.setHeart(user, id, on); } catch (e) { setErr(e.message); load(); }
  };
  const ids = new Set(data.posts.map(p => p.id));
  const all = [...data.mine.filter(m => !ids.has(m.id)), ...data.posts].sort((a, b) => (a.at < b.at ? 1 : -1));
  const tops = all.filter(p => !p.replyTo);
  const byParent = {};
  all.filter(p => p.replyTo).forEach(p => (byParent[p.replyTo] = byParent[p.replyTo] || []).unshift(p));
  return (
    <>
      {user ? (
        <div className="panel"><h3>เขียนบนกำแพง (ไม่แสดงชื่อ)</h3>
          <p className="small muted" style={{ margin: "-4px 0 8px" }}>ทุกข้อความบนกำแพงผ่านการดูแลจากทีมดูใจ เพื่อให้ที่นี่ปลอดภัยสำหรับทุกคน</p>
          <Composer onSent={load} />
        </div>
      ) : (
        <div className="panel"><p className="muted">เข้าสู่ระบบเพื่อเขียนและส่งกำลังใจ ไม่มีการแสดงชื่อบนกำแพง</p>
          <Btn className="btn sm" onClick={() => go("account", { returnTo: "heart" })}>เข้าสู่ระบบ</Btn></div>
      )}
      <SamplePost />
      {err && <p className="small muted" role="status">{err}</p>}
      {tops.length ? <ul className="hlist">{tops.map(p => <PostCard key={p.id} p={p} replies={byParent[p.id] || []} data={data} onHeart={onHeart} onReload={load} />)}</ul>
        : <div className="panel empty"><p>ยังไม่มีข้อความบนกำแพง มาเป็นคนแรกที่ส่งกำลังใจกันนะ</p></div>}
    </>
  );
}
