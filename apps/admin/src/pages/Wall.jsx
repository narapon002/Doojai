import { useState } from "react";
import { CRISIS_RE, DB, fmtDate, pendingCount, save, toast, today, uid, useDB, who, whoShort } from "../store.js";
import { Actions, Badge, Btn, Empty, Err, Field, PageTop, Table, useUI } from "../ui.jsx";

export const ST = { pending: ["รอตรวจ", "warn"], published: ["ขึ้นกำแพงแล้ว", "ok"], removed: ["ไม่อนุมัติ/นำออก", "off"] };

function StatusActions({ obj, kind }) {
  const { confirm } = useUI();
  const set = (status, label) => {
    const run = () => { obj.status = status; save(label); toast(status === "published" ? "อนุมัติแล้ว" : "ซ่อนจากกำแพงแล้ว"); };
    if (status === "published" && CRISIS_RE.test(obj.text)) confirm("ข้อความนี้อาจเป็นสัญญาณวิกฤต ยืนยันจะเผยแพร่บนกำแพง?", run, "เผยแพร่"); else run();
  };
  if (obj.status === "pending") return <><Btn className="btn sm primary" onClick={() => set("published", `อนุมัติ${kind} ${obj.id}`)}>อนุมัติ</Btn><Btn className="btn sm danger" onClick={() => set("removed", `ไม่อนุมัติ${kind} ${obj.id}`)}>ไม่อนุมัติ</Btn></>;
  if (obj.status === "published") return <Btn className="btn sm danger" onClick={() => set("removed", `นำ${kind} ${obj.id} ออก`)}>นำออกจากกำแพง</Btn>;
  return <Btn className="btn sm" onClick={() => set("published", `เปลี่ยน${kind} ${obj.id} เป็นอนุมัติ`)}>เปลี่ยนเป็นอนุมัติ</Btn>;
}

/** ตัวอย่างการแสดงผลบนหน้าเว็บลูกค้า */
export function WebPreview({ text, at, fromAdmin, published, hearts, adminHeart, replies, onClose }) {
  return (
    <div className="wp">
      <div className="wp-head"><span>ตัวอย่างบนเว็บดูใจ</span><span className="muted small">{published ? "ทุกคนเห็นแบบนี้ (ไม่แสดงชื่อ)" : "ตอนนี้เห็นเฉพาะผู้โพสต์ คนอื่นจะเห็นหลังอนุมัติ"}</span><Btn className="btn link sm" onClick={onClose}>ปิด</Btn></div>
      <div className="wp-card">
        {fromAdmin && <span className="wp-admin">✦ จากทีมดูใจ</span>}
        <p style={{ whiteSpace: "pre-wrap", margin: "0 0 8px" }}>{text}</p>
        <div className="row"><span className="muted small">{fmtDate(at)}</span><span className={"wp-btn" + (adminHeart ? " on" : "")}>{adminHeart ? "♥" : "♡"} ให้กำลังใจ {hearts || ""}</span><span className="wp-link">ตอบกลับ</span></div>
        {replies.length > 0 && <ul className="wp-replies">{replies.map(r => <li key={r.id}>{r.fromAdmin ? <span className="wp-admin">✦ จากทีมดูใจ</span> : <span className="muted">♡ </span>}{r.text}</li>)}</ul>}
      </div>
      {adminHeart && <p className="muted small" style={{ margin: "6px 0 0" }}>ปุ่มเป็นสีทองเฉพาะในมุมมองของแอดมิน ผู้ใช้คนอื่นเห็นแค่จำนวนคนที่ให้กำลังใจ</p>}
    </div>
  );
}

