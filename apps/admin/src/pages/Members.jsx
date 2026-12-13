import { useState } from "react";
import { DAY, DB, SPREAD_TH, ageOf, baht, card, fmtDT, fmtDate, isLive, product, save, toLocalInput, toast, today, uid, useDB } from "../store.js";
import { Actions, Badge, Btn, Empty, Err, Field, PageTop, Table, useForm, useUI } from "../ui.jsx";
import { PostBlock } from "./Wall.jsx";

const statusBadge = m => <Badge cls={m.status === "active" ? "ok" : "red"}>{m.status === "active" ? "ใช้งาน" : "ระงับ"}</Badge>;

function MemberForm({ close, m }) {
  const [d, , bind] = useForm(m ? { ...m } : { first: "", last: "", nick: "", email: "", phone: "", birth: "", gender: "", status: "active" });
  const [err, setErr] = useState("");
  const doSave = () => {
    const email = d.email.trim().toLowerCase(), ph = (d.phone || "").replace(/[^0-9]/g, "");
    if (!d.first.trim() || !/^\S+@\S+\.\S+$/.test(email)) { setErr("ต้องมีชื่อ และอีเมลที่ถูกรูปแบบ"); return; }
    if (DB.members.some(x => x.email.toLowerCase() === email && (!m || x.id !== m.id))) { setErr("อีเมลนี้มีสมาชิกใช้แล้ว"); return; }
    if (ph.length < 9 || ph.length > 10) { setErr("เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก"); return; }
    if (d.birth && (d.birth > today() || d.birth < "1900-01-01")) { setErr("วันเกิดไม่ถูกต้อง"); return; }
    const data = { first: d.first.trim(), last: d.last.trim(), nick: d.nick.trim(), email, phone: ph, birth: d.birth, gender: d.gender, status: d.status };
    if (m) Object.assign(m, data);
    else DB.members.unshift({ id: uid("u"), ...data, joined: today(), payments: [], packages: [], readings: [], journalCount: 0 });
    if (save(`${m ? "แก้ไข" : "เพิ่ม"}ข้อมูลสมาชิก ${email}`)) { close(); toast("บันทึกแล้ว"); }
  };
  return (
    <>
      <div className="grid2">
        <Field label="ชื่อ" id="m-first"><input className="input" id="m-first" {...bind("first")} /></Field>
        <Field label="นามสกุล" id="m-last"><input className="input" id="m-last" {...bind("last")} /></Field>
        <Field label="ชื่อเล่น" id="m-nick"><input className="input" id="m-nick" {...bind("nick")} /></Field>
        <Field label="อีเมล" id="m-email"><input className="input" id="m-email" {...bind("email", "email")} /></Field>
        <Field label="เบอร์โทร" id="m-phone"><input className="input" id="m-phone" {...bind("phone", "tel")} /></Field>
        <Field label="วันเดือนปีเกิด" id="m-birth"><input className="input" id="m-birth" {...bind("birth", "date")} /></Field>
        <Field label="เพศ" id="m-g"><select className="input" id="m-g" {...bind("gender")}>{["", "หญิง", "ชาย", "ไม่ระบุ"].map(g => <option key={g} value={g}>{g || "เลือก"}</option>)}</select></Field>
        <Field label="สถานะบัญชี" id="m-s"><select className="input" id="m-s" {...bind("status")}><option value="active">ใช้งาน</option><option value="suspended">ระงับการใช้งาน</option></select></Field>
      </div>
      <Err>{err}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={doSave}>บันทึก</Btn></Actions>
    </>
  );
}

