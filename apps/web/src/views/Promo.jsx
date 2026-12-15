import { useEffect, useRef } from "react";
import { discountPct, validityLabel } from "@core";
import { useApp, api } from "../AppContext.jsx";
import { Btn } from "../components/Common.jsx";

function PriceCard({ id, tag, hot, name, price, full, per, feats, cta, onClick }) {
  return (
    <div className={"pcard" + (hot ? " hot" : "")} id={id} tabIndex={id ? -1 : undefined}>
      {tag && <span className="ptag">{tag}</span>}
      <h3 style={{ margin: "6px 0 2px" }}>{name}</h3>
      <div className="price"><b>{price}</b>{full && <s className="muted">{full}</s>}{per && <span className="muted small">{per}</span>}</div>
      <ul className="pfeat">{feats.map(f => <li key={f}>{f}</li>)}</ul>
      <Btn className={"btn " + (hot ? "primary" : "") + " wide"} onClick={onClick}>{cta}</Btn>
    </div>
  );
}

export default function Promo() {
  const { nav, user, credit, openOverlay, products } = useApp();
  const note = useRef(null);
  useEffect(() => { if (nav.promoNotice && note.current) note.current.focus(); }, [nav.promoNotice]);
  const buy = pid => openOverlay({ type: "checkout", pid });
  const P = id => products.find(p => p.id === id) || {};
  const baht = n => `${n} บาท`;
  const per = (id, n) => `ตกครั้งละ ${(P(id).price / n).toFixed(2)} บาท`;
  return (
    <>
      <div><h2>โปรโมชั่นและราคา</h2><p className="muted">เลือกแบบที่เหมาะกับคุณ ส่วนพักใจฟรีเสมอ</p></div>
      {nav.promoNotice && (
        <div className="panel paynote" role="status" tabIndex={-1} ref={note}>
          <b>การดู{nav.promoNotice === "four" ? "ไพ่ 4 ใบ" : "เซลติกครอส"}ต้องมีแพ็กเกจก่อน</b>
          <p className="muted" style={{ margin: "4px 0 0" }}>เลือกแพ็กเกจด้านล่าง สมัครและชำระเงินแล้วดูต่อได้ทันที หรือลองไพ่ 1 ใบฟรีก่อนก็ได้</p>
        </div>
      )}
      {user && (credit("four") || credit("celtic")) ? <p className="note small">สิทธิ์คงเหลือของคุณ: ไพ่ 4 ใบ {credit("four")} ครั้ง · เซลติกครอส {credit("celtic")} ครั้ง</p> : null}
      {api.checkout.demo && <p className="note small" role="note">เว็บทดลอง: การชำระเงินเป็นแบบจำลอง ไม่มีการเก็บเงินจริง</p>}
      <h3 className="sec">โปรโมชั่น</h3>
      <div className="pgrid">
        <PriceCard name="ไพ่ 4 ใบ" price={baht(P("p-four-1").price)} per="ต่อครั้ง" feats={["ภาพรวม ความรู้สึก การตอบสนอง และผลหลังเรื่องจบ", "สรุปผลโยงกับคำถาม"]} cta="ซื้อ 1 ครั้ง" onClick={() => buy("p-four-1")} />
        <PriceCard tag={`ลด ${discountPct(P("p-four-5"))}%`} hot name="ไพ่ 4 ใบ · ชุด 5 ครั้ง" price={baht(P("p-four-5").price)} full={baht(P("p-four-5").fullPrice)} per={per("p-four-5", 5)} feats={["ดูไพ่ 4 ใบได้ 5 ครั้ง", `ใช้ได้ภายใน ${validityLabel(P("p-four-5").days)}`, "บันทึกผลไว้ดูย้อนหลังได้"]} cta="ซื้อแพ็กเกจนี้" onClick={() => buy("p-four-5")} />
        <PriceCard name="เซลติกครอส 10 ใบ" price={baht(P("p-cel-1").price)} per="ต่อครั้ง" feats={["อ่านละเอียด 10 ตำแหน่ง", "รวมไพ่ตัวแทนเจ้าชะตา"]} cta="ซื้อ 1 ครั้ง" onClick={() => buy("p-cel-1")} />
        <PriceCard tag={`ลด ${discountPct(P("p-cel-5"))}%`} hot name="เซลติกครอส · ชุด 5 ครั้ง" price={baht(P("p-cel-5").price)} full={baht(P("p-cel-5").fullPrice)} per={per("p-cel-5", 5)} feats={["ดูเซลติกครอส 10 ใบได้ 5 ครั้ง", "รวมไพ่ตัวแทนเจ้าชะตา", `ใช้ได้ภายใน ${validityLabel(P("p-cel-5").days)}`]} cta="ซื้อแพ็กเกจนี้" onClick={() => buy("p-cel-5")} />
      </div>
      <h3 className="sec">สมาชิกรายเดือน</h3>
      <div className="pgrid two">
        <PriceCard id="pr-month" tag="คุ้มสุดสำหรับคนดูบ่อย" hot name="สมาชิกรายเดือน" price={baht(P("p-month").price)} per="ต่อเดือน" feats={[`ไพ่ 4 ใบ ${P("p-month").four} ครั้งต่อเดือน`, `เซลติกครอส ${P("p-month").celtic} ครั้งต่อเดือน`, `รวม ${P("p-month").four + P("p-month").celtic} ครั้ง ตกครั้งละราว ${Math.round(P("p-month").price / (P("p-month").four + P("p-month").celtic))} บาท`]} cta="สมัครรายเดือน" onClick={() => buy("p-month")} />
      </div>
      <div className="panel"><h3>เงื่อนไข</h3>
        <ul className="pfeat">
          <li>ชุด 5 ครั้งใช้ได้ภายใน 6 เดือนนับจากวันซื้อ</li>
          <li>สิทธิ์ของแต่ละแบบแลกข้ามกันไม่ได้ เช่น สิทธิ์เซลติกครอสใช้ดูไพ่ 4 ใบไม่ได้</li>
          <li>สิทธิ์รายเดือนที่เหลือไม่ทบไปเดือนถัดไป</li>
          <li>สมุดระบายใจและกำแพงกำลังใจใช้ฟรีเสมอ</li>
        </ul>
      </div>
    </>
  );
}
