import { useApp, api } from "./AppContext.jsx";
import { Btn } from "./components/Common.jsx";
import { Home, Spread } from "./views/Home.jsx";
import Free from "./views/Free.jsx";
import Reading from "./views/Reading.jsx";
import Promo from "./views/Promo.jsx";
import Heart from "./views/Heart.jsx";
import { History, Detail } from "./views/History.jsx";
import Account from "./views/Account.jsx";
import OverlayHost from "./components/Overlay.jsx";
import Shuffle from "./components/Shuffle.jsx";
import CompleteProfile from "./components/CompleteProfile.jsx";

const NAV = [
  ["home", "⌂", "หน้าแรก"], ["spread", "✦", "ดูดวง"], ["promo", "%", "โปรโมชั่น"],
  ["heart", "♡", "พักใจ"], ["history", "☰", "ประวัติ"], ["account", "ᛗ", "บัญชี"]
];
const NAV_OF = { home: "home", spread: "spread", free: "spread", reading: "spread", promo: "promo", heart: "heart", history: "history", detail: "history", account: "account" };
const VIEWS = { home: Home, spread: Spread, free: Free, reading: Reading, promo: Promo, heart: Heart, history: History, detail: Detail, account: Account };

export default function App() {
  const { view, go, user, toastMsg, live, shuffling, setShuffling, authNotice, setAuthNotice } = useApp();
  const View = VIEWS[view] || Home;
  const navClick = k => go(k, k === "history" ? { histFilter: "all" } : k === "heart" ? { heartCtx: null, heartResult: null } : undefined);
  return (
    <>
      {api.mode === "local" && <div className="demo-bar" role="note">เว็บทดลอง: ล็อกอินและการชำระเงินเป็นแบบจำลอง ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น</div>}
      {api.mode !== "local" && api.checkout.demo && <div className="demo-bar" role="note">เว็บทดลอง: การชำระเงินเป็นแบบจำลอง ไม่มีการเก็บเงินจริง</div>}
      <div className="app">
        <header className="top">
          <button className="brand" type="button" onClick={() => navClick("home")} aria-label="ดูใจ กลับหน้าแรก">
            <span className="mark" aria-hidden="true">ᛟ</span>
            <span><b>ดูใจ</b><span className="sub">ไพ่ทาโร่ 78 ใบ ·&nbsp;อักษรรูน</span></span>
          </button>
          <nav className="nav" aria-label="เมนูหลัก">
            {NAV.map(([k, ic, label]) => (
              <button key={k} type="button" aria-current={NAV_OF[view] === k ? "page" : undefined} onClick={() => navClick(k)}>
                <span className="ic" aria-hidden="true" style={k === "account" ? { fontFamily: "'Noto Sans Runic',serif" } : undefined}>{ic}</span>
                {k === "account" ? <span className="lbl">{user ? user.name : label}</span> : label}
              </button>
            ))}
          </nav>
        </header>
        <main id="main">
          <h1 className="sr">ดูใจ</h1>
          {authNotice && (
            <div className="panel paynote" role="alert" style={{ marginBottom: 14 }}>
              <b>{authNotice}</b>
              <div className="row" style={{ marginTop: 8 }}>
                <Btn className="btn sm" onClick={() => { setAuthNotice(null); go("account"); }}>ไปหน้าบัญชี</Btn>
                <Btn className="btn link" onClick={() => setAuthNotice(null)}>ปิด</Btn>
              </div>
            </div>
          )}
          {user && user.needsProfile && view !== "reading" && <div style={{ marginBottom: 14 }}><CompleteProfile /></div>}
          <section className="view" key={view}><View /></section>
        </main>
        <footer className="foot">
          ใช้เพื่อการทบทวนตัวเองและความบันเทิง ไม่ใช่คำแนะนำทางการแพทย์ กฎหมาย หรือการเงิน<br />
          {api.mode === "local" ? "บัญชีและประวัติเก็บไว้ในเบราว์เซอร์ของคุณเท่านั้น" : "ต้องการความช่วยเหลือ โทรสายด่วนสุขภาพจิต 1323 ฟรี ตลอด 24 ชั่วโมง"}
        </footer>
      </div>
      <OverlayHost />
      {shuffling && <Shuffle onDone={() => { setShuffling(null); setTimeout(() => { const b = document.querySelector(".pick"); if (b) b.focus({ preventScroll: true }); }, 0); }} />}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      <div className="sr" aria-live="polite">{live}</div>
    </>
  );
}
