import { useEffect, useRef, useState } from "react";
import { isEmail } from "@core";
import { useApp, api } from "../AppContext.jsx";
import { Btn } from "./Common.jsx";

/**
 * กล่องเข้าสู่ระบบ / สมัครสมาชิก
 * โหมด local: Google และรหัสยืนยันเป็นแบบจำลอง (รหัส 123456)
 * โหมด supabase: Google พาไปหน้า Google จริง, รหัส 6 หลักส่งทางอีเมลจริง
 */
export default function AuthBox({ onDone, intro, startMode = "choose" }) {
  const { setUser, loadUserData } = useApp();
  const [mode, setMode] = useState(startMode);
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoCode, setDemoCode] = useState(null);
  const [profile, setProfile] = useState(null);
  const first = useRef(null);
  const local = api.mode === "local";

  useEffect(() => { setErr(""); if (first.current) first.current.focus(); }, [mode]);

  const done = u => { setUser(u); loadUserData(u); onDone(u); };
  const run = async fn => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } setBusy(false); };
  const back = mode === startMode ? null : <Btn className="btn link" onClick={() => setMode(startMode)}>← ย้อนกลับ</Btn>;
  const google = label => (
    <button type="button" className="btn wide gbtn" onClick={() => (local ? setMode("google") : run(() => api.auth.signInWithGoogle()))}>
      <span className="g" aria-hidden="true">G</span>{label}
    </button>
  );

  if (mode === "choose") {
    const next = () => run(async () => {
      const em = email.trim().toLowerCase();
      if (!isEmail(em)) throw new Error("อีเมลไม่ถูกต้อง");
      setEmail(em);
      const r = await api.auth.startEmailLogin(em);
      if (r.status === "no_account") { setMode("signup"); return; }
      setDemoCode(r.demoCode || null); setMode("otp");
    });
    return (
      <div className="auth">
        {intro && <p className="muted small">{intro}</p>}
        {google("เข้าสู่ระบบด้วย Google")}
        <div className="or"><span>หรือใช้อีเมล</span></div>
        <label htmlFor="au-email">อีเมล</label>
        <input ref={first} className="input" id="au-email" type="email" autoComplete="email" placeholder="name@example.com" value={email}
          onChange={e => setEmail(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); next(); } }} />
        <p className="err" role="alert">{err}</p>
        <Btn className="btn primary wide" onClick={next} disabled={busy}>{busy ? "กำลังส่งรหัส..." : "ดำเนินการต่อ"}</Btn>
        <p className="muted small" style={{ marginTop: 10 }}>สิทธิ์ที่ซื้อและประวัติผูกกับอีเมลของคุณ</p>
        <div className="row" style={{ marginTop: 4 }}>
          <span className="muted small">ยังไม่มีบัญชี?</span>
          <Btn className="btn link" onClick={() => { setEmail(email.trim().toLowerCase()); setMode("signup"); }}>สมัครสมาชิก</Btn>
        </div>
      </div>
    );
  }

  if (mode === "google") return <GoogleMock email={email} onCancel={back} onDone={done} />;

  if (mode === "otp" || mode === "signupOtp") {
    return <CodeStep email={email} demoCode={demoCode} back={back} err={err} busy={busy} inputRef={first}
      onSubmit={code => run(async () => done(mode === "otp" ? await api.auth.verifyEmailCode(email, code) : await api.auth.completeSignUp(email, code, profile)))}
      onResend={() => run(async () => { mode === "otp" ? await api.auth.startEmailLogin(email) : await api.auth.startSignUp(profile); })} />;
  }

  // signup
  return <SignUp email={email} google={google("สมัครด้วย Google")} back={back} busy={busy} err={err} setErr={setErr}
    onSubmit={p => run(async () => {
      setEmail(p.email); setProfile(p);
      const r = await api.auth.startSignUp(p);
      if (r.status === "done") done(r.user);
      else { setDemoCode(r.demoCode || null); setMode("signupOtp"); }
    })} />;
}

function GoogleMock({ email, onCancel, onDone }) {
  const [em, setEm] = useState(email), [name, setName] = useState(""), [err, setErr] = useState("");
  const ref = useRef(null);
  useEffect(() => { ref.current && ref.current.focus(); }, []);
  const ok = async () => {
    const e = em.trim().toLowerCase();
    if (!isEmail(e)) { setErr("อีเมลไม่ถูกต้อง"); return; }
    try { onDone(await api.auth.signInWithGoogle({ email: e, name: name.trim() })); } catch (x) { setErr(x.message); }
  };
  return (
    <div className="auth">
      <p className="note small">จำลองหน้าต่างเลือกบัญชี Google ตอนใช้งานจริงจะเปิดหน้าของ Google</p>
      <label htmlFor="au-g">บัญชี Google (อีเมล)</label>
      <input ref={ref} className="input" id="au-g" type="email" autoComplete="email" placeholder="name@gmail.com" value={em} onChange={e => setEm(e.target.value)} />
      <label htmlFor="au-gn">ชื่อในบัญชี Google</label>
      <input className="input" id="au-gn" type="text" autoComplete="name" value={name} onChange={e => setName(e.target.value)} />
      <p className="err" role="alert">{err}</p>
      <Btn className="btn primary wide" onClick={ok}>เข้าสู่ระบบ</Btn>
      {onCancel}
    </div>
  );
}

