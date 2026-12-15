/**
 * เลือกชั้นข้อมูลตาม VITE_DATA_SOURCE
 *   local    = ต้นแบบในเบราว์เซอร์ (ค่าตั้งต้น)
 *   supabase = ฐานข้อมูลและล็อกอินจริง
 * หน้าเว็บเรียกใช้ผ่าน api เท่านั้น จึงสลับโหมดได้โดยไม่ต้องแก้หน้าจอ
 */
import { createLocalApi } from "./local.js";
import { createSupabaseApi } from "./supabase.js";

export function createApi(env) {
  const mode = (env.VITE_DATA_SOURCE || "local").trim();
  if (mode === "supabase") return createSupabaseApi({ url: env.VITE_SUPABASE_URL, anonKey: env.VITE_SUPABASE_ANON_KEY, paymentMode: env.VITE_PAYMENT_MODE, emailVerify: env.VITE_EMAIL_VERIFY });
  return createLocalApi();
}
export { store } from "./local.js";
