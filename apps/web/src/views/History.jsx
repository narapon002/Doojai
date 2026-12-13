import { SPREAD_INFO, fmtDate } from "@core";
import { useApp, api } from "../AppContext.jsx";
import { Btn, ConfirmButton } from "../components/Common.jsx";
import { HistoryItem, SummaryBody } from "../components/Summary.jsx";

export function History() {
  const { user, history, nav, setNav, go } = useApp();
  const head = <div><h2>ประวัติการดูดวง</h2><p className="muted">{api.mode === "supabase" ? "ผลที่บันทึกไว้ในบัญชีของคุณ" : "ผลที่บันทึกไว้ในเบราว์เซอร์นี้"}</p></div>;
  if (!user) return (
    <>{head}
      <div className="panel empty"><div className="ring">ᛉ</div><p>เข้าสู่ระบบเพื่อดูประวัติที่บันทึกไว้</p>
        <Btn className="btn primary" onClick={() => go("account", { returnTo: "history" })}>เข้าสู่ระบบ</Btn></div>
    </>
  );
  const t = nav.histQuery.trim().toLowerCase(), f = nav.histFilter;
  const items = history.filter(e => (f === "all" || e.spread === f) && (!t || [e.question || "", e.sig || "", ...e.positions.map(p => p.name)].join(" ").toLowerCase().includes(t)));
  return (
    <>{head}
      <div className="filters">
        <div className="chipsel" role="group" aria-label="กรองตามรูปแบบ">
          {[["all", "ทั้งหมด"], ["four", "4 ใบ"], ["celtic", "เซลติกครอส"]].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={f === k ? "true" : "false"} onClick={() => setNav({ histFilter: k })}>{l}</button>
          ))}
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label htmlFor="hist-q" className="sr">ค้นหา</label>
          <input className="input" id="hist-q" type="search" placeholder="ค้นหาจากคำถามหรือชื่อไพ่" value={nav.histQuery} onChange={e => setNav({ histQuery: e.target.value })} />
        </div>
      </div>
      {items.length ? <ul className="hlist">{items.map(e => <li key={e.id}><HistoryItem e={e} /></li>)}</ul>
        : <div className="panel empty"><p>{!history.length ? "ยังไม่มีประวัติ" : t ? "ไม่พบผลที่ตรงกับการค้นหา" : "ยังไม่มีผลของรูปแบบนี้"}</p>
          {!history.length && <Btn className="btn primary" onClick={() => go("spread")}>เริ่มดูดวง</Btn>}</div>}
    </>
  );
}

export function Detail() {
  const { user, history, setHistory, nav, go, toast } = useApp();
  const e = history.find(x => x.id === nav.detailId);
  const back = <Btn className="btn link" style={{ alignSelf: "flex-start" }} onClick={() => go("history")}>← กลับไปประวัติ</Btn>;
  if (!e) return <>{back}<p className="muted">ไม่พบรายการนี้</p></>;
  const up = e.positions.filter(p => p.orient === "หงาย").length;
  const sum = { title: e.title || "สรุปผล", lead: e.lines[0], chips: [SPREAD_INFO[e.spread].name, fmtDate(e.at), `หงาย ${up} ใบ`, `กลับหัว ${e.positions.length - up} ใบ`], notes: e.lines.slice(1), positions: e.positions };
  const del = async () => {
    try { await api.readings.remove(user, e.id); setHistory(h => h.filter(x => x.id !== e.id)); toast("ลบแล้ว"); go("history"); }
    catch (err) { toast(err.message); }
  };
  return (
    <>{back}
      <SummaryBody sum={sum} question={e.question} sigLabel={e.sig} />
      <div className="row"><Btn className="btn primary" onClick={() => go("spread")}>ดูดวงใหม่</Btn><ConfirmButton label="ลบรายการนี้" confirmLabel="กดอีกครั้งเพื่อยืนยันการลบ" onConfirm={del} /></div>
    </>
  );
}
