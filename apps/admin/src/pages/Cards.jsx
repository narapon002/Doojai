import { useState } from "react";
import { CARDS, DB, GROUP_TH, asset, backImgOf, card, cardImg, curDeck, fmtDate, pickImage, save, toast, today, uid, useDB } from "../store.js";
import { Actions, Btn, Empty, Err, Field, PageTop, Switch, useUI } from "../ui.jsx";

function useDeckOpen() {
  const { confirm } = useUI();
  return d => {
    if (d.active) { toast("ต้องมีชุดไพ่เปิดใช้อย่างน้อย 1 ชุด ให้เปิดชุดอื่นแทน"); return; }
    confirm(`เปิดใช้ "${d.name}" บนเว็บ? ชุดที่เปิดอยู่ตอนนี้จะถูกปิด`, () => { DB.decks.forEach(x => (x.active = x === d)); save(`เปิดใช้ชุดไพ่ ${d.name}`); toast(`เปิดใช้ "${d.name}" แล้ว`); }, "เปิดใช้");
  };
}

function NameForm({ close, cur, onOk }) {
  const [v, setV] = useState(cur), [err, setErr] = useState("");
  return (
    <>
      <Field label="ชื่อ" id="nm-in"><input className="input" id="nm-in" maxLength={60} value={v} onChange={e => setV(e.target.value)} /></Field>
      <Err>{err}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={() => { if (!v.trim()) { setErr("ใส่ชื่อก่อน"); return; } close(); onOk(v.trim()); }}>บันทึก</Btn></Actions>
    </>
  );
}
function NewDeckForm({ close }) {
  const { go } = useUI();
  const [name, setName] = useState(""), [from, setFrom] = useState(""), [err, setErr] = useState("");
  const create = () => {
    const n = name.trim(); if (!n) { setErr("ใส่ชื่อชุดไพ่"); return; }
    const src = DB.decks.find(x => x.id === from), cards = {};
    if (src) Object.entries(src.cards).forEach(([k, v]) => { const { img, ...txt } = v; if (Object.keys(txt).length) cards[k] = txt; });
    const d = { id: uid("d-"), name: n, base: false, active: false, created: today(), cards };
    DB.decks.push(d); DB.deckSel = d.id;
    if (save(`สร้างชุดไพ่ ${n}`)) { close(); toast("สร้างชุดไพ่แล้ว"); go("cards", { deck: d.id }); }
  };
  return (
    <>
      <Field label="ชื่อชุดไพ่" id="nd-n"><input className="input" id="nd-n" maxLength={60} placeholder="เช่น ไพ่รูนทาโร่ · ฉบับกระจกสี" value={name} onChange={e => setName(e.target.value)} /></Field>
      <Field label="ความหมายและชื่อไพ่" id="nd-f">
        <select className="input" id="nd-f" value={from} onChange={e => setFrom(e.target.value)}>
          <option value="">เริ่มจากข้อมูลตั้งต้น</option>{DB.decks.map(x => <option key={x.id} value={x.id}>คัดลอกข้อความจาก {x.name}</option>)}
        </select>
      </Field>
      <p className="note">ชุดใหม่เริ่มแบบปิดอยู่ ภาพหน้าไพ่ใช้ภาพตั้งต้นจนกว่าจะอัปโหลดภาพของชุดนี้</p>
      <Err>{err}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={create}>สร้าง</Btn></Actions>
    </>
  );
}