export function PostBlock({ p }) {
  const { state, setState } = useUI();
  const [reply, setReply] = useState(null);
  const crisis = CRISIS_RE.test(p.text), adminHeart = p.hearts.some(x => x.by === "admin");
  const sendReply = () => {
    const t = (reply || "").trim(); if (!t) return;
    p.replies.push({ id: uid("rp"), by: "admin", text: t, date: today(), status: "published" });
    save(`แอดมินตอบกลับโพสต์ ${p.id}`); toast("ตอบกลับแล้ว"); setReply(null); setState({ pv: p.id });
  };
  return (
    <div className="post">
      <div className="row">
        <b>{p.author === "admin" ? <Badge cls="gold">โพสต์จากแอดมิน</Badge> : who(p.author)}</b><span className="muted small">{fmtDate(p.date)}</span>
        <Badge cls={ST[p.status][1]}>{ST[p.status][0]}</Badge>{crisis && <Badge cls="red">⚠ อาจเป็นสัญญาณวิกฤต</Badge>}
      </div>
      <p style={{ whiteSpace: "pre-wrap" }}>{p.text}</p>
      {crisis && <p className="warnbox">ควรติดต่อกลับอย่างอ่อนโยน แนะนำสายด่วนสุขภาพจิต 1323 หรือ 1669 กรณีฉุกเฉิน และไม่ควรเผยแพร่ข้อความนี้บนกำแพง</p>}
      {p.status === "pending" && <p className="muted small">ผู้โพสต์เห็นข้อความนี้บนกำแพงของตัวเองแล้ว คนอื่นจะเห็นหลังอนุมัติ</p>}
      <p className="small" style={{ margin: "4px 0" }}><span className="muted">ให้กำลังใจ {p.hearts.length} คน</span>{p.hearts.length ? ": " + p.hearts.map(x => whoShort(x.by)).join(", ") : ""}</p>
      {p.replies.length > 0 && (
        <div style={{ borderLeft: "2px solid var(--line)", paddingLeft: 12, margin: "8px 0" }}>
          {p.replies.map(r => (
            <div key={r.id} style={{ margin: "8px 0" }}>
              <div className="row">{r.by === "admin" ? <Badge cls="gold">ตอบกลับจากแอดมิน</Badge> : <b className="small">{who(r.by)}</b>}<span className="muted small">{fmtDate(r.date)}</span><Badge cls={ST[r.status][1]}>{ST[r.status][0]}</Badge></div>
              <p style={{ margin: "4px 0" }}>{r.text}</p>
              <div className="row"><StatusActions obj={r} kind="ข้อความตอบกลับ" /></div>
            </div>
          ))}
        </div>
      )}
      <div className="row" style={{ marginTop: 6 }}>
        <StatusActions obj={p} kind="โพสต์" />
        <Btn className={"btn sm" + (adminHeart ? " primary" : "")} onClick={() => {
          if (adminHeart) p.hearts = p.hearts.filter(x => x.by !== "admin"); else p.hearts.push({ by: "admin", date: today() });
          save(`แอดมิน${adminHeart ? "ยกเลิก" : ""}ให้กำลังใจโพสต์ ${p.id}`); setState({ pv: p.id });
        }}>{adminHeart ? "♥ ให้กำลังใจแล้ว" : "♡ ให้กำลังใจ"}</Btn>
        <Btn className="btn sm" onClick={() => setReply("")}>ตอบกลับในนามแอดมิน</Btn>
        <Btn className="btn sm link" onClick={() => setState({ pv: state.pv === p.id ? null : p.id })}>{state.pv === p.id ? "ซ่อนตัวอย่างบนเว็บ" : "ดูตัวอย่างบนเว็บ"}</Btn>
      </div>
      {reply !== null && (
        <div style={{ marginTop: 8 }}>
          <textarea className="input" rows={2} maxLength={280} placeholder="ข้อความจากทีมดูใจ..." aria-label="ตอบกลับในนามแอดมิน" autoFocus value={reply} onChange={e => setReply(e.target.value)} />
          <div className="row" style={{ marginTop: 6 }}><Btn className="btn sm primary" onClick={sendReply}>ส่งในนามแอดมิน</Btn><Btn className="btn sm link" onClick={() => setReply(null)}>ยกเลิก</Btn></div>
        </div>
      )}
      {state.pv === p.id && <WebPreview text={p.text} at={p.date} fromAdmin={p.author === "admin"} published={p.status === "published"} hearts={p.hearts.length} adminHeart={adminHeart}
        replies={p.replies.filter(r => r.status === "published").map(r => ({ id: r.id, text: r.text, fromAdmin: r.by === "admin" }))} onClose={() => setState({ pv: null })} />}
    </div>
  );
}

