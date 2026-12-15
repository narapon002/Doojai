import { useEffect, useRef, useState } from "react";
import { isEmail, localToday, validateBirth } from "@core";
import { useApp, api, AFTER_OAUTH_KEY } from "../AppContext.jsx";
import { Btn } from "./Common.jsx";

const EMPTY_FORM = { email: "", first: "", last: "", nick: "", phone: "", birth: "", agree: false };

/**
 * กล่องเข้าสู่ระบบ / สมัครสมาชิก (ใช้ทั้งหน้าบัญชีและหน้าต่างชำระเงิน)
 * Google เป็นทางหลัก อีเมลเป็นทางรอง สมัครด้วยอีเมล 2 ขั้น: กรอกฟอร์ม → ยืนยันอีเมล → ใช้งานได้
 * โหมด local: Google และรหัสเป็นแบบจำลอง แสดงรหัส 6 หลักบนหน้าเว็บ (ไม่ได้ส่งอีเมลจริง)
 * โหมด supabase (VITE_EMAIL_VERIFY):
 *   link (ค่าตั้งต้น) = ส่งลิงก์ยืนยันทางอีเมล ผู้ใช้กดลิงก์แล้วกลับมาเข้าสู่ระบบ ข้อมูลฟอร์มเก็บชั่วคราวในเครื่อง
 *   code = ส่งรหัส 6 หลักทางอีเมล กรอกบนหน้าเว็บ (ต้องตั้ง SMTP และเทมเพลตก่อน)
 * Google พาไปหน้า Google จริง
 */
