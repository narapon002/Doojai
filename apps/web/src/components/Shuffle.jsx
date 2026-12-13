import { useEffect, useRef, useState } from "react";
import { asset } from "../AppContext.jsx";

const N = 15;

/** แอนิเมชันสับไพ่ราว 8.6 วินาที กดข้ามได้ และข้ามทันทีถ้าผู้ใช้ตั้งค่าลดการเคลื่อนไหว */
export default function Shuffle({ onDone }) {
  const stage = useRef(null), wrap = useRef(null), skip = useRef(null);
  const cards = useRef([]);
  const [cap, setCap] = useState("");
  const [out, setOut] = useState(false);
  const finished = useRef(false), timers = useRef([]);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    timers.current.forEach(clearTimeout);
    setOut(true);
    setTimeout(onDone, 450);
  };

  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { finished.current = true; onDone(); return; }
    const set = fn => cards.current.forEach((c, i) => { if (c) c.style.transform = fn(i); });
    const rnd = a => (Math.random() * 2 - 1) * a;
    const steps = [];
    const at = (ms, text, fn) => steps.push([ms, text, fn]);
    at(0, "สับไพ่", () => set(i => `translate(${i * 0.6 - 4}px,${-i * 0.8}px)`));
    for (let k = 0; k < 3; k++) {
      at(450 + k * 620, null, () => set(i => (i % 2 ? `translate(${48 + rnd(6)}px,${rnd(6)}px) rotate(${8 + rnd(4)}deg)` : `translate(${-48 + rnd(6)}px,${rnd(6)}px) rotate(${-8 + rnd(4)}deg)`)));
      at(760 + k * 620, null, () => set(i => `translate(${rnd(3)}px,${-i * 0.8}px) rotate(${rnd(2)}deg)`));
    }
    at(2400, "คละไพ่", () => set(() => `translate(${rnd(120)}px,${rnd(60)}px) rotate(${rnd(40)}deg)`));
    at(3000, null, () => set(() => `translate(${rnd(120)}px,${rnd(60)}px) rotate(${rnd(40)}deg)`));
    at(3700, "แบ่งไพ่เป็น 3 กอง", () => set(i => `translate(${(i % 3 - 1) * 110}px,${-Math.floor(i / 3) * 1.5}px)`));
    at(4900, "รวมทุกกองเข้าด้วยกัน", () => set(i => `translate(0px,${-i * 0.8}px)`));
    at(5700, "สับไพ่อีกครั้ง", () => set(i => (i % 2 ? "translate(46px,0) rotate(7deg)" : "translate(-46px,0) rotate(-7deg)")));
    at(6050, null, () => set(i => `translate(0px,${-i * 0.8}px)`));
    at(6400, null, () => set(i => (i % 2 ? "translate(46px,0) rotate(7deg)" : "translate(-46px,0) rotate(-7deg)")));
    at(6750, null, () => set(i => `translate(0px,${-i * 0.8}px)`));
    at(7300, "กระจายไพ่", () => {
      const k = Math.min(4.2, ((stage.current ? stage.current.clientWidth : 360) / 2 - 75) / 63);
      set(i => { const a = (i - (N - 1) / 2) * 9; return `translate(${a * k}px,${Math.abs(a) * 0.9 + 10}px) rotate(${a}deg)`; });
    });
    at(8600, null, finish);
    timers.current = steps.map(([ms, text, fn]) => setTimeout(() => { if (text) setCap(text); fn(); }, ms));
    if (skip.current) skip.current.focus({ preventScroll: true });
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={wrap} className={"shuf" + (out ? " out" : "")}>
      <div className="stage" ref={stage} aria-hidden="true">
        {Array.from({ length: N }, (_, i) => (
          <div key={i} className="sc" ref={el => (cards.current[i] = el)}><img src={asset("cards/back.svg")} alt="" /></div>
        ))}
      </div>
      <div className="cap" role="status" aria-live="polite">{cap}</div>
      <p className="sub">ตั้งใจถึงเรื่องที่อยากรู้</p>
      <button ref={skip} type="button" className="btn link" onClick={finish}>ข้าม</button>
    </div>
  );
}
