import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pendingCount, setToastFn, useDB } from "./store.js";
import { LIVE, auth, sb } from "./live.js";
import { Btn, Err, Modal, UICtx, useModalApi } from "./ui.jsx";
import { Dash, Sales } from "./pages/Sales.jsx";
import { BackPage, CardsPage } from "./pages/Cards.jsx";
import { Members } from "./pages/Members.jsx";
import { WallPage } from "./pages/Wall.jsx";
import LiveWall from "./pages/LiveWall.jsx";
import { Products, Promos } from "./pages/Commerce.jsx";
import { Articles, Audit, Banners, Settings } from "./pages/Content.jsx";

const PAGES = [
  ["dash", "◈", "แดชบอร์ด", "ภาพรวม", Dash],
  ["cards", "🂠", "ชุดไพ่", "เนื้อหาไพ่", CardsPage],
  ["back", "ᛟ", "หลังไพ่", "เนื้อหาไพ่", BackPage],
  ["members", "☺", "สมาชิก", "ลูกค้า", Members],
  ["wall", "♡", "กำแพงกำลังใจ", "ลูกค้า", LIVE ? LiveWall : WallPage],
  ["sales", "▤", "รวมยอดขาย", "การขาย", Sales],
  ["products", "฿", "สินค้า / แพ็กเกจ", "การขาย", Products],
  ["promos", "%", "โปรโมชั่น", "การขาย", Promos],
  ["banners", "▭", "แบนเนอร์", "หน้าเว็บ", Banners],
  ["articles", "✎", "บทความ", "หน้าเว็บ", Articles],
  ["audit", "☰", "บันทึกการแก้ไข", "ระบบ", Audit],
  ["settings", "⚙", "ตั้งค่า", "ระบบ", Settings]
];

function Shell({ admin, onSignOut }) {
  useDB();
  const [page, setPage] = useState("dash");
  const [state, setStateRaw] = useState({});
  const [toastMsg, setToastMsg] = useState(null);
  const timer = useRef(null);
  const main = useRef(null);
  const modal = useModalApi();
  useEffect(() => { setToastFn(t => { setToastMsg(t); clearTimeout(timer.current); timer.current = setTimeout(() => setToastMsg(null), 2200); }); }, []);
  const go = useCallback((p, st = {}) => { modal.close(); setPage(p); setStateRaw(st); window.scrollTo(0, 0); setTimeout(() => main.current && main.current.focus({ preventScroll: true }), 0); }, [modal.close]); // eslint-disable-line react-hooks/exhaustive-deps
  const setState = useCallback(p => setStateRaw(s => ({ ...s, ...p })), []);
  const ui = useMemo(() => ({ go, state, setState, open: modal.open, close: modal.close, confirm: modal.confirm, reason: modal.reason }), [go, state, setState, modal.open, modal.close]); // eslint-disable-line react-hooks/exhaustive-deps
  const Page = PAGES.find(p => p[0] === page)[4];
  let grp = "";
  return (
    <UICtx.Provider value={ui}>
      <div className="demo" role="note">
        {LIVE ? `เชื่อมฐานข้อมูลจริงแล้วเฉพาะหน้า "กำแพงกำลังใจ" หน้าอื่นยังเป็นข้อมูลตัวอย่างในเบราว์เซอร์นี้ · ${admin.email}` : "ต้นแบบหน้าแอดมิน · ข้อมูลสมาชิกเป็นข้อมูลสมมติ · การแก้ไขเก็บในเบราว์เซอร์นี้เท่านั้น ยังไม่เชื่อมกับเว็บดูใจจริง"}
        {LIVE && <> · <button type="button" className="btn link sm" onClick={onSignOut}>ออกจากระบบ</button></>}
      </div>
      <div className="layout">
        <aside>
          <div className="brand"><div className="ring" aria-hidden="true">ᛟ</div><div><b>ดูใจ</b><small>หลังบ้าน</small></div></div>
          <nav className="side" aria-label="เมนูแอดมิน">
            {PAGES.map(([id, ic, name, g]) => {
              const head = g !== grp ? (grp = g, <div className="navgroup" key={"g" + g}>{g}</div>) : null;
              const cnt = id === "wall" && !LIVE ? pendingCount() : 0;
              return [head, (
                <button key={id} type="button" aria-current={page === id ? "page" : undefined} onClick={() => go(id)}>
                  <span className="ic" aria-hidden="true">{ic}</span>{name}{cnt ? <span className="cnt" aria-label={`รอตรวจ ${cnt}`}>{cnt}</span> : null}
                </button>
              )];
            })}
          </nav>
        </aside>
        <div>
          <div className="mobnav"><label className="f" htmlFor="mobsel" style={{ marginTop: 0 }}>เมนู</label>
            <select id="mobsel" className="input" value={page} onChange={e => go(e.target.value)}>{PAGES.map(([id, , name]) => <option key={id} value={id}>{name}</option>)}</select></div>
          <main id="main" tabIndex={-1} ref={main}><Page key={page + (state.id || "") + (state.deck || "")} /></main>
        </div>
      </div>
      {modal.modal && <Modal key={modal.modal.key} title={modal.modal.title} Body={modal.modal.Body} onClose={modal.close} />}
      {toastMsg && <div className="toast" role="status" aria-live="polite">{toastMsg}</div>}
    </UICtx.Provider>
  );
}