export function Members() {
  useDB();
  const { state, setState, go, open } = useUI();
  if (state.id) return <MemberDetail m={DB.members.find(m => m.id === state.id)} />;
  const q = (state.q || "").toLowerCase();
  const list = DB.members.filter(m => !q || [m.first, m.last, m.nick, m.email, m.phone].join(" ").toLowerCase().includes(q));
  const activePk = m => m.packages.filter(k => isLive(k) && (k.quota.four - k.used.four + k.quota.celtic - k.used.celtic) > 0);
  return (
    <>
      <PageTop title="สมาชิก" sub={`${DB.members.length} คน`}><Btn className="btn primary" onClick={() => open("เพิ่มสมาชิก", p => <MemberForm {...p} />)}>+ เพิ่มสมาชิก</Btn></PageTop>
      <div className="panel">
        <div style={{ marginBottom: 12 }}><input className="input" type="search" placeholder="ค้นหาชื่อ ชื่อเล่น อีเมล หรือเบอร์โทร" aria-label="ค้นหาสมาชิก" value={state.q || ""} onChange={e => setState({ q: e.target.value })} /></div>
        {list.length ? (
          <Table head={["ชื่อ", "ชื่อเล่น", "อีเมล", "เบอร์โทร", "อายุ", "แพ็กเกจที่ใช้ได้", "สถานะ"]}>
            {list.map(m => (
              <tr key={m.id} className="click" tabIndex={0} onClick={() => go("members", { id: m.id })} onKeyDown={e => { if (e.key === "Enter") go("members", { id: m.id }); }}>
                <td>{m.first} {m.last}</td><td>{m.nick}</td><td>{m.email}</td><td>{m.phone}</td><td>{ageOf(m.birth)}</td>
                <td>{activePk(m).map(k => <Badge key={k.id} cls="gold" style={{ margin: "0 4px 4px 0" }}>{(product(k.productId) || {}).name || k.productId}</Badge>)}</td>
                <td>{statusBadge(m)}</td>
              </tr>
            ))}
          </Table>
        ) : <Empty>ไม่พบสมาชิก</Empty>}
      </div>
    </>
  );
}

function MemberDetail({ m }) {
  const { state, setState, go, open } = useUI();
  if (!m) return <><PageTop title="ไม่พบสมาชิก" /><Btn onClick={() => go("members")}>← กลับ</Btn></>;
  const tab = state.tab || "info";
  const tabs = [["info", "ข้อมูล"], ["pk", "แพ็กเกจ"], ["pay", "การจ่ายเงิน"], ["read", "ประวัติดูดวง"], ["heart", "พักใจและกำแพง"]];
  const Body = { info: MInfo, pk: MPackages, pay: MPayments, read: MReadings, heart: MHeart }[tab];
  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}><Btn className="btn link" onClick={() => go("members")}>← รายชื่อสมาชิก</Btn></div>
      <PageTop title={`${m.first} ${m.last} (${m.nick || "-"})`} sub={`${m.email} · สมัครเมื่อ ${fmtDate(m.joined)}`}>
        {statusBadge(m)}<Btn onClick={() => open("แก้ไขข้อมูลสมาชิก", p => <MemberForm {...p} m={m} />)}>แก้ไขข้อมูล</Btn>
      </PageTop>
      <div className="tabs" role="tablist">
        {tabs.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k ? "true" : "false"} onClick={() => setState({ tab: k })}>{t}</button>)}
      </div>
      <Body m={m} />
    </>
  );
}