function DeckList() {
  const { go, open, confirm } = useUI();
  const openDeck = useDeckOpen();
  return (
    <>
      <PageTop title="ชุดไพ่" sub="เปิดหรือปิดชุดไพ่ที่ใช้บนเว็บ กดแก้ไขเพื่อเปลี่ยนภาพ ชื่อ และความหมายของไพ่ในชุดนั้น"><Btn className="btn primary" onClick={() => open("สร้างชุดไพ่ใหม่", NewDeckForm)}>+ สร้างชุดไพ่ใหม่</Btn></PageTop>
      <div className="decks">
        {DB.decks.map(d => {
          const edited = Object.keys(d.cards).length, imgs = Object.values(d.cards).filter(c => c.img).length;
          return (
            <div key={d.id} className={"panel deck" + (d.active ? " live" : "")}>
              <div className="fan" aria-hidden="true">{["m1", "m0", "m2"].map(id => <img key={id} src={cardImg(id, d)} alt="" />)}</div>
              <h3 style={{ margin: "12px 0 2px" }}>{d.name}</h3>
              <p className="muted small" style={{ margin: "0 0 10px" }}>สร้างเมื่อ {fmtDate(d.created)} · แก้ข้อความ {edited} ใบ · ภาพใหม่ {imgs}/78 ใบ</p>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <Switch on={d.active} label={`เปิดใช้ชุด ${d.name}`} onToggle={() => openDeck(d)} />
                <div className="row">
                  <Btn className="btn primary sm" onClick={() => { DB.deckSel = d.id; save(); go("cards", { deck: d.id }); }}>แก้ไขชุดนี้</Btn>
                  <Btn className="btn sm" onClick={() => open("เปลี่ยนชื่อชุดไพ่", p => <NameForm {...p} cur={d.name} onOk={n => { d.name = n; save(`เปลี่ยนชื่อชุดไพ่เป็น ${n}`); }} />)}>เปลี่ยนชื่อ</Btn>
                  {!d.base && !d.active && <Btn className="btn sm danger" onClick={() => confirm(`ลบชุดไพ่ "${d.name}" และภาพทั้งหมดในชุด?`, () => { DB.decks = DB.decks.filter(x => x !== d); if (DB.deckSel === d.id) DB.deckSel = DB.decks[0].id; save(`ลบชุดไพ่ ${d.name}`); }, "ลบ")}>ลบ</Btn>}
                </div>
              </div>
            </div>
          );
        })}
        <button type="button" className="panel deck add" onClick={() => open("สร้างชุดไพ่ใหม่", NewDeckForm)}><span style={{ fontSize: 34, color: "var(--gold)" }}>+</span><span>สร้างชุดไพ่ใหม่</span></button>
      </div>
      <p className="note" style={{ marginTop: 14 }}>เว็บใช้ได้ทีละ 1 ชุด ชุดที่ปิดอยู่แก้ไขเตรียมไว้ได้ก่อนเปิดใช้</p>
    </>
  );
}

