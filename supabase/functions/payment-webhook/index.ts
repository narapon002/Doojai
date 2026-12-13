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

  const { data: p } = await admin.from("products").select("*").eq("id", pay.product_id).single();
  const now = new Date();
  await admin.from("payments").update({ status: "paid", paid_at: now.toISOString(), provider_ref: ev.ref }).eq("id", pay.id);
  await admin.from("packs").insert({
    user_id: pay.user_id, product_id: p.id, payment_id: pay.id, name: p.name,
    quota_four: p.quota_four, quota_celtic: p.quota_celtic,
    start_at: now.toISOString(), expire_at: new Date(now.getTime() + p.validity_days * 864e5).toISOString(),
  });
  if (pay.promo_code) {
    const { data: pr } = await admin.from("promos").select("id,used").eq("code", pay.promo_code).single();
    if (pr) await admin.from("promos").update({ used: pr.used + 1 }).eq("id", pr.id);
  }
  return new Response("ok");
});
