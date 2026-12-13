// ดูใจ · สร้างรายการชำระเงิน
// 1) ตรวจผู้ใช้จาก token  2) อ่านราคาและโค้ดส่วนลดจากฐานข้อมูล (ไม่เชื่อราคาจากเบราว์เซอร์)
// 3) บันทึก payments สถานะ pending  4) ขอลิงก์ชำระเงินจากผู้ให้บริการ แล้วส่ง url กลับ
//
// ยังไม่ได้ต่อผู้ให้บริการจริง: ฟังก์ชันจะตอบ 501 จนกว่าจะเขียนส่วน createProviderCharge()
// ตัวอย่างผู้ให้บริการในไทย: Opn Payments (Omise), 2C2P, GB Prime Pay, Stripe (รองรับพร้อมเพย์)
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, json } from "../_shared/cors.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PROVIDER = Deno.env.get("PAYMENT_PROVIDER") ?? ""; // เช่น "opn" เมื่อพร้อมใช้งาน

type Charge = { url: string; ref: string };

async function createProviderCharge(_args: { paymentId: string; amount: number; method: string; email: string; returnUrl: string }): Promise<Charge | null> {
  // TODO: เรียก API ของผู้ให้บริการ (ใช้ secret key จาก Deno.env เท่านั้น ห้ามใส่ในโค้ดหน้าเว็บ)
  // ส่ง metadata.payment_id = paymentId ไปด้วย เพื่อให้ webhook จับคู่รายการได้
  // คืนค่า { url: ลิงก์หน้าชำระเงินหรือ QR, ref: รหัสรายการของผู้ให้บริการ }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: { user } } = await admin.auth.getUser(auth.replace("Bearer ", ""));
    if (!user) return json({ error: "กรุณาเข้าสู่ระบบก่อนซื้อแพ็กเกจ" }, 401);

    const { productId, promoCode, method, returnUrl } = await req.json();
    const { data: p } = await admin.from("products").select("*").eq("id", productId).eq("active", true).maybeSingle();
    if (!p) return json({ error: "ไม่พบแพ็กเกจนี้" }, 400);

    let discount = 0, code: string | null = null;
    if (promoCode) {
      const { data: r } = await admin.rpc("check_promo", { p_code: promoCode, p_product: productId });
      const row = Array.isArray(r) ? r[0] : r;
      if (!row?.ok) return json({ error: "โค้ดส่วนลดใช้ไม่ได้" }, 400);
      discount = row.type === "amount" ? Math.min(row.value, p.price - 1) : Math.round(p.price * row.value / 100);
      code = String(promoCode).trim().toUpperCase();
    }
    const amount = p.price - discount;

    const { data: pay, error } = await admin.from("payments").insert({
      user_id: user.id, product_id: p.id, product_name: p.name, list_price: p.price, discount, amount,
      promo_code: code, method: method === "card" ? "บัตร" : "พร้อมเพย์", status: "pending", provider: PROVIDER || null,
    }).select().single();
    if (error) return json({ error: "สร้างรายการชำระเงินไม่สำเร็จ" }, 500);

    if (!PROVIDER) return json({ error: "ระบบชำระเงินยังไม่เปิดใช้งาน (ยังไม่ได้ต่อผู้ให้บริการรับชำระเงิน)" }, 501);
    const charge = await createProviderCharge({ paymentId: pay.id, amount, method, email: user.email ?? "", returnUrl });
    if (!charge) return json({ error: "ระบบชำระเงินยังไม่เปิดใช้งาน" }, 501);
    await admin.from("payments").update({ provider_ref: charge.ref }).eq("id", pay.id);
    return json({ url: charge.url });
  } catch (e) {
    console.error(e);
    return json({ error: "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง" }, 500);
  }
});