function CardEditor({ c }) {
  const { confirm } = useUI();
  const deck = curDeck();
  const [d, setD] = useState({ th: c.th, en: c.en, up: c.up, rev: c.rev, extraTitle: c.extraTitle, extraText: c.extraText, img: (deck.cards[c.id] || {}).img || null });
  const [err, setErr] = useState("");
  const inp = (k, ta) => ta
    ? <textarea className="input" id={"f-" + k} value={d[k]} onChange={e => setD({ ...d, [k]: e.target.value })} />
    : <input className="input" id={"f-" + k} value={d[k]} onChange={e => setD({ ...d, [k]: e.target.value })} />;
  const doSave = () => {
    if (!d.th.trim() || !d.up.trim() || !d.rev.trim()) { setErr("ชื่อไทย ความหมายหงาย และกลับหัว ต้องไม่ว่าง"); return; }
    const base = CARDS.find(x => x.id === c.id), o = {};
    for (const k of ["th", "en", "up", "rev"]) if (d[k].trim() !== base[k]) o[k] = d[k].trim();
    if (d.extraTitle.trim() !== (base.runeName ? `รูน ${base.runeName}` : "")) o.extraTitle = d.extraTitle.trim();
    if (d.extraText.trim() !== (base.runeMean || "")) o.extraText = d.extraText.trim();
    if (d.img) o.img = d.img;
    if (Object.keys(o).length) deck.cards[c.id] = o; else delete deck.cards[c.id];
    setErr("");
    if (save(`แก้ไขไพ่ ${c.id} (${d.th.trim()}) ในชุด ${deck.name}`)) toast("บันทึกแล้ว");
  };
  return (
    <div className="panel">
      <h2>{(c.roman ? c.roman + " · " : "") + c.th.split(" (")[0]}</h2>
      <p className="muted small" style={{ marginTop: -6 }}>{GROUP_TH[c.group]} · ชุด "{deck.name}"</p>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, margin: "10px 0" }}>
        <img className="preview" src={d.img || asset(`cards/${c.id}.svg`)} alt={`ภาพไพ่ ${c.th}`} />
        <div className="row"><Btn onClick={() => pickImage(600, url => setD(x => ({ ...x, img: url })))}>อัปโหลดภาพหน้าไพ่</Btn><Btn className="btn link" onClick={() => setD({ ...d, img: null })}>ใช้ภาพตั้งต้น</Btn></div>
        <p className="muted small" style={{ margin: 0 }}>แนะนำสัดส่วน 3:5 เช่น 600×1000 px</p>
      </div>
      <Field label="ชื่อไพ่ (ไทย)" id="f-th">{inp("th")}</Field>
      <Field label="ชื่อไพ่ (อังกฤษ)" id="f-en">{inp("en")}</Field>
      <Field label="ความหมายแบบหงาย" id="f-up">{inp("up", true)}</Field>
      <Field label="ความหมายแบบกลับหัว" id="f-rev">{inp("rev", true)}</Field>
      <Field label="ชื่อความหมายเสริม" id="f-extraTitle">{inp("extraTitle")}</Field>
      <Field label="ความหมายเสริม" id="f-extraText">{inp("extraText", true)}</Field>
      <p className="note">{DB.extraOnlyUpright ? "ความหมายเสริมแสดงเฉพาะตอนไพ่หงาย (เปลี่ยนได้ในตั้งค่า)" : "ความหมายเสริมแสดงทั้งไพ่หงายและกลับหัว"}</p>
      <Err>{err}</Err>
      <div className="row" style={{ justifyContent: "space-between", marginTop: 12 }}>
        {c._edited ? <Btn className="btn danger" onClick={() => confirm(`คืนค่าไพ่ "${c.th}" ในชุดนี้กลับเป็นข้อมูลตั้งต้น?`, () => { delete deck.cards[c.id]; save(`คืนค่าไพ่ ${c.id} ในชุด ${deck.name}`); toast("คืนค่าแล้ว"); }, "คืนค่า")}>คืนค่าตั้งต้นทั้งใบ</Btn> : <span />}
        <Btn className="btn primary" onClick={doSave}>บันทึก</Btn>
      </div>
    </div>
  );
}

export function CardsPage() {
  useDB();
  const { state, setState, go } = useUI();
  const openDeck = useDeckOpen();
  if (!state.deck || !DB.decks.find(d => d.id === state.deck)) return <DeckList />;
  DB.deckSel = state.deck;
  const deck = curDeck();
  const q = state.q || "", g = state.g || "all";
  const list = CARDS.filter(c => (g === "all" || c.group === g) && (!q || (card(c.id).th + c.en).toLowerCase().includes(q.toLowerCase())));
  const sel = state.sel ? card(state.sel) : null;
  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}><Btn className="btn link" onClick={() => go("cards")}>← ชุดไพ่ทั้งหมด</Btn></div>
      <PageTop title={deck.name} sub="แก้ภาพหน้าไพ่ ชื่อ ความหมายหงาย กลับหัว และความหมายเสริม ของชุดนี้"><Switch on={deck.active} label={`เปิดใช้ชุด ${deck.name}`} onToggle={() => openDeck(deck)} /></PageTop>
      <div className="split">
        <div className="panel">
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="grow"><input className="input" type="search" placeholder="ค้นหาชื่อไพ่" aria-label="ค้นหาชื่อไพ่" value={q} onChange={e => setState({ q: e.target.value })} /></div>
            <select className="input" aria-label="หมวดไพ่" style={{ width: "auto" }} value={g} onChange={e => setState({ g: e.target.value })}>
              <option value="all">ทุกหมวด</option>{Object.entries(GROUP_TH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {list.length ? (
            <div className="cards">
              {list.map(c => { const cc = card(c.id); return (
                <button key={c.id} type="button" className="cardbtn" aria-current={state.sel === c.id ? "true" : undefined} onClick={() => setState({ sel: c.id })}>
                  <img src={cardImg(c.id)} alt="" loading="lazy" /><span>{cc.th.split(" (")[0]}</span>{cc._edited && <span className="ed">แก้ไขแล้ว</span>}
                </button>); })}
            </div>
          ) : <Empty>ไม่พบไพ่ที่ค้นหา</Empty>}
        </div>
        {sel ? <CardEditor key={deck.id + sel.id} c={sel} /> : <div className="panel empty">เลือกไพ่ทางซ้ายเพื่อแก้ไข</div>}
      </div>
    </>
  );
}

