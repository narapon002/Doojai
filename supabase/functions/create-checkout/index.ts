// ดูใจ · สร้างรายการชำระเงิน
// 1) ตรวจผู้ใช้จาก token  2) อ่านราคาและโค้ดส่วนลดจากฐานข้อมูล (ไม่เชื่อราคาจากเบราว์เซอร์)
// 3) บันทึก payments สถานะ pending
// ต้องตั้ง secret PAYMENT_MODE เสมอ (ไม่มีค่าตั้งต้น ถ้าไม่ตั้งจะตอบ 501):
// 4a) PAYMENT_MODE=mock: ยืนยันทันทีด้วย fulfill_payment() ไม่มีการเก็บเงินจริง ตอบ { status: "paid", mode: "mock", pack }
// 4b) PAYMENT_MODE=live: ขอลิงก์ชำระเงินจากผู้ให้บริการ ตอบ { status: "redirect", mode: "live", url } (สิทธิ์ให้ผ่าน payment-webhook)
// หน้าเว็บส่ง clientMode มาด้วย ถ้าไม่ตรงกับ PAYMENT_MODE จะหยุด (409) ก่อนสร้างรายการ
//   กันกรณีหน้าเว็บบอกว่า "ทดลอง" แต่เซิร์ฟเวอร์เก็บเงินจริง หรือกลับกัน
// SITE_URLS = รายการ origin ที่อนุญาตให้เป็น returnUrl คั่นด้วยจุลภาค (ต้องตั้ง ไม่มีค่าตั้งต้น)
//
// ยังไม่ได้ต่อผู้ให้บริการจริง: โหมด live จะตอบ 501 จนกว่าจะเขียนส่วน createProviderCharge()
// ตัวอย่างผู้ให้บริการในไทย: Opn Payments (Omise), 2C2P, GB Prime Pay, Stripe (รองรับพร้อมเพย์)
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, json } from "../_shared/cors.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PROVIDER = Deno.env.get("PAYMENT_PROVIDER") ?? ""; // เช่น "opn" เมื่อพร้อมใช้งาน
const MODE = (Deno.env.get("PAYMENT_MODE") ?? "").trim(); // "mock" | "live" ไม่มีค่าตั้งต้น
// ไม่มีค่าตั้งต้น ถ้าไม่ตั้งจะตอบ 501 เหมือน PAYMENT_MODE
const SITE_URLS = (Deno.env.get("SITE_URLS") ?? "")
  .split(",").map((x) => x.trim().replace(/\/+$/, "")).filter(Boolean);

/** returnUrl ต้องเป็น origin ที่อยู่ใน SITE_URLS เท่านั้น (กันพาผู้ใช้ไปเว็บอื่นหลังชำระเงิน) */
function safeReturnUrl(raw: unknown): string | null {
  try {
    const u = new URL(String(raw));
    return SITE_URLS.includes(u.origin) ? u.origin + u.pathname : null;
  } catch { return null; }
}
/** ทุกคำตอบบอกโหมดของเซิร์ฟเวอร์ ให้หน้าเว็บแสดงป้ายทดลองตามจริง */
const reply = (body: Record<string, unknown>, status = 200) => json({ mode: MODE || null, ...body }, status);
const METHODS: Record<string, string> = { promptpay: "พร้อมเพย์", card: "บัตร" };

// รูปแบบเดียวกับ mapPack ใน packages/core/src/data/supabase.js
const mapPack = (r: Record<string, any>) => ({
  id: r.id, productId: r.product_id, name: r.name,
  four: r.quota_four, celtic: r.quota_celtic, usedFour: r.used_four, usedCeltic: r.used_celtic,
  start: r.start_at, expire: r.expire_at, revoked: r.revoked,
});

type Charge = { url: string; ref: string };