function DeleteMember({ close, m }) {
  const { go } = useUI();
  const posts = DB.posts.filter(p => p.author === m.id).length;
  const replies = DB.posts.reduce((n, p) => n + p.replies.filter(r => r.by === m.id).length, 0);
  const hearts = DB.posts.reduce((n, p) => n + p.hearts.filter(x => x.by === m.id).length, 0);
  const del = () => {
    const anon = { id: "deleted-" + m.id.slice(-4), first: "บัญชีที่ลบแล้ว", last: "", nick: m.id.slice(-4), email: "-" };
    m.payments.forEach(p => DB.archivedSales.push({ ...p, m: anon, pk: m.packages.find(k => k.id === p.packageId) || null }));
    DB.posts = DB.posts.filter(p => p.author !== m.id);
    DB.posts.forEach(p => { p.replies = p.replies.filter(r => r.by !== m.id); p.hearts = p.hearts.filter(x => x.by !== m.id); });
    DB.members = DB.members.filter(x => x !== m);
    close();
    if (save(`ลบบัญชีสมาชิก ${anon.id} ตามคำขอ (เก็บรายการขาย ${m.payments.length} รายการแบบไม่ระบุตัวตน)`)) { go("members"); toast("ลบบัญชีแล้ว"); }
  };
  return (
    <>
      <p>ลบบัญชี {m.email} ทำย้อนกลับไม่ได้</p>
      <p className="f">จะถูกลบ</p>
      <ul><li>ข้อมูลส่วนตัว ชื่อ อีเมล เบอร์โทร วันเกิด</li><li>ประวัติการดูดวง {m.readings.length} รายการ และสมุดระบายใจ</li>
        <li>โพสต์บนกำแพง {posts} โพสต์ (รวมข้อความตอบกลับใต้โพสต์), ข้อความตอบกลับ {replies} ข้อความ, การให้กำลังใจ {hearts} ครั้ง</li><li>แพ็กเกจและสิทธิ์ที่เหลือ</li></ul>
      <p className="f">จะเก็บไว้</p>
      <ul><li>รายการซื้อและการชำระเงิน {m.payments.length} รายการ เพื่อการบัญชีและภาษี โดยไม่ระบุตัวตน</li></ul>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn danger" onClick={del}>ลบบัญชี</Btn></Actions>
    </>
  );
}

function MInfo({ m }) {
  const { open } = useUI();
  const rows = [["ชื่อ", m.first], ["นามสกุล", m.last], ["ชื่อเล่น", m.nick], ["อีเมล", m.email], ["เบอร์โทร", m.phone], ["วันเดือนปีเกิด", fmtDate(m.birth)], ["อายุ", ageOf(m.birth)], ["เพศ", m.gender || "-"], ["รหัสสมาชิก", m.id]];
  return (
    <div className="panel">
      <table><tbody>{rows.map(([k, v]) => <tr key={k}><th style={{ width: 180 }}>{k}</th><td>{v || "-"}</td></tr>)}</tbody></table>
      <div className="row" style={{ marginTop: 14 }}><Btn className="btn danger" onClick={() => open("ลบบัญชีสมาชิก", p => <DeleteMember {...p} m={m} />)}>ลบบัญชีสมาชิก</Btn><span className="muted small">ใช้เมื่อสมาชิกขอลบข้อมูลตาม PDPA</span></div>
    </div>
  );
}

const leftOf = k => `ไพ่ 4 ใบ ${k.quota.four - k.used.four}/${k.quota.four} · เซลติก ${k.quota.celtic - k.used.celtic}/${k.quota.celtic}`;

