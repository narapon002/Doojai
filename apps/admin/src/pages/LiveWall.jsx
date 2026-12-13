import { useCallback, useEffect, useState } from "react";
import { CRISIS_RE, fmtDate, toast } from "../store.js";
import { wall } from "../live.js";
import { Actions, Badge, Btn, Empty, Err, Field, PageTop, useUI } from "../ui.jsx";
import { ST, WebPreview } from "./Wall.jsx";

/** กำแพงกำลังใจจากฐานข้อมูลจริง (โหมด Supabase) */
export default function LiveWall() {
  const { open, confirm } = useUI();
  const [posts, setPosts] = useState(null), [err, setErr] = useState(""), [tab, setTab] = useState("pending"), [pv, setPv] = useState(null), [reply, setReply] = useState({});
  const load = useCallback(() => wall.list().then(setPosts).catch(e => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  if (!posts) return <><PageTop title="กำแพงกำลังใจ" /><div className="panel empty">{err || "กำลังโหลด..."}</div></>;

  const run = async fn => { try { await fn(); await load(); } catch (e) { toast(e.message); } };
  const setStatus = (p, status) => {
    const go = () => run(async () => { await wall.setStatus(p.id, status); toast(status === "published" ? "อนุมัติแล้ว" : "ซ่อนจากกำแพงแล้ว"); });
    if (status === "published" && CRISIS_RE.test(p.text)) confirm("ข้อความนี้อาจเป็นสัญญาณวิกฤต ยืนยันจะเผยแพร่บนกำแพง?", go, "เผยแพร่"); else go();
  };
  const byId = Object.fromEntries(posts.map(p => [p.id, p]));
  const list = posts.filter(p => p.status === tab);
  const count = s => posts.filter(p => p.status === s).length;
  const newPost = () => open("โพสต์ในนามแอดมิน", ({ close }) => {
    const [t, setT] = useState(""), [e, setE] = useState("");
    return (<>
      <Field label={'ข้อความ (ขึ้นกำแพงทันที พร้อมป้าย "จากทีมดูใจ")'} id="ap-t"><textarea className="input" id="ap-t" maxLength={280} value={t} onChange={x => setT(x.target.value)} /></Field>
      <Err>{e}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={() => { if (!t.trim()) { setE("พิมพ์ข้อความก่อน"); return; } close(); run(() => wall.post(t.trim())); setTab("published"); }}>โพสต์</Btn></Actions>
    </>);
  });
  return (
    <>
      <PageTop title="กำแพงกำลังใจ" sub="ข้อมูลจริงจากฐานข้อมูล บนเว็บไม่แสดงชื่อ แต่แอดมินเห็นได้"><Btn onClick={load}>โหลดใหม่</Btn><Btn className="btn primary" onClick={newPost}>+ โพสต์ในนามแอดมิน</Btn></PageTop>
      <div className="tabs" role="tablist">
        {["pending", "published", "removed"].map(k => <button key={k} type="button" role="tab" aria-selected={tab === k ? "true" : "false"} onClick={() => setTab(k)}>{ST[k][0]} ({count(k)})</button>)}
      </div>
      <div className="panel">
        {list.length ? list.map(p => {
          const parent = p.replyTo && byId[p.replyTo], crisis = CRISIS_RE.test(p.text);
          const replies = posts.filter(r => r.replyTo === p.id && r.status === "published");
          return (
            <div className="post" key={p.id}>
              <div className="row"><b>{p.fromAdmin ? <Badge cls="gold">จากทีมดูใจ</Badge> : p.author}</b><span className="muted small">{fmtDate(p.at)}</span><Badge cls={ST[p.status][1]}>{ST[p.status][0]}</Badge>{crisis && <Badge cls="red">⚠ อาจเป็นสัญญาณวิกฤต</Badge>}</div>
              {parent && <p className="muted small">ตอบกลับโพสต์: "{parent.text.slice(0, 60)}"</p>}
              <p style={{ whiteSpace: "pre-wrap" }}>{p.text}</p>
              {crisis && <p className="warnbox">ควรติดต่อกลับอย่างอ่อนโยน แนะนำสายด่วนสุขภาพจิต 1323 หรือ 1669 กรณีฉุกเฉิน และไม่ควรเผยแพร่ข้อความนี้บนกำแพง</p>}
              <p className="small muted" style={{ margin: "4px 0" }}>ให้กำลังใจ {p.hearts} คน</p>
              <div className="row" style={{ marginTop: 6 }}>
                {p.status !== "published" && <Btn className="btn sm primary" onClick={() => setStatus(p, "published")}>{p.status === "pending" ? "อนุมัติ" : "เปลี่ยนเป็นอนุมัติ"}</Btn>}
                {p.status !== "removed" && <Btn className="btn sm danger" onClick={() => setStatus(p, "removed")}>{p.status === "pending" ? "ไม่อนุมัติ" : "นำออกจากกำแพง"}</Btn>}
                {p.status === "published" && !p.replyTo && <>
                  <Btn className={"btn sm" + (p.adminHeart ? " primary" : "")} onClick={() => run(() => wall.setHeart(p.id, !p.adminHeart))}>{p.adminHeart ? "♥ ให้กำลังใจแล้ว" : "♡ ให้กำลังใจ"}</Btn>
                  <Btn className="btn sm" onClick={() => setReply({ ...reply, [p.id]: "" })}>ตอบกลับในนามแอดมิน</Btn>
                  <Btn className="btn sm link" onClick={() => setPv(pv === p.id ? null : p.id)}>{pv === p.id ? "ซ่อนตัวอย่างบนเว็บ" : "ดูตัวอย่างบนเว็บ"}</Btn>
                </>}
              </div>
              {reply[p.id] !== undefined && (
                <div style={{ marginTop: 8 }}>
                  <textarea className="input" rows={2} maxLength={280} autoFocus aria-label="ตอบกลับในนามแอดมิน" placeholder="ข้อความจากทีมดูใจ..." value={reply[p.id]} onChange={e => setReply({ ...reply, [p.id]: e.target.value })} />
                  <div className="row" style={{ marginTop: 6 }}>
                    <Btn className="btn sm primary" onClick={() => { const t = reply[p.id].trim(); if (!t) return; run(() => wall.post(t, p.id)); const r = { ...reply }; delete r[p.id]; setReply(r); setPv(p.id); }}>ส่งในนามแอดมิน</Btn>
                    <Btn className="btn sm link" onClick={() => { const r = { ...reply }; delete r[p.id]; setReply(r); }}>ยกเลิก</Btn>
                  </div>
                </div>
              )}
              {pv === p.id && <WebPreview text={p.text} at={p.at} fromAdmin={p.fromAdmin} published hearts={p.hearts} adminHeart={p.adminHeart} replies={replies} onClose={() => setPv(null)} />}
            </div>
          );
        }) : <Empty>ไม่มีข้อความในหมวดนี้</Empty>}
      </div>
    </>
  );
}
