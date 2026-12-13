import { fmtDate } from "@core";
import { useApp, api } from "../AppContext.jsx";
import { Btn, ConfirmButton } from "../components/Common.jsx";
import AuthBox from "../components/AuthBox.jsx";

function Packs() {
  const { ent, credit, go } = useApp();
  return (
    <div style={{ marginTop: 12, borderTop: "1px solid var(--line)", paddingTop: 12 }}>
      <h3>แพ็กเกจของฉัน</h3>
      <p>สิทธิ์คงเหลือ: ไพ่ 4 ใบ {credit("four")} ครั้ง · เซลติกครอส {credit("celtic")} ครั้ง</p>
      {ent.packs.length ? (
        <ul className="small muted" style={{ paddingLeft: 18 }}>
          {ent.packs.slice().reverse().map(k => (
            <li key={k.id}>
              {k.name} · {k.revoked ? "ยกเลิกแล้ว" : new Date(k.expire) <= new Date() ? "หมดอายุแล้ว" : "ใช้ได้ถึง " + fmtDate(k.expire)} · {[k.four ? `ไพ่ 4 ใบเหลือ ${k.four - k.usedFour} จาก ${k.four} ครั้ง` : "", k.celtic ? `เซลติกครอสเหลือ ${k.celtic - k.usedCeltic} จาก ${k.celtic} ครั้ง` : ""].filter(Boolean).join(", ")}
            </li>
          ))}
        </ul>
      ) : <p className="small muted">ยังไม่มีแพ็กเกจ</p>}
      {ent.payments.length > 0 && (
        <details><summary className="small">ประวัติการชำระเงิน ({ent.payments.length})</summary>
          <ul className="small muted" style={{ paddingLeft: 18 }}>
            {ent.payments.map(p => <li key={p.id}>{fmtDate(p.date)} · {p.name} · {p.amount} บาท{p.code ? ` (โค้ด ${p.code})` : ""} · {p.method}{p.status === "refunded" ? " · คืนเงินแล้ว" : ""}</li>)}
          </ul>
        </details>
      )}
      <Btn onClick={() => go("promo")}>ดูโปรโมชั่นและราคา</Btn>
    </div>
  );
}

export default function Account() {
  const { user, history, setHistory, nav, setNav, go, logout, toast, afterLogin } = useApp();
  if (!user) {
    const tab = nav.acctTab;
    return (
      <>
        <h2>บัญชี</h2>
        <div className="panel" style={{ maxWidth: 480 }}>
          <div className="seg" role="group" aria-label="เข้าสู่ระบบหรือสมัครสมาชิก" style={{ marginBottom: 14 }}>
            {[["login", "เข้าสู่ระบบ"], ["signup", "สมัครสมาชิก"]].map(([k, t]) => (
              <button key={k} type="button" aria-pressed={tab === k ? "true" : "false"} onClick={() => setNav({ acctTab: k })}>{t}</button>
            ))}
          </div>
          {tab === "login"
            ? <AuthBox key="login" onDone={afterLogin} intro="ใช้บัญชี Google หรืออีเมลที่สมัครไว้ เพื่อดูสิทธิ์ที่ซื้อและประวัติการดูดวง" />
            : <AuthBox key="signup" onDone={afterLogin} startMode="signup" />}
        </div>
      </>
    );
  }
  const clearAll = async () => {
    try { await api.readings.clear(user); setHistory([]); toast("ลบประวัติทั้งหมดแล้ว"); } catch (e) { toast(e.message); }
  };
  return (
    <>
      <h2>บัญชี</h2>
      <div className="panel" style={{ maxWidth: 480 }}>
        <h3>สวัสดี {user.name}</h3>
        <p className="small muted" style={{ marginTop: -6 }}>{user.email} · {user.provider === "google" ? "เข้าสู่ระบบด้วย Google" : "เข้าสู่ระบบด้วยอีเมล"}</p>
        <p className="muted">บันทึกผลไว้ {history.length} รายการ</p>
        <Packs />
        <div className="row" style={{ marginTop: 10 }}><Btn onClick={() => go("history", { histFilter: "all" })}>ดูประวัติ</Btn><Btn className="btn ghost" onClick={logout}>ออกจากระบบ</Btn></div>
        <div style={{ marginTop: 16, borderTop: "1px solid var(--line)", paddingTop: 14 }}>
          <ConfirmButton label="ลบประวัติทั้งหมด" onConfirm={clearAll} />
        </div>
      </div>
    </>
  );
}