function PkForm({ close, m, k }) {
  const start = k ? k.start : new Date().toISOString();
  const fillFrom = pid => { const p = DB.products.find(x => x.id === pid); return { exp: toLocalInput(new Date(Date.now() + p.validityDays * DAY).toISOString()), four: p.quota.four, celtic: p.quota.celtic }; };
  const [pid, setPid] = useState(k ? k.productId : DB.products[0].id);
  const [v, setV] = useState(k ? { exp: toLocalInput(k.expire), four: k.quota.four - k.used.four, celtic: k.quota.celtic - k.used.celtic } : fillFrom(DB.products[0].id));
  const [note, setNote] = useState(""), [err, setErr] = useState("");
  const doSave = () => {
    const f = Number(v.four), c = Number(v.celtic), e = v.exp ? new Date(v.exp) : null;
    if (v.four === "" || v.celtic === "" || !Number.isInteger(f) || !Number.isInteger(c) || f < 0 || c < 0) { setErr("จำนวนสิทธิ์ต้องเป็นจำนวนเต็มที่ไม่ติดลบ"); return; }
    if (f + c === 0) { setErr("ต้องมีสิทธิ์อย่างน้อย 1 ครั้ง ถ้าต้องการยกเลิกให้ใช้ปุ่มลบ"); return; }
    if (!e || isNaN(e)) { setErr("กรุณาใส่วันและเวลาหมดอายุ"); return; }
    if (e <= new Date()) { setErr("วันหมดอายุต้องอยู่ในอนาคต"); return; }
    if (e <= new Date(start)) { setErr("วันหมดอายุต้องหลังวันเริ่ม"); return; }
    if (note.trim().length < 3) { setErr("กรุณาใส่เหตุผลของการแก้ไขครั้งนี้"); return; }
    const before = k ? `ก่อนแก้: 4 ใบ ${k.quota.four - k.used.four}, เซลติก ${k.quota.celtic - k.used.celtic}, หมดอายุ ${fmtDT(k.expire)}` : "";
    if (k) { k.expire = e.toISOString(); k.quota = { four: k.used.four + f, celtic: k.used.celtic + c }; k.note = note.trim(); }
    else m.packages.unshift({ id: uid("pk"), productId: pid, start, expire: e.toISOString(), quota: { four: f, celtic: c }, used: { four: 0, celtic: 0 }, source: "admin", note: note.trim() });
    if (save(`${k ? "ปรับ" : "เพิ่ม"}แพ็กเกจ ${pid} ให้ ${m.email} (4 ใบ ${f}, เซลติก ${c}, หมดอายุ ${fmtDT(e)}) ${before} เหตุผล: ${note.trim()}`)) { close(); toast("บันทึกแล้ว"); }
  };
  return (
    <>
      <Field label="แพ็กเกจ" id="k-p"><select className="input" id="k-p" disabled={!!k} value={pid} onChange={e => { setPid(e.target.value); setV(fillFrom(e.target.value)); }}>{DB.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
      <div className="grid3">
        <Field label="หมดอายุ (วันและเวลา)" id="k-e"><input className="input" id="k-e" type="datetime-local" value={v.exp} onChange={e => setV({ ...v, exp: e.target.value })} /></Field>
        <Field label="สิทธิ์ไพ่ 4 ใบคงเหลือ" id="k-f"><input className="input" id="k-f" type="number" min="0" step="1" value={v.four} onChange={e => setV({ ...v, four: e.target.value })} /></Field>
        <Field label="สิทธิ์เซลติกคงเหลือ" id="k-c"><input className="input" id="k-c" type="number" min="0" step="1" value={v.celtic} onChange={e => setV({ ...v, celtic: e.target.value })} /></Field>
      </div>
      <p className="muted small">เริ่ม {fmtDT(start)} · อายุนับเป็นช่วง 24 ชั่วโมง</p>
      <Field label="เหตุผล (บันทึกไว้ตรวจสอบ)" id="k-n"><input className="input" id="k-n" value={note} placeholder={k && k.note ? `ครั้งก่อน: ${k.note}` : "เช่น ชดเชยระบบขัดข้อง"} onChange={e => setNote(e.target.value)} /></Field>
      <Err>{err}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={doSave}>บันทึก</Btn></Actions>
    </>
  );
}

function MPackages({ m }) {
  const { open, reason } = useUI();
  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}><h2 style={{ margin: 0 }}>แพ็กเกจของสมาชิก</h2><Btn className="btn primary" onClick={() => open("เพิ่มแพ็กเกจให้สมาชิก", p => <PkForm {...p} m={m} />)}>+ เพิ่มแพ็กเกจให้สมาชิก</Btn></div>
      {m.packages.length ? (
        <Table head={["แพ็กเกจ", "เริ่ม", "หมดอายุ", "สิทธิ์คงเหลือ", "ที่มา", ""]}>
          {m.packages.map(k => (
            <tr key={k.id}>
              <td>{(product(k.productId) || {}).name || k.productId}{k.revoked ? <Badge cls="warn" style={{ marginLeft: 6 }}>ยกเลิกจากการคืนเงิน</Badge> : !isLive(k) ? <Badge cls="off" style={{ marginLeft: 6 }}>หมดอายุ</Badge> : null}</td>
              <td style={{ whiteSpace: "nowrap" }}>{fmtDT(k.start)}</td><td style={{ whiteSpace: "nowrap" }}>{fmtDT(k.expire)}</td><td>{leftOf(k)}</td>
              <td>{k.source === "admin" ? <Badge cls="warn">แอดมินเพิ่ม</Badge> : "ซื้อเอง"}{k.note && <div className="muted small">{k.note}</div>}</td>
              <td><div className="row">
                <Btn className="btn sm" onClick={() => open("ปรับแพ็กเกจ", p => <PkForm {...p} m={m} k={k} />)}>ปรับ</Btn>
                <Btn className="btn sm danger" onClick={() => reason("ลบแพ็กเกจนี้ออกจากสมาชิก", `${(product(k.productId) || {}).name || k.productId} · สิทธิ์คงเหลือ ${leftOf(k)}`, "ลบแพ็กเกจ", r => { m.packages = m.packages.filter(x => x !== k); save(`ลบแพ็กเกจ ${k.productId} ของ ${m.email} เหตุผล: ${r}`); })}>ลบ</Btn>
              </div></td>
            </tr>
          ))}
        </Table>
      ) : <Empty>ยังไม่มีแพ็กเกจ</Empty>}
      <p className="note" style={{ marginTop: 12 }}>การเพิ่มหรือลดสิทธิ์จากหน้านี้ไม่สร้างรายการจ่ายเงิน ทุกการเปลี่ยนจะถูกเก็บในบันทึกการแก้ไข</p>
    </div>
  );
}