function BackForm({ close, b }) {
  const [d, setD] = useState(b ? { name: b.name, img: b.img } : { name: "", img: null }), [err, setErr] = useState("");
  const doSave = () => {
    if (!d.name.trim()) { setErr("ใส่ชื่อแบบหลังไพ่"); return; }
    if (!b && !d.img) { setErr("อัปโหลดภาพหลังไพ่ก่อน"); return; }
    if (b) { b.name = d.name.trim(); b.img = d.img; } else DB.backs.push({ id: uid("bk-"), name: d.name.trim(), img: d.img, active: false, created: today() });
    if (save(`${b ? "แก้ไข" : "เพิ่ม"}หลังไพ่ ${d.name.trim()}`)) { close(); toast("บันทึกแล้ว"); }
  };
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        <img className="preview" src={d.img || asset("cards/back.svg")} alt="ตัวอย่างหลังไพ่" />
        <div className="row"><Btn onClick={() => pickImage(600, url => setD(x => ({ ...x, img: url })))}>อัปโหลดภาพ</Btn>{(d.img || b) && <Btn className="btn link" onClick={() => setD({ ...d, img: null })}>ใช้ภาพตั้งต้น</Btn>}</div>
        <p className="muted small" style={{ margin: 0 }}>แนะนำสัดส่วน 3:5 เช่น 600×1000 px</p>
      </div>
      <Field label="ชื่อแบบหลังไพ่" id="bk-n"><input className="input" id="bk-n" maxLength={60} value={d.name} onChange={e => setD({ ...d, name: e.target.value })} /></Field>
      <Err>{err}</Err>
      <Actions><Btn onClick={close}>ยกเลิก</Btn><Btn className="btn primary" onClick={doSave}>บันทึก</Btn></Actions>
    </>
  );
}

export function BackPage() {
  useDB();
  const { open, confirm } = useUI();
  return (
    <>
      <PageTop title="หลังไพ่" sub="สร้างได้หลายแบบ เว็บใช้ได้ทีละ 1 แบบกับไพ่ทุกใบ"><Btn className="btn primary" onClick={() => open("เพิ่มหลังไพ่แบบใหม่", p => <BackForm {...p} />)}>+ เพิ่มหลังไพ่แบบใหม่</Btn></PageTop>
      <p className="note" style={{ marginBottom: 14 }}>หลังไพ่ควรสมมาตรบนล่าง ถ้ากลับหัวแล้วหน้าตาต่างกัน ผู้ใช้จะเดาได้ว่าใบไหนกลับหัวตอนเลือกไพ่</p>
      <div className="cards" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))" }}>
        {DB.backs.map(b => (
          <div key={b.id} className="panel" style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
            <img src={backImgOf(b)} alt={`หลังไพ่ ${b.name}`} style={{ width: 130, aspectRatio: "3/5", objectFit: "cover", borderRadius: 10, border: "1px solid var(--line)" }} />
            <b style={{ textAlign: "center" }}>{b.name}</b>
            <Switch on={b.active} label={`เปิดใช้หลังไพ่ ${b.name}`} onToggle={() => { if (b.active) { toast("ต้องมีหลังไพ่เปิดใช้ 1 แบบ ให้เปิดแบบอื่นแทน"); return; } DB.backs.forEach(x => (x.active = x === b)); save(`เปิดใช้หลังไพ่ ${b.name}`); toast("เปิดใช้แล้ว"); }} />
            <div className="row" style={{ justifyContent: "center" }}>
              <Btn className="btn sm" onClick={() => open("แก้ไขหลังไพ่", p => <BackForm {...p} b={b} />)}>แก้ไข</Btn>
              {!b.active && DB.backs.length > 1 && <Btn className="btn sm danger" onClick={() => confirm(`ลบหลังไพ่ "${b.name}"?`, () => { DB.backs = DB.backs.filter(x => x !== b); save(`ลบหลังไพ่ ${b.name}`); }, "ลบ")}>ลบ</Btn>}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
