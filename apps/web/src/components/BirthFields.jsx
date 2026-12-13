import { localToday } from "@core";

/** ช่องวันเกิดและเพศ ใช้ในไพ่ตัวแทนฟรีและเซลติกครอส */
export default function BirthFields({ idPrefix, birth, onChange, dateRef, genderRef }) {
  return (
    <>
      <div>
        <label htmlFor={idPrefix + "-date"}>วันเดือนปีเกิด</label>
        <input ref={dateRef} className="input" id={idPrefix + "-date"} type="date" value={birth.date} max={localToday()} min="1900-01-01"
          onChange={e => onChange({ ...birth, date: e.target.value })} />
        <p className="muted small" style={{ margin: "4px 0 0" }}>ใช้ปี ค.ศ. เช่น 1995</p>
      </div>
      <div>
        <label id={idPrefix + "-g"}>เพศ</label>
        <div className="seg" role="group" aria-labelledby={idPrefix + "-g"}>
          {["ชาย", "หญิง"].map((g, i) => (
            <button key={g} ref={i === 0 ? genderRef : undefined} type="button" aria-pressed={birth.gender === g ? "true" : "false"} onClick={() => onChange({ ...birth, gender: g })}>{g}</button>
          ))}
        </div>
      </div>
    </>
  );
}
