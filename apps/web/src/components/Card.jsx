import { useState } from "react";
import { GROUP_TH, RANK_SHORT, SUIT_SYM } from "@core";
import { asset } from "../AppContext.jsx";

// จำไว้ว่าภาพใบไหนโหลดไม่ได้ จะได้แสดงสัญลักษณ์รูนแทนทันทีครั้งต่อไป
const broken = new Set();
let backBroken = false;

function Emblem({ c }) {
  if (c.group === "major") return <div className="emb" aria-hidden="true">{c.rune || <span className="rk" style={{ fontSize: 26 }}>{c.roman}</span>}</div>;
  const r = c.id.split("-")[1];
  return <div aria-hidden="true"><div className="suit">{SUIT_SYM[c.group]}</div><div className="rk">{RANK_SHORT[r] || r}</div></div>;
}

export function CardFace({ card: c, rev = false, anim = false, pos = null }) {
  const [ok, setOk] = useState(!broken.has(c.id));
  const cls = "card face" + (rev ? " rev" : "") + (anim ? " anim" : "") + (ok ? " art" : "");
  return (
    <div className={cls} role="img" aria-label={`${c.th}${rev ? " กลับหัว" : ""}`}>
      {pos != null && <span className="pos">{pos}</span>}
      {ok ? (
        <img className="art-svg" src={asset(`cards/${c.id}.svg`)} alt="" draggable="false" onError={() => { broken.add(c.id); setOk(false); }} />
      ) : (
        <>
          <span className="grp">{GROUP_TH[c.group]}</span>
          <Emblem c={c} />
          <div className="nm">{c.th}</div>
          <div className="en">{c.en}</div>
        </>
      )}
      {rev && <span className="rv">กลับหัว</span>}
    </div>
  );
}

export function CardBack({ pos = null, label = null }) {
  const [ok, setOk] = useState(!backBroken);
  if (label != null) return <div className="card back">{label}</div>;
  return (
    <div className={"card back" + (ok ? " art" : "")} aria-hidden="true">
      {ok ? <img className="art-svg" src={asset("cards/back.svg")} alt="" draggable="false" onError={() => { backBroken = true; setOk(false); }} /> : "ᛟ"}
      {pos != null && <span className="pos">{pos}</span>}
    </div>
  );
}
