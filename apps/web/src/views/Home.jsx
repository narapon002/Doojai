import { FREE_INFO, POS, SPREAD_INFO, PHASES, discountPct, validityLabel } from "@core";
import { useApp } from "../AppContext.jsx";
import { Btn } from "../components/Common.jsx";
import { HistoryItem } from "../components/Summary.jsx";

function HomeCard({ icon, title, desc, onClick, free }) {
  return (
    <button className="sp hc" type="button" onClick={onClick} aria-label={`${title} ${desc}`}>
      <span className="hic" aria-hidden="true">{icon}</span>
      <span><b>{title}{free && <span className="free">ฟรี</span>}</b><span className="muted">{desc}</span></span>
      <span className="go" aria-hidden="true">→</span>
    </button>
  );
}
function PromoCard({ tag, title, desc, cta, onClick }) {
  return (
    <div className="promo">
      <span className="ptag">{tag}</span><b>{title}</b><span className="muted small">{desc}</span>
      <Btn className="btn link" onClick={onClick}>{cta} →</Btn>
    </div>
  );
}

export function Home() {
  const { go, startFree, startReading, products } = useApp();
  // ราคาและสิทธิ์ดึงจาก products (โหมด supabase มาจากตาราง products ที่แอดมินแก้ได้)
  const P = id => products.find(p => p.id === id);
  const packCard = (id, spread, cta) => {
    const p = P(id);
    if (!p) return null;
    const pct = discountPct(p);
    return <PromoCard tag={pct ? `ลด ${pct}%` : "ชุดคุ้มค่า"} title={p.name} desc={`${p.price} บาท${p.fullPrice > p.price ? ` จาก ${p.fullPrice} บาท` : ""} · ใช้ได้ ${validityLabel(p.days)}`} cta={cta} onClick={() => startReading(spread)} />;
  };
  const month = P("p-month");
  const toHeart = () => go("heart", { heartCtx: null, heartResult: null });
  const toMonth = () => { go("promo"); setTimeout(() => { const el = document.getElementById("pr-month"); if (el) { el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true }); } }, 60); };
  return (
    <>
      <div className="panel hero">
        <div className="ring" aria-hidden="true">ᛟ</div>
        <h2 style={{ fontSize: 30 }}>คำถามคาใจ ให้ไพ่รูนทาโร่เป็นคนตอบ</h2>
        <p>หากมีเรื่องทุกข์ใจ เรามีที่พักใจให้คุณ</p>
      </div>
      <div className="choose">
        <HomeCard icon="✦" title="ถามไพ่รูนทาโร่" desc="ไพ่ 4 ใบ หรือเซลติกครอส 10 ใบ" onClick={() => go("spread")} />
        <HomeCard icon="♡" title="สถานีพักใจ" desc="ระบายความรู้สึก และส่งกำลังใจให้กัน" onClick={toHeart} />
      </div>
      <div className="hstack">
        <HomeCard icon="ᚹ" title="ดูดวง 1 ใบ" desc="คำตอบสั้น ๆ สำหรับวันนี้ ฟรี 1 ครั้งทุก 24 ชั่วโมง" onClick={() => startFree("one")} free />
        <HomeCard icon="ᛗ" title="ดูไพ่ตัวแทนเจ้าชะตา" desc="รู้จักไพ่ประจำตัวจากวันเกิด ราศี และอายุ" onClick={() => startFree("sig")} free />
      </div>
      <div><h2>โปรโมชั่น</h2><p className="muted">ดูดวงให้คุ้มขึ้น</p></div>
      <div className="promos">
        <PromoCard tag="ฟรีทุกวัน" title="ดูไพ่ 1 ใบ" desc="1 ครั้งทุก 24 ชั่วโมง ไม่ต้องจ่าย" cta="ลองเลย" onClick={() => startFree("one")} />
        {packCard("p-four-5", "four", "ดูไพ่ 4 ใบ")}
        {packCard("p-cel-5", "celtic", "ดูเซลติกครอส")}
        {month && <PromoCard tag="คุ้มสุดสำหรับคนดูบ่อย" title={`${month.name} ${month.price} บาท`} desc={`ไพ่ 4 ใบ ${month.four} ครั้ง + เซลติกครอส ${month.celtic} ครั้งต่อ ${validityLabel(month.days)}`} cta="ดูรายละเอียด" onClick={toMonth} />}
      </div>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: -8 }}><Btn className="btn link" onClick={() => go("promo")}>ดูราคาทั้งหมด →</Btn></div>
      <div className="panel heartcall">
        <div className="hic" aria-hidden="true">♡</div>
        <div className="grow">
          <h3 style={{ margin: "0 0 4px" }}>วันนี้ใจเป็นอย่างไรบ้าง</h3>
          <p className="muted" style={{ margin: 0 }}>เขียนระบายในสมุดส่วนตัว หรือส่งกำลังใจให้คนอื่นบนกำแพง ฟรีเสมอ</p>
        </div>
        <Btn className="btn primary" onClick={toHeart}>ไปที่สถานีพักใจ</Btn>
      </div>
      <div><h2>บทความ</h2><p className="muted">เรื่องไพ่ อักษรรูน และการดูแลใจ</p></div>
      <div className="home-articles">
        {[["ᚠ", "a"], ["ᚱ", "b"], ["ᛒ", "c"]].map(([r, k]) => (
          <div key={k} className="home-article"><span className="hic" aria-hidden="true">{r}</span><b>บทความ</b><span className="muted small">เร็ว ๆ นี้</span></div>
        ))}
      </div>
    </>
  );
}

