import { DB, allSales, baht, fmtDT, fmtDate, isLive, product, today, pendingCount, CRISIS_RE, useDB } from "../store.js";
import { Badge, Btn, Empty, Field, PageTop, Table, useUI } from "../ui.jsx";

export function saleState(s) {
  if (s.status === "refunded") return ["คืนเงินแล้ว", "warn"];
  if (s.deleted) return ["บัญชีถูกลบ", "off"];
  if (!s.pk) return ["ไม่พบแพ็กเกจ", "off"];
  if (!isLive(s.pk)) return ["หมดอายุ", "off"];
  const left = s.pk.quota.four - s.pk.used.four + s.pk.quota.celtic - s.pk.used.celtic;
  return left > 0 ? ["ใช้งานอยู่", "ok"] : ["ใช้สิทธิ์ครบแล้ว", "off"];
}

export function SalesTable({ rows, compact }) {
  const { go } = useUI();
  if (!rows.length) return <Empty>ไม่มีรายการ</Empty>;
  const head = compact ? ["วันที่ซื้อ", "สมาชิก", "สินค้า", "ยอดชำระ", "สถานะ"] : ["วันที่ซื้อ", "สมาชิก", "สินค้า", "ราคา", "โปรโมชั่น", "ส่วนลด", "ยอดชำระ", "ช่องทาง", "เริ่มใช้", "สิ้นสุด", "สถานะ"];
  return (
    <Table head={head} className={compact ? undefined : "nowrap"}>
      {rows.map(s => {
        const [st, cls] = saleState(s), p = product(s.productId);
        const open = () => go("members", { id: s.m.id, tab: "pay" });
        const rowProps = s.deleted ? {} : { className: "click", tabIndex: 0, onClick: open, onKeyDown: e => { if (e.key === "Enter") open(); } };
        return (
          <tr key={s.id} {...rowProps}>
            {compact ? (<>
              <td>{fmtDate(s.date)}</td><td>{s.m.first} ({s.m.nick})</td><td>{p ? p.name : s.productId}</td><td>{baht(s.amount)}</td><td><Badge cls={cls}>{st}</Badge></td>
            </>) : (<>
              <td style={{ whiteSpace: "nowrap" }}>{fmtDT(s.date)}</td>
              <td>{s.deleted ? <span className="muted">บัญชีที่ลบแล้ว (#{s.m.nick})</span> : `${s.m.first} (${s.m.nick})`}</td>
              <td>{p ? p.name : s.productId}</td><td>{baht(s.listPrice ?? s.amount)}</td>
              <td>{s.promo ? <Badge cls="gold">{s.promo}</Badge> : <span className="muted">-</span>}</td>
              <td>{s.discount ? "−" + baht(s.discount) : "-"}</td><td><b>{baht(s.amount)}</b></td><td>{s.method || "-"}</td>
              <td style={{ whiteSpace: "nowrap" }}>{fmtDT(s.pk && s.pk.start)}</td><td style={{ whiteSpace: "nowrap" }}>{fmtDT(s.pk && s.pk.expire)}</td>
              <td><Badge cls={cls}>{st}</Badge></td>
            </>)}
          </tr>
        );
      })}
    </Table>
  );
}

export function Dash() {
  useDB();
  const { go } = useUI();
  const pays = allSales();
  const month = today().slice(0, 7);
  const revMonth = pays.filter(p => p.status === "paid" && p.date.startsWith(month)).reduce((s, p) => s + p.amount, 0);
  const subs = DB.members.filter(m => m.packages.some(k => (product(k.productId) || {}).type === "sub" && isLive(k))).length;
  const readings = DB.members.reduce((n, m) => n + m.readings.length, 0);
  const crisis = DB.posts.filter(p => p.status === "pending" && CRISIS_RE.test(p.text));
  return (
    <>
      <PageTop title="แดชบอร์ด" sub="ภาพรวมของเว็บดูใจ (ข้อมูลสมมติ)" />
      {crisis.length > 0 && <div className="warnbox" style={{ marginBottom: 14 }}>มีโพสต์รอตรวจ {crisis.length} ข้อความที่อาจเป็นสัญญาณวิกฤต ควรตรวจก่อน <Btn className="btn link" onClick={() => go("wall")}>ไปที่กำแพงกำลังใจ</Btn></div>}
      <div className="tiles">
        {[["สมาชิกทั้งหมด", DB.members.length], ["สมาชิกรายเดือนที่ใช้งานอยู่", subs], ["รายได้เดือนนี้", baht(revMonth)], ["การดูดวงที่บันทึกไว้", readings], ["รอตรวจบนกำแพง", pendingCount()]]
          .map(([l, v]) => <div className="tile" key={l}><div className="v">{v}</div><div className="l">{l}</div></div>)}
      </div>
      <div className="panel">
        <div className="row" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>การซื้อล่าสุด</h2><Btn className="btn link" onClick={() => go("sales")}>ดูรวมยอดขาย →</Btn></div>
        <SalesTable rows={pays.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)} compact />
      </div>
    </>
  );
}

export function Sales() {
  useDB();
  const { state, setState } = useUI();
  const all = allSales().sort((a, b) => b.date.localeCompare(a.date));
  const f = state.f || { from: "", to: "", prod: "all", promo: "all", st: "all" };
  const setF = (k, v) => setState({ f: { ...f, [k]: v } });
  const rows = all.filter(s => (!f.from || s.date >= f.from) && (!f.to || s.date.slice(0, 10) <= f.to) && (f.prod === "all" || s.productId === f.prod)
    && (f.promo === "all" || (f.promo === "none" ? !s.promo : s.promo === f.promo)) && (f.st === "all" || saleState(s)[0] === f.st));
  const paid = rows.filter(s => s.status === "paid");
  const sum = paid.reduce((n, s) => n + s.amount, 0), disc = paid.reduce((n, s) => n + (s.discount || 0), 0), refund = rows.filter(s => s.status === "refunded").reduce((n, s) => n + s.amount, 0);
  const codes = [...new Set(all.map(s => s.promo).filter(Boolean))];
  const sel = (k, opts) => <select className="input" id={"s-" + k} value={f[k]} onChange={e => setF(k, e.target.value)}>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
  const csv = () => {
    const head = ["วันที่ซื้อ", "รหัสสมาชิก", "ชื่อ", "อีเมล", "สินค้า", "ราคา", "โปรโมชั่น", "ส่วนลด", "ยอดชำระ", "ช่องทาง", "เริ่มใช้", "สิ้นสุด", "สถานะ"];
    const lines = rows.map(s => [s.date, s.m.id, `${s.m.first} ${s.m.last}`, s.m.email, (product(s.productId) || {}).name || s.productId, s.listPrice ?? s.amount, s.promo, s.discount || 0, s.amount, s.method, (s.pk && s.pk.start) || "", (s.pk && s.pk.expire) || "", saleState(s)[0]]);
    const txt = "﻿" + [head, ...lines].map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv" })); a.download = `duujai-sales-${today()}.csv`;
    document.body.append(a); a.click(); a.remove();
  };
  return (
    <>
      <PageTop title="รวมยอดขาย" sub="ทุกรายการซื้อ พร้อมโปรโมชั่นที่ใช้ วันเริ่มใช้ และวันสิ้นสุดของแพ็กเกจ"><Btn onClick={csv}>ดาวน์โหลด CSV (เปิดใน Excel ได้)</Btn></PageTop>
      <div className="panel" style={{ marginBottom: 14 }}>
        <div className="grid5">
          <Field label="ตั้งแต่วันที่" id="s-from"><input className="input" id="s-from" type="date" value={f.from} onChange={e => setF("from", e.target.value)} /></Field>
          <Field label="ถึงวันที่" id="s-to"><input className="input" id="s-to" type="date" value={f.to} onChange={e => setF("to", e.target.value)} /></Field>
          <Field label="สินค้า" id="s-prod">{sel("prod", [["all", "ทุกสินค้า"], ...DB.products.map(p => [p.id, p.name])])}</Field>
          <Field label="โปรโมชั่น" id="s-promo">{sel("promo", [["all", "ทั้งหมด"], ["none", "ไม่ใช้โปรโมชั่น"], ...codes.map(c => [c, c])])}</Field>
          <Field label="สถานะ" id="s-st">{sel("st", [["all", "ทั้งหมด"], ...["ใช้งานอยู่", "หมดอายุ", "ใช้สิทธิ์ครบแล้ว", "คืนเงินแล้ว"].map(x => [x, x])])}</Field>
        </div>
      </div>
      <div className="tiles">
        {[["จำนวนรายการ", rows.length], ["ยอดขายสุทธิ", baht(sum)], ["ส่วนลดที่ให้ไป", baht(disc)], ["คืนเงิน", baht(refund)]].map(([l, v]) => <div className="tile" key={l}><div className="v">{v}</div><div className="l">{l}</div></div>)}
      </div>
      <div className="panel"><SalesTable rows={rows} /><p className="muted small" style={{ marginTop: 10 }}>คลิกแถวเพื่อเปิดประวัติการจ่ายเงินของสมาชิกคนนั้น</p></div>
    </>
  );
}