async function createProviderCharge(_args: { paymentId: string; amount: number; method: string; email: string; returnUrl: string }): Promise<Charge | null> {
  // TODO: เรียก API ของผู้ให้บริการ (ใช้ secret key จาก Deno.env เท่านั้น ห้ามใส่ในโค้ดหน้าเว็บ)
  // ส่ง metadata.payment_id = paymentId ไปด้วย เพื่อให้ webhook จับคู่รายการได้
  // คืนค่า { url: ลิงก์หน้าชำระเงินหรือ QR, ref: รหัสรายการของผู้ให้บริการ }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (MODE !== "mock" && MODE !== "live") {
    return reply({ error: "ระบบชำระเงินยังไม่เปิดใช้งาน (ยังไม่ได้ตั้งค่า PAYMENT_MODE)" }, 501);
  }
  if (!SITE_URLS.length) {
    return reply({ error: "ระบบชำระเงินยังไม่เปิดใช้งาน (ยังไม่ได้ตั้งค่า SITE_URLS)" }, 501);
  }
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: { user } } = await admin.auth.getUser(auth.replace("Bearer ", ""));
    if (!user) return reply({ error: "กรุณาเข้าสู่ระบบก่อนซื้อแพ็กเกจ" }, 401);

    const { data: prof } = await admin.from("profiles").select("status").eq("id", user.id).maybeSingle();
    if (prof?.status === "suspended") return reply({ error: "บัญชีนี้ถูกระงับ ติดต่อผู้ดูแล" }, 403);

    const { productId, promoCode, method, returnUrl: rawReturn, clientMode } = await req.json();
    if (clientMode !== MODE) {
      return reply({ error: MODE === "mock" ? "เซิร์ฟเวอร์อยู่ในโหมดทดลอง แต่หน้าเว็บตั้งเป็นโหมดจริง ระงับการชำระเงินไว้ก่อน" : "เซิร์ฟเวอร์อยู่ในโหมดชำระเงินจริง แต่หน้าเว็บตั้งเป็นโหมดทดลอง ระงับการชำระเงินไว้ก่อน" }, 409);
    }
    if (!METHODS[method]) return reply({ error: "ช่องทางชำระเงินไม่ถูกต้อง" }, 400);
    const returnUrl = safeReturnUrl(rawReturn);
    if (!returnUrl) return reply({ error: "ที่อยู่เว็บสำหรับกลับมาไม่ได้รับอนุญาต" }, 400);
    const { data: p } = await admin.from("products").select("*").eq("id", productId).eq("active", true).maybeSingle();
    if (!p) return reply({ error: "ไม่พบแพ็กเกจนี้" }, 400);

    let discount = 0, code: string | null = null;
    if (promoCode) {
      const { data: r } = await admin.rpc("check_promo", { p_code: promoCode, p_product: productId });
      const row = Array.isArray(r) ? r[0] : r;
      if (!row?.ok) return reply({ error: "โค้ดส่วนลดใช้ไม่ได้" }, 400);
      discount = row.type === "amount" ? Math.min(row.value, p.price - 1) : Math.round(p.price * row.value / 100);
      code = String(promoCode).trim().toUpperCase();
    }
    const amount = p.price - discount;

    const { data: pay, error } = await admin.from("payments").insert({
      user_id: user.id, product_id: p.id, product_name: p.name, list_price: p.price, discount, amount,
      promo_code: code, method: METHODS[method] + (MODE === "mock" ? " (ทดลอง)" : ""), status: "pending",
      provider: MODE === "mock" ? "mock" : (PROVIDER || null),
    }).select().single();
    if (error) return reply({ error: "สร้างรายการชำระเงินไม่สำเร็จ" }, 500);

    if (MODE === "mock") {
      // จ่ายเงินจำลอง: ยืนยันทันทีในธุรกรรมเดียว (นับโค้ดส่วนลด กัน max_uses และกันให้สิทธิ์ซ้ำ)
      const { data: pack, error: fe } = await admin.rpc("fulfill_payment", { p_payment: pay.id, p_provider_ref: "mock-" + pay.id });
      if (fe || !pack) {
        console.error(fe);
        await admin.from("payments").update({ status: "failed" }).eq("id", pay.id).eq("status", "pending");
        const msg = fe && /ถูกใช้ครบแล้ว/.test(fe.message) ? "โค้ดนี้ถูกใช้ครบแล้ว" : "ยืนยันการชำระเงินไม่สำเร็จ ลองใหม่อีกครั้ง";
        return reply({ error: msg }, 400);
      }
      return reply({ status: "paid", mode: "mock", pack: mapPack(pack) });
    }

    if (!PROVIDER) {
      await admin.from("payments").update({ status: "failed" }).eq("id", pay.id);
      return reply({ error: "ระบบชำระเงินยังไม่เปิดใช้งาน (ยังไม่ได้ต่อผู้ให้บริการรับชำระเงิน)"}, 501);
    }
    const charge = await createProviderCharge({ paymentId: pay.id, amount, method, email: user.email ?? "", returnUrl });
    if (!charge) {
      await admin.from("payments").update({ status: "failed" }).eq("id", pay.id);
      return reply({ error: "ระบบชำระเงินยังไม่เปิดใช้งาน"}, 501);
    }
    await admin.from("payments").update({ provider_ref: charge.ref }).eq("id", pay.id);
    return reply({ status: "redirect", mode: "live", url: charge.url });
  } catch (e) {
    console.error(e);
    return reply({ error: "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง" }, 500);
  }
});