export default function AuthBox({ onDone, intro, startMode = "choose", resume = null }) {
  const { setUser, loadUserData } = useApp();
  const [mode, setMode] = useState(startMode);
  const [email, setEmail] = useState("");
  const [form, setForm] = useState(EMPTY_FORM); // ข้อมูลสมัคร เก็บไว้ที่นี่เพื่อไม่ให้หายตอนย้อนกลับจากขั้นรหัส
  const [showEmail, setShowEmail] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState({ demoCode: null, resendAt: 0 });
  const first = useRef(null);
  const local = api.mode === "local";
  const byLink = api.auth.verifyMode === "link"; // โหมด supabase ที่ยังใช้เทมเพลตอีเมลตั้งต้น (ส่งเป็นลิงก์)

  useEffect(() => { setErr(""); if (first.current) first.current.focus(); }, [mode]);
  // ย้อนกลับไปเปลี่ยนอีเมล: ลบข้อมูลฟอร์มที่ค้างไว้ของอีเมลเดิมทันที (โหมด link)
  const pendingFor = useRef("");
  useEffect(() => {
    const em = form.email.trim().toLowerCase();
    if (pendingFor.current && em !== pendingFor.current) { api.auth.cancelPending(pendingFor.current); pendingFor.current = ""; }
  }, [form.email]);

  const done = u => { setUser(u); loadUserData(u); onDone(u); };
  const run = async fn => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } setBusy(false); };
  // ก่อนออกไปหน้า Google หรือเปิดลิงก์ในอีเมล: จำหน้าต่าง/หน้าที่ค้างไว้ เพื่อพากลับมาทำต่อ (อ่านใน AppContext)
  const remember = () => { try { localStorage.setItem(AFTER_OAUTH_KEY, JSON.stringify({ ...(resume || {}), at: Date.now() })); } catch (e) { /* ignore */ } };
  const gotCode = r => { if (r.status === "link_sent") remember(); setSent({ demoCode: r.demoCode || null, resendAt: r.resendAt || Date.now() + api.otp.resendMs, notice: r.notice || "" }); };
  const backTo = m => <Btn className="btn link" onClick={() => setMode(m)}>← ย้อนกลับ</Btn>;
  const google = label => (
    <button type="button" className="btn wide gbtn" disabled={busy} onClick={() => (local ? setMode("google") : run(async () => {
      remember();
      await api.auth.signInWithGoogle();
    }))}>
      <span className="g" aria-hidden="true">G</span>{label}
    </button>
  );

  if (mode === "choose") {
    const next = () => run(async () => {
      const em = email.trim().toLowerCase();
      if (!isEmail(em)) throw new Error("อีเมลไม่ถูกต้อง");
      setEmail(em);
      const r = await api.auth.startEmailLogin(em);
      if (r.status === "no_account") { setForm(f => ({ ...f, email: em })); setShowEmail(true); setMode("signup"); return; }
      gotCode(r); setMode(r.status === "link_sent" ? "loginLink" : "otp");
    });
    return (
      <div className="auth">
        {intro && <p className="muted small">{intro}</p>}
        {google("เข้าสู่ระบบด้วย Google")}
        <p className="muted small auth-hint">เร็วที่สุด ไม่ต้องรอรหัสทางอีเมล</p>
        <div className="or"><span>หรือใช้อีเมล</span></div>
        <label htmlFor="au-email">อีเมล</label>
        <input ref={first} className="input" id="au-email" type="email" autoComplete="email" placeholder="name@example.com" value={email}
          onChange={e => setEmail(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); next(); } }} />
        <p className="err" role="alert">{err}</p>
        <Btn className="btn wide" onClick={next} disabled={busy}>{busy ? "กำลังส่ง..." : byLink ? "รับลิงก์เข้าสู่ระบบทางอีเมล" : "รับรหัสเข้าสู่ระบบทางอีเมล"}</Btn>
        <p className="muted small" style={{ marginTop: 10 }}>สิทธิ์ที่ซื้อและประวัติผูกกับอีเมลของคุณ</p>
        <div className="row" style={{ marginTop: 4 }}>
          <span className="muted small">ยังไม่มีบัญชี?</span>
          <Btn className="btn link" onClick={() => { const em = email.trim().toLowerCase(); setForm(f => ({ ...f, email: em || f.email })); setMode("signup"); }}>สมัครสมาชิก</Btn>
        </div>
      </div>
    );
  }

  if (mode === "google") return <GoogleMock email={email || form.email} onCancel={backTo(startMode === "signup" ? "signup" : "choose")} onDone={done} />;

  if (mode === "loginLink" || mode === "signupLink") {
    const signup = mode === "signupLink";
    return <LinkStep email={signup ? form.email : email} sent={sent} back={backTo(signup ? "signup" : "choose")} err={err} busy={busy} signup={signup}
      onResend={() => run(async () => gotCode(signup ? await api.auth.startSignUp(form, { resend: true }) : await api.auth.startEmailLogin(email, { resend: true })))} />;
  }

  if (mode === "otp") {
    return <CodeStep email={email} sent={sent} back={backTo("choose")} err={err} busy={busy} inputRef={first}
      submitLabel="ยืนยันและเข้าสู่ระบบ"
      onSubmit={code => run(async () => done(await api.auth.verifyEmailCode(email, code)))}
      onResend={() => run(async () => gotCode(await api.auth.startEmailLogin(email, { resend: true })))} />;
  }

  if (mode === "signupOtp") {
    return <CodeStep email={form.email} sent={sent} back={backTo("signup")} backHint="ย้อนกลับไปแก้ข้อมูลได้ ข้อมูลที่กรอกไว้ยังอยู่" err={err} busy={busy} inputRef={first}
      submitLabel="ยืนยันรหัสและสร้างบัญชี"
      onSubmit={code => run(async () => done(await api.auth.completeSignUp(form.email, code, form)))}
      onResend={() => run(async () => gotCode(await api.auth.startSignUp(form, { resend: true })))} />;
  }

  // signup
  return <SignUp byLink={byLink} form={form} setForm={setForm} showEmail={showEmail} setShowEmail={setShowEmail} google={google("สมัครด้วย Google")}
    back={startMode === "signup" ? null : backTo("choose")} busy={busy} err={err} setErr={setErr}
    onSubmit={p => run(async () => {
      setForm(p);
      if (byLink) pendingFor.current = p.email;
      const r = await api.auth.startSignUp(p);
      gotCode(r);
      setMode(r.status === "link_sent" ? "signupLink" : "signupOtp");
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
      <p className="note small">เว็บทดลอง: จำลองหน้าต่างเลือกบัญชี Google ตอนใช้งานจริงจะเปิดหน้าของ Google</p>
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

/** นับถอยหลังถึงเวลาที่ขอรหัสใหม่ได้ (วินาที) */
function useCountdown(until) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (until <= Date.now()) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  return Math.max(0, Math.ceil((until - now) / 1000));
}

function CodeStep({ email, sent, back, backHint, err, busy, inputRef, submitLabel, onSubmit, onResend }) {
  const [code, setCode] = useState("");
  const [localErr, setLocalErr] = useState("");
  const wait = useCountdown(sent.resendAt);
  const submit = () => { const c = code.trim(); if (!/^\d{6}$/.test(c)) { setLocalErr("กรุณากรอกรหัส 6 หลัก"); return; } setLocalErr(""); onSubmit(c); };
  const resend = () => { setCode(""); setLocalErr(""); onResend(); };
  const mins = Math.round(api.otp.ttlMs / 60e3);
  return (
    <div className="auth">
      <p style={{ margin: "0 0 4px" }}><b>ยืนยันอีเมล</b></p>
      <p className="muted small" style={{ marginTop: 0 }}>{sent.demoCode ? "ระบบสร้างรหัสยืนยันสำหรับ" : "ส่งรหัสยืนยัน 6 หลักไปที่"} <b className="em">{email}</b> แล้ว รหัสใช้ได้ {mins} นาที</p>
      {sent.demoCode && (
        <p className="demo-code" role="note">เว็บทดลอง: ไม่ได้ส่งอีเมลจริง รหัสของคุณคือ <b>{sent.demoCode}</b></p>
      )}
      <label htmlFor="au-otp">รหัสยืนยัน 6 หลัก</label>
      <input ref={inputRef} className="input otp" id="au-otp" type="text" inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="______"
        value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} />
      <p className="err" role="alert">{localErr || err || sent.notice}</p>
      <Btn className="btn primary wide" onClick={submit} disabled={busy}>{busy ? "กำลังตรวจรหัส..." : submitLabel}</Btn>
      <div className="row" style={{ justifyContent: "space-between" }}>
        {back}
        <Btn className="btn link" onClick={resend} disabled={busy || wait > 0}>{wait > 0 ? `ส่งใหม่ได้ใน ${wait} วินาที` : "ส่งรหัสอีกครั้ง"}</Btn>
      </div>
      {backHint && <p className="muted small" style={{ margin: 0 }}>{backHint}</p>}
    </div>
  );
}

/** โหมด link: ส่งลิงก์ไปอีเมลแล้ว รอผู้ใช้กดลิงก์ (เว็บจะเข้าสู่ระบบเองเมื่อกลับมา) */
function LinkStep({ email, sent, back, err, busy, signup, onResend }) {
  const wait = useCountdown(sent.resendAt);
  return (
    <div className="auth">
      <p style={{ margin: "0 0 4px" }}><b>เปิดอีเมลเพื่อยืนยัน</b></p>
      <p role="status">ส่งลิงก์ยืนยันไปที่ <b className="em">{email}</b> แล้ว เปิดอีเมลแล้วกดลิงก์เพื่อยืนยันและเข้าสู่ระบบ</p>
      <p className="muted small">ไม่เห็นอีเมล ลองดูในโฟลเดอร์จดหมายขยะ{signup ? " ข้อมูลที่กรอกไว้จะถูกบันทึกเมื่อกดลิงก์บนเครื่องนี้" : ""}</p>
      <p className="err" role="alert">{err}</p>
      <div className="row" style={{ justifyContent: "space-between" }}>
        {back}
        <Btn className="btn link" onClick={onResend} disabled={busy || wait > 0}>{wait > 0 ? `ส่งใหม่ได้ใน ${wait} วินาที` : "ส่งลิงก์อีกครั้ง"}</Btn>
      </div>
      <p className="muted small" style={{ margin: 0 }}>{signup ? "ย้อนกลับเพื่อแก้อีเมลหรือข้อมูลได้ ข้อมูลที่กรอกไว้ยังอยู่" : "ย้อนกลับเพื่อแก้อีเมลได้"}</p>
    </div>
  );
}

function SignUp({ byLink, form, setForm, showEmail, setShowEmail, google, back, busy, err, setErr, onSubmit }) {
  const d = form, setD = setForm, ok = d.agree;
  const refs = { email: useRef(null), first: useRef(null), phone: useRef(null), birth: useRef(null), ok: useRef(null) };
  useEffect(() => {
    if (!showEmail) return;
    const r = d.email ? refs.first : refs.email;
    r.current && r.current.focus();
  }, [showEmail]); // eslint-disable-line react-hooks/exhaustive-deps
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
    const b = validateBirth(d.birth);
    if (b) return bad(b, refs.birth);
    if (!ok) return bad("กรุณายอมรับเงื่อนไขก่อน", refs.ok);
    onSubmit({ email: em, first: d.first.trim(), last: d.last.trim(), nick: d.nick.trim(), phone: ph, birth: d.birth, agree: true });
  };
  return (
    <div className="auth">
      <p style={{ margin: "0 0 6px" }}><b>สมัครสมาชิก</b></p>
      {google}
      <p className="muted small auth-hint">แนะนำ: กดครั้งเดียวก็สมัครเสร็จ ไม่ต้องกรอกฟอร์ม</p>
      <div className="or"><span>หรือสมัครด้วยอีเมล</span></div>
      {!showEmail ? (
        <Btn className="btn wide" onClick={() => setShowEmail(true)} aria-expanded="false" aria-controls="au-email-form">สมัครด้วยอีเมลแทน</Btn>
      ) : (
        <div id="au-email-form">
          <div><label htmlFor="au-semail">อีเมล</label>
            <input ref={refs.email} className="input" id="au-semail" type="email" autoComplete="email" placeholder="name@example.com" value={d.email} onChange={e => setD({ ...d, email: e.target.value })} /></div>
          <div className="co-grid">
            {f("first", "ชื่อ", "text", true, "", "given-name")}
            {f("last", "นามสกุล", "text", true, "", "family-name")}
            {f("nick", "ชื่อเล่น (ใช้แสดงในเว็บ)", "text", false, "", "nickname")}
            {f("phone", "เบอร์โทร", "tel", true, "08x-xxx-xxxx", "tel")}
          </div>
          <div>
            <label htmlFor="au-birth">วันเดือนปีเกิด</label>
            <input ref={refs.birth} className="input" id="au-birth" type="date" min="1900-01-01" max={localToday()} autoComplete="bday" value={d.birth}
              onChange={e => setD({ ...d, birth: e.target.value })} aria-describedby="au-birth-h" />
            <p className="muted small" id="au-birth-h" style={{ margin: "4px 0 0" }}>ใช้ปี ค.ศ. เช่น 1995 ใช้หาไพ่ตัวแทนและราศีของคุณ</p>
          </div>
          <label className="co-check" htmlFor="au-ok">
            <input ref={refs.ok} type="checkbox" id="au-ok" checked={ok} onChange={e => setD({ ...d, agree: e.target.checked })} />
            <span>ยอมรับเงื่อนไขการใช้บริการ และยินยอมให้เก็บข้อมูลตามนโยบายความเป็นส่วนตัว</span>
          </label>
          <p className="err" role="alert">{err}</p>
          <Btn className="btn wide" onClick={submit} disabled={busy}>{busy ? "กำลังส่ง..." : byLink ? "ถัดไป: รับลิงก์ยืนยันทางอีเมล" : "ถัดไป: รับรหัสยืนยันทางอีเมล"}</Btn>
          <p className="muted small" style={{ margin: "6px 0 0" }}>ขั้นที่ 1 จาก 2 · บัญชีจะใช้งานได้หลังยืนยันอีเมลแล้วเท่านั้น</p>
        </div>
      )}
      {!showEmail && <p className="err" role="alert">{err}</p>}
      {back}
    </div>
  );
}
