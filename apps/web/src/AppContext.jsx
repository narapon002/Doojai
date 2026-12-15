import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  CARDS, PHASES, SPREAD_INFO, byId, createApi, creditsOf, newDeckOrder, store, summarize, significatorOf, uid, DEFAULT_PRODUCTS
} from "@core";

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);
let apiInit, apiErr = null;
try { apiInit = createApi(import.meta.env); } catch (e) { apiErr = e.message; }
/** ชั้นข้อมูลที่เลือกตาม VITE_DATA_SOURCE (ถ้าตั้งค่าผิดจะไม่ถอยไปโหมดทดลองเอง เพื่อไม่ให้เว็บจริงรับเงินปลอม) */
export const api = apiInit;
export const apiError = apiErr;
/** จำว่าต้องทำอะไรต่อหลังกลับจากหน้า Google หรือลิงก์ยืนยันอีเมล (โหมด supabase) อายุ 15 นาที
 *  ใช้ localStorage เพราะลิงก์ในอีเมลมักเปิดในแท็บใหม่ */
export const AFTER_OAUTH_KEY = "doojai_after_oauth";
export const asset = p => import.meta.env.BASE_URL + p;

/* ---------- การดูดวงที่ทำค้าง (เก็บในเครื่อง ผูกกับเจ้าของบัญชี) ---------- */
function loadSession() {
  const o = store.get("tarot_session", null);
  // ข้อมูลรุ่นเก่าที่ไม่มีเจ้าของ/รหัสการดู ทิ้งไป เพื่อไม่ให้คนอื่นดูต่อได้
  if (!o || !o.spread || !SPREAD_INFO[o.spread] || !o.owner || !o.id) { if (o) store.del("tarot_session"); return null; }
  try {
    if (o.drawn) o.drawn = o.drawn.map(d => ({ id: d.id, rev: d.rev, open: d.open }));
    if (o.drawn && o.drawn.some(d => !byId(d.id))) return null;
    // ยังไม่ได้หักสิทธิ์ แต่อยู่ในขั้นเปิดไพ่/สรุป (ข้อมูลไม่ครบ) ให้กลับไปขั้นเลือกไพ่
    if ((o.phase === "revealing" || o.phase === "summary") && (!o.paid || !o.drawn)) return { ...o, phase: "picking", drawn: null, justOpened: -1 };
    return { ...o, justOpened: -1 };
  } catch (e) { return null; }
}
/** ไพ่ที่จั่วแล้วพร้อมข้อมูลไพ่ */
export const drawnCards = s => (s && s.drawn ? s.drawn.map(d => ({ ...d, card: byId(d.id) })) : null);
export const sigOf = s => (s && s.birth ? significatorOf(s.birth) : null);

const FREE_KEY = "tarot_free1";
export const freeLeftMs = () => { const t = store.get(FREE_KEY, null); return typeof t === "number" ? Math.max(0, t + 864e5 - Date.now()) : 0; };
export const markFreeUsed = () => store.set(FREE_KEY, Date.now());

/**
 * ลิงก์ยืนยันอีเมล/ล็อกอินที่หมดอายุหรือผิด: Supabase ส่ง error กลับมาใน hash หรือ query
 * อ่านแล้วแปลเป็นข้อความไทย และล้าง URL ทิ้ง
 */
