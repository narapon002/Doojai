import { SPREAD_INFO, byId, fmtDate } from "@core";
import { useApp } from "../AppContext.jsx";
import { CardFace, CardBack } from "./Card.jsx";

export function SummaryBody({ sum, question, sigLabel }) {
  return (
    <>
      <div className="panel verdict">
        {question && <p className="k">คำถาม: {question}</p>}
        <p className="k" style={{ margin: 0 }}>ภาพรวมจากไพ่</p>
        <h2>{sum.title}</h2>
        <p className="answer">{sum.lead}</p>
        <div className="chips">
          {sum.chips.map(c => <span key={c} className="chip">{c}</span>)}
          {sigLabel && <span className="chip">ไพ่ตัวแทน: {sigLabel}</span>}
        </div>
      </div>
      {sum.notes.length > 0 && (
        <div className="panel key"><h3>ประเด็นสำคัญ</h3>
          <ul style={{ margin: 0, paddingLeft: 20 }}>{sum.notes.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
      )}
      <div className="panel"><h3>ความหมายทีละตำแหน่ง</h3>
        <ol className="plist" style={{ marginTop: 10 }}>
          {sum.positions.map((p, i) => {
            const c = p.id ? byId(p.id) : null;
            const rev = p.orient === "กลับหัว";
            return (
              <li key={i} className="pitem">
                {c ? <CardFace card={c} rev={p.rev} /> : <CardBack label={String(i + 1)} />}
                <div>
                  <span className="pq">{i + 1}. {p.label}</span>
                  <h3>{p.name} <span className={"badge " + (rev ? "rev" : "up")}>{p.orient}</span></h3>
                  <p style={{ margin: "4px 0" }}>{p.text}</p>
                  {p.rune && !rev && <p className="note">{p.rune}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

export function HistoryItem({ e }) {
  const { setNav, go } = useApp();
  return (
    <button className="hitem" type="button" onClick={() => go("detail", { detailId: e.id })}>
      <span>
        <b>{e.question || (e.sig ? `เซลติกครอส · ไพ่ตัวแทน ${e.sig}` : "(ไม่ได้ระบุคำถาม)")}</b>
        <span className="muted small">{SPREAD_INFO[e.spread].name} · {fmtDate(e.at)}{e.title ? ` · ${e.title}` : ""}</span>
      </span>
      <span className="gold" aria-hidden="true">→</span>
    </button>
  );
}