function MPayments({ m }) {
  const { reason } = useUI();
  const refund = p => {
    const k = m.packages.find(x => x.id === p.packageId);
    const used = k ? k.used.four + k.used.celtic : 0;
    reason("คืนเงิน", `คืน ${baht(p.amount)} ให้ ${m.email} · ${(product(p.productId) || {}).name || p.productId}${k ? ` · ใช้สิทธิ์ไปแล้ว ${used} ครั้ง แพ็กเกจนี้จะถูกยกเลิกทันที` : ""} (ต้นแบบนี้ไม่ได้โอนเงินจริง)`, "ยืนยันคืนเงิน", r => {
      p.status = "refunded"; p.refundReason = r; p.refundAt = new Date().toISOString();
      if (k) { k.revoked = true; k.revokedAt = p.refundAt; }
      if (p.promo) { const pr = DB.promos.find(x => x.code === p.promo); if (pr && pr.used > 0) pr.used--; }
      if (save(`คืนเงิน ${baht(p.amount)} ให้ ${m.email} (${p.productId}) และยกเลิกแพ็กเกจ เหตุผล: ${r}`)) toast("บันทึกคืนเงินและยกเลิกแพ็กเกจแล้ว");
    });
  };
  return (
    <div className="panel"><h2>ประวัติการจ่ายเงิน</h2>
      {m.payments.length ? (
        <Table className="nowrap" head={["วันเวลา", "สินค้า", "ยอด", "โค้ดส่วนลด", "ช่องทาง", "สถานะ", ""]}>
          {m.payments.map(p => (
            <tr key={p.id}>
              <td>{fmtDT(p.date)}</td><td>{(product(p.productId) || {}).name || p.productId}</td><td>{baht(p.amount)}</td><td>{p.promo || "-"}</td><td>{p.method || "-"}</td>
              <td><Badge cls={p.status === "paid" ? "ok" : "warn"}>{p.status === "paid" ? "ชำระแล้ว" : "คืนเงินแล้ว"}</Badge>{p.refundReason && <div className="muted small" style={{ whiteSpace: "normal" }}>{fmtDT(p.refundAt)} · {p.refundReason}</div>}</td>
              <td>{p.status === "paid" && <Btn className="btn sm" onClick={() => refund(p)}>คืนเงิน</Btn>}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty>ยังไม่มีการจ่ายเงิน</Empty>}
    </div>
  );
}

function MReadings({ m }) {
  const list = m.readings.filter(r => r.spread !== "one");
  return (
    <div className="panel"><h2>ประวัติการดูดวง</h2>
      <p className="muted small">ไพ่ 1 ใบฟรีไม่ถูกบันทึกตามเงื่อนไข รายการด้านล่างคือสิ่งที่บันทึกไว้</p>
      {list.length ? list.map(r => (
        <div className="post" key={r.id}>
          <div className="row"><b>{SPREAD_TH[r.spread]}</b><span className="muted small">{fmtDate(r.date)}</span></div>
          {r.question ? <p>คำถาม: {r.question}</p> : <p className="muted">ไม่ได้ระบุคำถาม</p>}
          <p className="small muted">{r.cards.map((id, i) => card(id).th.split(" (")[0] + (r.revs[i] ? " (กลับหัว)" : "")).join(" · ")}</p>
        </div>
      )) : <Empty>ยังไม่มีประวัติ</Empty>}
    </div>
  );
}

function MHeart({ m }) {
  const mine = DB.posts.filter(p => p.author === m.id);
  const replies = DB.posts.flatMap(p => p.replies.filter(r => r.by === m.id).map(r => ({ r, p })));
  const given = DB.posts.flatMap(p => p.hearts.filter(x => x.by === m.id).map(x => ({ x, p })));
  const received = mine.reduce((n, p) => n + p.hearts.length, 0);
  const stat = { pending: "รอตรวจ", published: "ขึ้นกำแพงแล้ว", removed: "ไม่อนุมัติ/นำออก" };
  const whoShort = id => (id === "admin" ? "แอดมิน" : (x => (x ? x.nick || x.first : "บัญชีที่ถูกลบ"))(DB.members.find(y => y.id === id)));
  return (
    <div>
      <div className="panel"><h2>สมุดระบายใจ</h2><p>สมาชิกเก็บบันทึกไว้ {m.journalCount} รายการ</p><p className="note">เนื้อหาในสมุดระบายใจเป็นข้อมูลส่วนตัว หน้าแอดมินแสดงเฉพาะจำนวน ไม่แสดงข้อความ</p></div>
      <div className="panel"><h2>โพสต์บนกำแพง ({mine.length}) · ได้รับกำลังใจรวม {received} ครั้ง</h2>{mine.length ? mine.map(p => <PostBlock key={p.id} p={p} />) : <Empty>ยังไม่มีโพสต์</Empty>}</div>
      <div className="panel"><h2>ข้อความตอบกลับที่เขียน ({replies.length})</h2>
        {replies.length ? <Table head={["วันที่", "ตอบโพสต์ของ", "ข้อความ", "สถานะ"]}>{replies.map(({ r, p }) => <tr key={r.id}><td>{fmtDate(r.date)}</td><td>{whoShort(p.author)}<div className="muted small">"{p.text.slice(0, 40)}"</div></td><td>{r.text}</td><td>{stat[r.status]}</td></tr>)}</Table> : <Empty>ยังไม่มี</Empty>}
      </div>
      <div className="panel"><h2>การให้กำลังใจ ({given.length})</h2>
        {given.length ? <Table head={["วันที่", "ให้กำลังใจโพสต์ของ", "โพสต์"]}>{given.map(({ x, p }, i) => <tr key={i}><td>{fmtDate(x.date)}</td><td>{whoShort(p.author)}</td><td className="muted">{p.text.slice(0, 60)}</td></tr>)}</Table> : <Empty>ยังไม่มี</Empty>}
      </div>
    </div>
  );
}
