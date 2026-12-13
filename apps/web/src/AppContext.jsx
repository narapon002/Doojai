import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  CARDS, PHASES, SPREAD_INFO, byId, createApi, creditsOf, newDeckOrder, store, summarize, significatorOf, DEFAULT_PRODUCTS
} from "@core";

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);
let apiInit, apiErr = null;
try { apiInit = createApi(import.meta.env); } catch (e) { apiErr = e.message; }
/** ชั้นข้อมูลที่เลือกตาม VITE_DATA_SOURCE (ถ้าตั้งค่าผิดจะไม่ถอยไปโหมดทดลองเอง เพื่อไม่ให้เว็บจริงรับเงินปลอม) */
export const api = apiInit;
export const apiError = apiErr;
export const asset = p => import.meta.env.BASE_URL + p;

/* ---------- การดูดวงที่ทำค้าง (เก็บในเครื่องเสมอ) ---------- */
function loadSession() {
  const o = store.get("tarot_session", null);
  if (!o || !o.spread || !SPREAD_INFO[o.spread]) return null;
  try {
    if (o.drawn) o.drawn = o.drawn.map(d => ({ id: d.id, rev: d.rev, open: d.open }));
    if (o.drawn && o.drawn.some(d => !byId(d.id))) return null;
    return { ...o, justOpened: -1 };
  } catch (e) { return null; }
}
/** ไพ่ที่จั่วแล้วพร้อมข้อมูลไพ่ */
export const drawnCards = s => (s && s.drawn ? s.drawn.map(d => ({ ...d, card: byId(d.id) })) : null);
export const sigOf = s => (s && s.birth ? significatorOf(s.birth) : null);

const FREE_KEY = "tarot_free1";
export const freeLeftMs = () => { const t = store.get(FREE_KEY, null); return typeof t === "number" ? Math.max(0, t + 864e5 - Date.now()) : 0; };
export const markFreeUsed = () => store.set(FREE_KEY, Date.now());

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
  const [shuffling, setShuffling] = useState(null);
  const [nav, setNavState] = useState({
    pendingStart: null, promoNotice: null, returnTo: null,
    heartTab: "journal", heartCtx: null, heartResult: null,
    histFilter: "all", histQuery: "", detailId: null, acctTab: "login"
  });
  const setNav = useCallback(p => setNavState(s => ({ ...s, ...(typeof p === "function" ? p(s) : p) })), []);
  const toastTimer = useRef(null);
  const overlayReturn = useRef(null);

  const toast = useCallback(msg => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2400);
  }, []);

  /* ---------- ข้อมูลผู้ใช้ ---------- */
  const loadUserData = useCallback(async u => {
    if (!u) { setHistory([]); setEnt({ packs: [], payments: [] }); return; }
    try {
      const [h, e] = await Promise.all([api.readings.list(u), api.credits.get(u)]);
      setHistory(h.filter(x => SPREAD_INFO[x.spread])); setEnt(e);
    } catch (err) { toast(err.message); }
  }, [toast]);

  useEffect(() => {
    let alive = true;
    api.auth.current().then(u => { if (!alive) return; setUser(u); loadUserData(u); setReady(true); });
    api.catalog.products().then(p => alive && p.length && setProducts(p)).catch(() => {});
    const off = api.auth.onChange(u => { setUser(u); loadUserData(u); });
    return () => { alive = false; off && off(); };
  }, [loadUserData]);

  const refreshEnt = useCallback(async () => { if (user) setEnt(await api.credits.get(user)); }, [user]);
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
    setSession({ spread, question, birth, ...deck, picked: [], phase: phase || PHASES[spread][0], drawn: null, sel: 0, justOpened: -1, saved: false, paid: false, shuffled: false });
    go("reading");
    return true;
  }, [credit, session, go, openOverlay, setSession]);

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
    const entry = { id: String(Date.now()), at: new Date().toISOString(), spread: s.spread, question: s.question, sig: sig ? sig.label : null, title: sum.title, lines: sum.lines, positions: sum.positions };
    try {
      const saved = await api.readings.add(user, entry);
      setHistory(h => [saved, ...h]);
      if (!silent) toast("บันทึกผลไว้ในประวัติแล้ว");
      return true;
    } catch (e) { toast(e.message); return false; }
  }, [user, toast]);

  /** กดเปิดไพ่: หักสิทธิ์ครั้งเดียวต่อการดู แล้วบันทึกผลอัตโนมัติ */
  const confirmPicks = useCallback(async () => {
    const s = session;
    if (!s) return;
    if (!s.paid) {
      if (!credit(s.spread)) { go("promo", { pendingStart: { resume: true, spread: s.spread }, promoNotice: s.spread }); return; }
      try {
        const e = await api.credits.use(user, s.spread);
        setEnt(e);
        toast(`ใช้สิทธิ์${s.spread === "four" ? "ไพ่ 4 ใบ" : "เซลติกครอส"} 1 ครั้ง เหลือ ${creditsOf(e.packs, s.spread)} ครั้ง · บันทึกผลในประวัติแล้ว`);
      } catch (err) { toast(err.message); return; }
    }
    const drawn = s.picked.map(idx => ({ id: CARDS[idx].id, rev: s.rev[idx], open: false }));
    const next = { ...s, paid: true, drawn, sel: 0, phase: "revealing" };
    const ok = await saveReading(next, { silent: true });
    setSession({ ...next, saved: ok || next.saved });
    window.scrollTo(0, 0);
  }, [session, credit, go, user, toast, saveReading, setSession]);

  const logout = useCallback(async () => {
    await api.auth.signOut();
    setUser(null); setHistory([]); setEnt({ packs: [], payments: [] });
    toast("ออกจากระบบแล้ว"); go("home");
  }, [toast, go]);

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
    overlay, openOverlay, closeOverlay, shuffling, setShuffling, logout, afterLogin, loadUserData
  }), [ready, view, go, user, history, ent, refreshEnt, credit, products, session, setSession, patchSession, setPhase, startReading, confirmPicks, saveReading,
    free, startFree, nav, setNav, toast, toastMsg, live, overlay, openOverlay, closeOverlay, shuffling, logout, afterLogin, loadUserData]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