function AdminPostForm({ close }) {
  const { setState } = useUI();
  const [t, setT] = useState(""), [err, setErr] = useState("");
  return (
    <>
      <Field label={'ข้อความ (ขึ้นกำแพงทันที พร้อมป้าย "จากทีมดูใจ")'} id="ap-t"><textarea className="input" id="ap-t" maxLength={280} value={t} onChange={e => setT(e.target.value)} /></Field>
      <Err>{err}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={() => {
        if (!t.trim()) { setErr("พิมพ์ข้อความก่อน"); return; }
        DB.posts.unshift({ id: uid("w"), author: "admin", text: t.trim(), date: today(), status: "published", hearts: [], replies: [] });
        save("แอดมินโพสต์บนกำแพง"); close(); setState({ f: "published", pv: DB.posts[0].id });
      }}>โพสต์</Btn></Actions>
    </>
  );
}

export function WallPage() {
  useDB();
  const { state, setState, open } = useUI();
  const f = state.f || "pending";
  const hasPending = p => p.status === "pending" || p.replies.some(r => r.status === "pending");
  const byTab = {
    pending: DB.posts.filter(hasPending),
    published: DB.posts.filter(p => p.status === "published"),
    removed: DB.posts.filter(p => p.status === "removed" || p.replies.some(r => r.status === "removed"))
  };
  const acts = DB.posts.flatMap(p => [
    ...p.hearts.map(x => ({ date: x.date, by: x.by, act: "ให้กำลังใจ", to: p.author, text: p.text })),
    ...p.replies.map(r => ({ date: r.date, by: r.by, act: "ตอบกลับ", to: p.author, text: r.text, status: r.status }))
  ]).sort((a, b) => b.date.localeCompare(a.date));
  const list = (byTab[f] || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <PageTop title="กำแพงกำลังใจ" sub={'บนเว็บไม่แสดงชื่อผู้โพสต์ ผู้ตอบ หรือผู้ให้กำลังใจ แต่แอดมินเห็นได้ ข้อความจากแอดมินบนเว็บจะมีป้าย "จากทีมดูใจ"'}>
        <Btn className="btn primary" onClick={() => open("โพสต์ในนามแอดมิน", AdminPostForm)}>+ โพสต์ในนามแอดมิน</Btn>
      </PageTop>
      <div className="tabs" role="tablist">
        {[["pending", `รอตรวจ (${pendingCount()})`], ["published", `ขึ้นกำแพงแล้ว (${byTab.published.length})`], ["removed", `ไม่อนุมัติ/นำออก (${byTab.removed.length})`], ["activity", "ใครให้กำลังใจและตอบใคร"]].map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={f === k ? "true" : "false"} onClick={() => setState({ f: k })}>{t}</button>
        ))}
      </div>
      {f === "activity"
        ? <div className="panel">{acts.length ? (
          <Table head={["วันที่", "ผู้ทำ", "การกระทำ", "ถึงโพสต์ของ", "ข้อความ"]}>
            {acts.map((a, i) => <tr key={i}><td style={{ whiteSpace: "nowrap" }}>{fmtDate(a.date)}</td><td>{whoShort(a.by)}</td><td>{a.act}{a.status && a.status !== "published" && <div className="muted small">{ST[a.status][0]}</div>}</td><td>{whoShort(a.to)}</td><td className="muted">{a.text.slice(0, 70)}</td></tr>)}
          </Table>) : <Empty>ยังไม่มีความเคลื่อนไหว</Empty>}</div>
        : <div className="panel">{list.length ? list.map(p => <PostBlock key={p.id} p={p} />) : <Empty>ไม่มีโพสต์ในหมวดนี้</Empty>}</div>}
    </>
  );
}