function CodeStep({ email, demoCode, back, err, busy, inputRef, onSubmit, onResend }) {
  const [code, setCode] = useState("");
  const [localErr, setLocalErr] = useState("");
  const submit = () => { const c = code.trim(); if (!/^\d{6}$/.test(c)) { setLocalErr("รหัสไม่ถูกต้อง"); return; } setLocalErr(""); onSubmit(c); };
  return (
    <div className="auth">
      <p>ส่งรหัสยืนยันไปที่ {email} แล้ว</p>
      {demoCode && <p className="note small">เว็บทดลอง: ไม่ได้ส่งอีเมลจริง ใช้รหัส {demoCode}</p>}
      <label htmlFor="au-otp">รหัสยืนยัน 6 หลัก</label>
      <input ref={inputRef} className="input" id="au-otp" type="text" inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="______"
        value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} />
      <p className="err" role="alert">{localErr || err}</p>
      <Btn className="btn primary wide" onClick={submit} disabled={busy}>ยืนยันและเข้าสู่ระบบ</Btn>
      <div className="row">{back}{!demoCode && <Btn className="btn link" onClick={onResend} disabled={busy}>ส่งรหัสอีกครั้ง</Btn>}</div>
    </div>
  );
}

function SignUp({ email, google, back, busy, err, setErr, onSubmit }) {
  const [d, setD] = useState({ email, first: "", last: "", nick: "", phone: "" });
  const [ok, setOk] = useState(false);
  const refs = { email: useRef(null), first: useRef(null), phone: useRef(null), ok: useRef(null) };
  useEffect(() => { (email ? refs.first : refs.email).current.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const f = (k, label, type = "text", req = true, ph = "", ac) => (
    <div>
      <label htmlFor={"au-" + k}>{label + (req ? "" : " (ไม่บังคับ)")}</label>
      <input ref={refs[k]} className="input" id={"au-" + k} type={type} placeholder={ph} autoComplete={ac} value={d[k]} onChange={e => setD({ ...d, [k]: e.target.value })} />
    </div>
  );
  const submit = () => {
    const em = d.email.trim().toLowerCase(), ph = d.phone.replace(/[^0-9]/g, "");
    const bad = (m, r) => { setErr(m); r && r.current && r.current.focus(); };
    if (!isEmail(em)) return bad("อีเมลไม่ถูกต้อง", refs.email);
    if (!d.first.trim() || !d.last.trim()) return bad("กรุณากรอกชื่อและนามสกุล", refs.first);
    if (ph.length < 9 || ph.length > 10) return bad("เบอร์โทรควรมี 9–10 หลัก", refs.phone);
    if (!ok) return bad("กรุณายอมรับเงื่อนไขก่อน", refs.ok);
    onSubmit({ email: em, first: d.first.trim(), last: d.last.trim(), nick: d.nick.trim(), phone: ph });
  };
  return (
    <div className="auth">
      <p style={{ margin: "0 0 6px" }}><b>สมัครสมาชิก</b></p>
      {google}
      <div className="or"><span>หรือสมัครด้วยอีเมล</span></div>
      <div><label htmlFor="au-semail">อีเมล</label>
        <input ref={refs.email} className="input" id="au-semail" type="email" autoComplete="email" placeholder="name@example.com" value={d.email} onChange={e => setD({ ...d, email: e.target.value })} /></div>
      <div className="co-grid">
        {f("first", "ชื่อ", "text", true, "", "given-name")}
        {f("last", "นามสกุล", "text", true, "", "family-name")}
        {f("nick", "ชื่อเล่น (ใช้แสดงในเว็บ)", "text", false, "", "nickname")}
        {f("phone", "เบอร์โทร", "tel", true, "08x-xxx-xxxx", "tel")}
      </div>
      <label className="co-check" htmlFor="au-ok">
        <input ref={refs.ok} type="checkbox" id="au-ok" checked={ok} onChange={e => setOk(e.target.checked)} />
        <span>ยอมรับเงื่อนไขการใช้บริการ และยินยอมให้เก็บข้อมูลตามนโยบายความเป็นส่วนตัว</span>
      </label>
      <p className="err" role="alert">{err}</p>
      <Btn className="btn primary wide" onClick={submit} disabled={busy}>สมัครและเข้าสู่ระบบ</Btn>
      {back}
    </div>
  );
}