/** โหมด Supabase: ต้องเป็นแอดมินที่ล็อกอินแล้วเท่านั้น */
function Login({ onIn, denied, onSignOut }) {
  const [email, setEmail] = useState(""), [code, setCode] = useState(""), [step, setStep] = useState("email"), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const run = async fn => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } setBusy(false); };
  if (denied) return (
    <div className="login panel"><h1>ไม่มีสิทธิ์เข้าหลังบ้าน</h1><p className="muted">บัญชี {denied} ไม่ใช่แอดมิน ให้ผู้ดูแลระบบตั้งสิทธิ์ใน Supabase ก่อน</p><Btn onClick={onSignOut}>ออกจากระบบ</Btn></div>
  );
  return (
    <div className="login panel">
      <h1>ดูใจ · หลังบ้าน</h1>
      <p className="muted">เข้าสู่ระบบด้วยอีเมลแอดมิน ระบบจะส่งรหัส 6 หลักไปทางอีเมล</p>
      {step === "email" ? (<>
        <label className="f" htmlFor="lg-e">อีเมล</label>
        <input className="input" id="lg-e" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
        <Err>{err}</Err>
        <Btn className="btn primary" disabled={busy} onClick={() => run(async () => { await auth.sendCode(email.trim().toLowerCase()); setStep("code"); })}>ส่งรหัส</Btn>
      </>) : (<>
        <label className="f" htmlFor="lg-c">รหัสยืนยัน 6 หลัก</label>
        <input className="input" id="lg-c" inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
        <Err>{err}</Err>
        <div className="row"><Btn className="btn primary" disabled={busy} onClick={() => run(async () => onIn(await auth.verify(email.trim().toLowerCase(), code)))}>เข้าสู่ระบบ</Btn><Btn className="btn link" onClick={() => setStep("email")}>เปลี่ยนอีเมล</Btn></div>
      </>)}
    </div>
  );
}

export default function App() {
  const [admin, setAdmin] = useState(LIVE ? undefined : { email: "ต้นแบบ" });
  useEffect(() => {
    if (!LIVE) return;
    if (!sb) { setAdmin(null); return; }
    auth.session().then(setAdmin).catch(() => setAdmin(null));
  }, []);
  const signOut = async () => { await auth.signOut(); setAdmin(null); };
  if (LIVE && !sb) return <div className="login panel"><h1>ยังไม่ได้ตั้งค่า Supabase</h1><p className="muted">ใส่ VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY ในไฟล์ apps/admin/.env.local</p></div>;
  if (admin === undefined) return <div className="login muted">กำลังตรวจสอบสิทธิ์...</div>;
  if (!admin) return <Login onIn={setAdmin} />;
  if (LIVE && !admin.isAdmin) return <Login denied={admin.email} onSignOut={signOut} />;
  return <Shell admin={admin} onSignOut={signOut} />;
}
