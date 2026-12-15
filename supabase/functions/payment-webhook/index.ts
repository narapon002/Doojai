// ดูใจ · รับแจ้งผลการชำระเงินจากผู้ให้บริการ
// เมื่อเงินเข้าจริง: เปลี่ยน payments เป็น paid, สร้าง packs (สิทธิ์), นับจำนวนใช้โค้ดส่วนลด
// ต้องตรวจลายเซ็น (signature) ของผู้ให้บริการทุกครั้ง ไม่อย่างนั้นใครก็ยิงมาเพิ่มสิทธิ์ได้
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function verifyAndParse(_req: Request): Promise<{ paymentId: string; ref: string; paid: boolean } | null> {
  // TODO: ตรวจลายเซ็นตามคู่มือของผู้ให้บริการด้วย secret จาก Deno.env
  //       แล้วอ่าน metadata.payment_id และสถานะรายการ
  return null;
}

Deno.serve(async (req) => {
  const ev = await verifyAndParse(req);
  if (!ev) return new Response("invalid", { status: 400 });

  const { data: pay } = await admin.from("payments").select("*").eq("id", ev.paymentId).maybeSingle();
  if (!pay) return new Response("not found", { status: 404 });
  if (pay.status === "paid") return new Response("ok"); // ได้รับซ้ำ ไม่ให้สิทธิ์ซ้ำ
  if (!ev.paid) { await admin.from("payments").update({ status: "failed" }).eq("id", pay.id); return new Response("ok"); }

  // ให้สิทธิ์และนับโค้ดส่วนลดในธุรกรรมเดียว (ดู fulfill_payment ใน migration) เรียกซ้ำก็ไม่ให้สิทธิ์ซ้ำ
  const { error } = await admin.rpc("fulfill_payment", { p_payment: pay.id, p_provider_ref: ev.ref });
  if (error) { console.error(error); return new Response("error", { status: 500 }); }
  return new Response("ok");
});