function takeAuthUrlError() {
  try {
    const h = new URLSearchParams(window.location.hash.replace(/^#/, "")), q = new URLSearchParams(window.location.search);
    const code = h.get("error_code") || q.get("error_code"), err = h.get("error") || q.get("error");
    if (!code && !err) return null;
    window.history.replaceState(null, "", window.location.origin + window.location.pathname);
    if (code === "otp_expired") return "ลิงก์ยืนยันหมดอายุหรือถูกใช้ไปแล้ว กรุณาขอลิงก์ใหม่จากหน้าบัญชี";
    if (err === "access_denied") return "ยืนยันอีเมลไม่สำเร็จ ลิงก์อาจไม่ถูกต้อง กรุณาขอลิงก์ใหม่";
    return "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
  } catch (e) { return null; }
}

export function AppProvider({ children }) {
  const [view, setView] = useState("home");
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [history, setHistory] = useState([]);
  const [ent, setEnt] = useState({ packs: [], payments: [] });
  const [products, setProducts] = useState(DEFAULT_PRODUCTS);
  const [session, setSessionState] = useState(loadSession);
  const [free, setFree] = useState(null);
  const [overlay, setOverlay] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [live, setLive] = useState("");
  const [authNotice, setAuthNotice] = useState(takeAuthUrlError);
  const [shuffling, setShuffling] = useState(null);
  const [nav, setNavState] = useState({
    pendingStart: null, promoNotice: null, returnTo: null,
    heartTab: "journal", heartCtx: null, heartResult: null,
    histFilter: "all", histQuery: "", detailId: null, acctTab: "login"
  });
  const setNav = useCallback(p => setNavState(s => ({ ...s, ...(typeof p === "function" ? p(s) : p) })), []);
  const toastTimer = useRef(null);
  const overlayReturn = useRef(null);
  const entSeq = useRef(0);      // กันผลโหลดสิทธิ์ที่ช้ากว่ามาเขียนทับผลล่าสุด
  const opening = useRef(false); // กันกด "เปิดไพ่" ซ้ำระหว่างรอหักสิทธิ์

  const toast = useCallback(msg => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2400);
  }, []);

  /* ---------- ข้อมูลผู้ใช้ ---------- */
  /** การดูดวงที่ค้างอยู่ต้องเป็นของผู้ใช้ปัจจุบันเท่านั้น ไม่ใช่ก็ล้างทิ้ง */
  const dropForeignSession = useCallback(u => {
    setSessionState(prev => {
      if (!prev || (u && prev.owner === u.id)) return prev;
      store.del("tarot_session");
      return null;
    });
  }, []);

  const loadUserData = useCallback(async u => {
    const seq = ++entSeq.current;
    dropForeignSession(u);
    if (!u) { setHistory([]); setEnt({ packs: [], payments: [] }); return; }
    try {
      const [h, e] = await Promise.all([api.readings.list(u), api.credits.get(u)]);
      if (seq !== entSeq.current) return;
      setHistory(h.filter(x => SPREAD_INFO[x.spread])); setEnt(e);
    } catch (err) { toast(err.message); }
  }, [toast, dropForeignSession]);

  /** กลับมาจากหน้า Google (โหมด supabase): เปิดหน้าต่างชำระเงิน/หน้าที่ค้างไว้ต่อ */
  const resumeAfterOAuth = useCallback(u => {
    if (!u) return; // อาจยังประมวลผลการล็อกอินจาก URL อยู่ รอ onChange
    let r = null;
    try { r = JSON.parse(localStorage.getItem(AFTER_OAUTH_KEY) || "null"); localStorage.removeItem(AFTER_OAUTH_KEY); } catch (e) { r = null; }
    if (!r || !(Date.now() - r.at < 15 * 60e3)) return;
    if (r.pid) {
      setNavState(s => ({ ...s, pendingStart: r.pendingStart || null, promoNotice: r.promoNotice || null }));
      setView("promo");
      setOverlay({ type: "checkout", pid: r.pid });
    } else if (r.returnTo) setView(r.returnTo);
  }, []);

  useEffect(() => {
    let alive = true;
    api.auth.current().then(u => { if (!alive) return; setUser(u); loadUserData(u); setReady(true); resumeAfterOAuth(u); });
    api.catalog.products().then(p => alive && p.length && setProducts(p)).catch(() => {});
    const off = api.auth.onChange(u => { setUser(u); loadUserData(u); resumeAfterOAuth(u); });
    return () => { alive = false; off && off(); };
  }, [loadUserData, resumeAfterOAuth]);

  const refreshEnt = useCallback(async () => {
    if (!user) return null;
    const seq = ++entSeq.current;
    const e = await api.credits.get(user);
    if (seq === entSeq.current) setEnt(e);
    return e;
  }, [user]);
  const credit = useCallback(spread => (user ? creditsOf(ent.packs, spread) : 0), [user, ent]);

  /* ---------- overlay ---------- */
  const openOverlay = useCallback(node => { overlayReturn.current = document.activeElement; setOverlay(node); }, []);
  const closeOverlay = useCallback(() => {
    setOverlay(null);
    const el = overlayReturn.current; overlayReturn.current = null;
    if (el && document.contains(el)) setTimeout(() => el.focus(), 0);
  }, []);

  /* ---------- เปลี่ยนหน้า ---------- */
  const go = useCallback((v, extra) => {
    setOverlay(null);
    setNavState(s => ({ ...s, ...(v !== "promo" ? { promoNotice: null } : {}), ...(extra || {}) }));
    setView(v);
    window.scrollTo(0, 0);
  }, []);

  /* ---------- session ---------- */
  const setSession = useCallback(up => {
    setSessionState(prev => {
      const next = typeof up === "function" ? up(prev) : up;
      if (!next) store.del("tarot_session");
      else store.set("tarot_session", { ...next, drawn: next.drawn ? next.drawn.map(d => ({ id: d.id, rev: d.rev, open: d.open })) : null });
      return next;
    });
  }, []);
  const patchSession = useCallback(p => setSession(s => (s ? { ...s, ...(typeof p === "function" ? p(s) : p) } : s)), [setSession]);
  const setPhase = useCallback(phase => { patchSession({ phase }); window.scrollTo(0, 0); }, [patchSession]);

  const startReading = useCallback((spread, opt = {}) => {
    const { question = "", birth = null, force = false, phase = null } = opt;
    if (!credit(spread)) {
      go("promo", { pendingStart: { spread, question, birth }, promoNotice: spread });
      return false;
    }
    const busy = session && !session.saved && (session.picked.length > 0 || session.phase === "summary");
    if (busy && !force) { openOverlay({ type: "confirmRestart", spread, opt }); return false; }
    const deck = newDeckOrder();
    setSession({ id: uid("rd"), owner: user.id, spread, question, birth, ...deck, picked: [], phase: phase || PHASES[spread][0], drawn: null, sel: 0, justOpened: -1, saved: false, paid: false, shuffled: false });
    go("reading");
    return true;
  }, [credit, session, go, openOverlay, setSession, user]);

  const startFree = useCallback(mode => {
    setFree(mode === "one"
      ? { mode, step: freeLeftMs() > 0 ? "used" : "question", q: "", ...newDeckOrder(), pick: null, shuffled: false }
      : { mode, step: "birth", birth: { date: "", gender: "" } });
    go("free");
  }, [go]);

  /* ---------- บันทึกผล ---------- */
  const saveReading = useCallback(async (s, { silent } = {}) => {
    if (!user || !s || s.saved) return false;
    const drawn = drawnCards(s), sig = sigOf(s);
    const sum = summarize(drawn, s.spread, s.question);
    const entry = { id: s.id || String(Date.now()), at: new Date().toISOString(), spread: s.spread, question: s.question, sig: sig ? sig.label : null, title: sum.title, lines: sum.lines, positions: sum.positions };
    try {
      const saved = await api.readings.add(user, entry);
      setHistory(h => [saved, ...h.filter(x => x.id !== saved.id)]); // บันทึกซ้ำได้รายการเดิม ไม่แสดงซ้ำ
      if (!silent) toast("บันทึกผลไว้ในประวัติแล้ว");
      return true;
    } catch (e) { toast(e.message); return false; }
  }, [user, toast]);

  /**
   * กดเปิดไพ่: หักสิทธิ์ครั้งเดียวต่อการดู แล้วบันทึกผลอัตโนมัติ
   * - opening กันกดรัว, session.id ส่งเป็น key ให้ชั้นข้อมูลไม่หักซ้ำถ้ารีโหลดแล้วกดใหม่
   * - บันทึก paid ลงเครื่องทันทีหลังหักสิทธิ์ ก่อนรอบันทึกประวัติ
   */
  const confirmPicks = useCallback(async () => {
    const s = session;
    if (!s || opening.current) return;
    if (!user || s.owner !== user.id) { go("account", { returnTo: "reading" }); return; }
    opening.current = true;
    try {
      if (!s.paid) {
        const toPromo = () => go("promo", { pendingStart: { resume: true, spread: s.spread }, promoNotice: s.spread });
        // ไม่ตัดสินจากสิทธิ์บนหน้าจอ: ให้ชั้นข้อมูล/RPC ตัดสินด้วยรหัสการดู (เคยหักแล้ว = ไม่หักซ้ำและเปิดต่อได้)
        try {
          const e = await api.credits.use(user, s.spread, s.id);
          setEnt(e);
          toast(e.already ? "เปิดไพ่ต่อจากครั้งก่อน (หักสิทธิ์ไปแล้ว ไม่หักซ้ำ)"
            : `ใช้สิทธิ์${s.spread === "four" ? "ไพ่ 4 ใบ" : "เซลติกครอส"} 1 ครั้ง เหลือ ${creditsOf(e.packs, s.spread)} ครั้ง · บันทึกผลในประวัติแล้ว`);
        } catch (err) {
          if (err.code === "no_credit") { await refreshEnt(); toPromo(); } else toast(err.message);
          return;
        }
      }
      const drawn = s.drawn || s.picked.map(idx => ({ id: CARDS[idx].id, rev: s.rev[idx], open: false }));
      const next = { ...s, paid: true, drawn, sel: 0, phase: "revealing" };
      setSession(next);
      window.scrollTo(0, 0);
      if (!next.saved && (await saveReading(next, { silent: true }))) setSession(cur => (cur && cur.id === next.id ? { ...cur, saved: true } : cur));
    } finally { opening.current = false; }
  }, [session, go, user, toast, saveReading, setSession, refreshEnt]);

  const logout = useCallback(async () => {
    await api.auth.signOut();
    entSeq.current++;
    setSession(null); // ล้างการดูดวงที่ทำค้าง ไม่ให้คนถัดไปบนเครื่องนี้เห็นหรือดูต่อ
    setUser(null); setHistory([]); setEnt({ packs: [], payments: [] });
    toast("ออกจากระบบแล้ว");
    go("home", { pendingStart: null, returnTo: null, heartCtx: null, heartResult: null, detailId: null, histQuery: "" });
  }, [toast, go, setSession]);

  /** หลังล็อกอินจากหน้าบัญชี: กลับไปหน้าที่ผู้ใช้มาจาก (AuthBox ตั้งค่าผู้ใช้ให้แล้ว) */
  const afterLogin = useCallback(u => {
    toast(`ยินดีต้อนรับ ${u.name}`);
    const back = nav.returnTo;
    setNavState(s => ({ ...s, returnTo: null }));
    go(back || "account");
  }, [toast, go, nav.returnTo]);

  const value = useMemo(() => ({
    api, ready, view, go, user, setUser, history, setHistory, ent, setEnt, refreshEnt, credit, products,
    session, setSession, patchSession, setPhase, startReading, confirmPicks, saveReading,
    free, setFree, startFree, nav, setNav, toast, toastMsg, live, setLive,
    overlay, openOverlay, closeOverlay, shuffling, setShuffling, logout, afterLogin, loadUserData, authNotice, setAuthNotice
  }), [authNotice, ready, view, go, user, history, ent, refreshEnt, credit, products, session, setSession, patchSession, setPhase, startReading, confirmPicks, saveReading,
    free, startFree, nav, setNav, toast, toastMsg, live, overlay, openOverlay, closeOverlay, shuffling, logout, afterLogin, loadUserData]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