export function FreeCards() {
  const { startFree } = useApp();
  return (
    <div className="choose">
      {Object.keys(FREE_INFO).map(k => {
        const info = FREE_INFO[k];
        return (
          <button key={k} className="sp" type="button" onClick={() => startFree(k)} aria-label={`${info.name} ฟรี ${info.desc}`}>
            <span className="mini" aria-hidden="true"><i /></span>
            <span><b>{info.name}<span className="free">ฟรี</span></b><span className="muted">{info.desc}</span><br /><span className="tag">{info.time}</span></span>
            <span className="go" aria-hidden="true">→</span>
          </button>
        );
      })}
    </div>
  );
}

function SpreadCards() {
  const { startReading } = useApp();
  return (
    <div className="choose">
      {Object.keys(SPREAD_INFO).map(k => {
        const info = SPREAD_INFO[k], n = POS[k].length;
        return (
          <button key={k} className="sp" type="button" onClick={() => startReading(k)} aria-label={`เริ่มดูดวงแบบ${info.name} ${info.desc}`}>
            <span className="mini" aria-hidden="true">{Array.from({ length: Math.min(n, 5) }, (_, i) => <i key={i} />)}</span>
            <span><b>{info.name}</b><span className="muted">{info.desc}</span><br /><span className="tag">{info.time}</span></span>
            <span className="go" aria-hidden="true">→</span>
          </button>
        );
      })}
    </div>
  );
}

function ResumeBanner() {
  const { session, go } = useApp();
  if (!session || session.saved) return null;
  const done = session.phase === "summary";
  const info = SPREAD_INFO[session.spread];
  return (
    <div className="panel resume">
      <div><b>{done ? "มีผลการดูดวงที่ยังไม่บันทึก" : "มีการดูดวงที่ทำค้างไว้"}</b>
        <div className="muted small">{info.name} · ขั้น{info.steps[PHASES[session.spread].indexOf(session.phase)]}</div></div>
      <Btn className="btn sm" onClick={() => go("reading")}>{done ? "ดูผล" : "ทำต่อ"}</Btn>
    </div>
  );
}

function RecentPanel() {
  const { user, history, go } = useApp();
  return (
    <div className="panel">
      <div className="rhead"><h3>ประวัติล่าสุด</h3>{user && history.length > 0 && <Btn className="btn link" onClick={() => go("history", { histFilter: "all" })}>ดูทั้งหมด</Btn>}</div>
      {!user ? (<><p className="muted">เข้าสู่ระบบเพื่อเก็บผลการดูดวงไว้ดูย้อนหลัง</p><Btn className="btn sm" onClick={() => go("account", { returnTo: "spread" })}>เข้าสู่ระบบ</Btn></>)
        : !history.length ? <p className="muted">ยังไม่มีประวัติ ดูดวงเสร็จแล้วผลจะถูกเก็บไว้ที่นี่</p>
          : <ul className="hlist">{history.slice(0, 3).map(e => <li key={e.id}><HistoryItem e={e} /></li>)}</ul>}
    </div>
  );
}

export function Spread() {
  return (
    <>
      <div className="panel hero">
        <div className="ring" aria-hidden="true">ᛟ</div>
        <h2 style={{ fontSize: 32 }}>ถามไพ่รูนทาโร่</h2>
        <p>ตั้งใจถึงเรื่องที่อยากรู้ เลือกไพ่ด้วยตัวเอง แล้วอ่านคำตอบจากไพ่ทาโร่และอักษรรูน</p>
      </div>
      <ResumeBanner />
      <div><h2>เลือกรูปแบบการดูดวง</h2><p className="muted">เลือกแบบที่ต้องการเพื่อเริ่มได้ทันที</p></div>
      <FreeCards />
      <SpreadCards />
      <div className="how" aria-label="ขั้นตอนการดูดวง">
        <div><b>1 · ตั้งใจ</b><span className="muted small">นึกถึงเรื่องที่อยากถาม</span></div>
        <div><b>2 · เลือกไพ่</b><span className="muted small">เลือกไพ่ที่คว่ำอยู่ตามใจ</span></div>
        <div><b>3 · อ่านผล</b><span className="muted small">เปิดไพ่ทีละใบแล้วดูสรุป</span></div>
      </div>
      <RecentPanel />
    </>
  );
}
