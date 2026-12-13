/**
 * หลังบ้านโหมด Supabase
 * ต่อจริงแล้ว: ล็อกอินแอดมิน (ตรวจ profiles.role = 'admin') และกำแพงกำลังใจ (อนุมัติ/นำออก/ตอบกลับ/ให้กำลังใจ)
 * หน้าอื่นยังใช้ข้อมูลต้นแบบใน store.js — ดูรายการตารางที่ต้องต่อใน docs/SUPABASE.md
 */
import { createClient } from "@supabase/supabase-js";

const env = import.meta.env;
export const LIVE = (env.VITE_DATA_SOURCE || "local").trim() === "supabase";
export const sb = LIVE && env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY) : null;

function fail(error, msg) { if (error) { console.error(error); throw new Error(msg || error.message); } }

export const auth = {
  async session() {
    const { data } = await sb.auth.getUser();
    if (!data.user) return null;
    const { data: p } = await sb.from("profiles").select("role,status,nick,first_name").eq("id", data.user.id).maybeSingle();
    return { id: data.user.id, email: data.user.email, isAdmin: !!p && p.role === "admin" && p.status === "active", name: (p && (p.nick || p.first_name)) || data.user.email };
  },
  async sendCode(email) {
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    fail(error, "ส่งรหัสไม่สำเร็จ (อีเมลนี้อาจยังไม่ได้สมัคร)");
  },
  async verify(email, code) {
    const { error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
    fail(error, "รหัสไม่ถูกต้องหรือหมดอายุ");
    return this.session();
  },
  async signOut() { await sb.auth.signOut(); }
};

export async function audit(action) { await sb.from("audit_log").insert({ action }); }

export const wall = {
  async list() {
    const [posts, hearts, mine] = await Promise.all([
      sb.from("wall_posts").select("id,author,text,reply_to,status,from_admin,created_at,profiles:author(email,nick,first_name)").order("created_at", { ascending: false }).limit(500),
      sb.from("wall_hearts").select("post_id,user_id"),
      sb.auth.getUser()
    ]);
    fail(posts.error, "โหลดกำแพงไม่สำเร็จ");
    const me = mine.data.user && mine.data.user.id;
    const count = {}, adminHeart = {};
    (hearts.data || []).forEach(h => { count[h.post_id] = (count[h.post_id] || 0) + 1; if (h.user_id === me) adminHeart[h.post_id] = true; });
    return posts.data.map(r => ({
      id: r.id, text: r.text, replyTo: r.reply_to, status: r.status, fromAdmin: r.from_admin, at: r.created_at,
      author: r.from_admin ? "ทีมดูใจ" : r.profiles ? `${r.profiles.nick || r.profiles.first_name || ""} · ${r.profiles.email}` : "บัญชีที่ถูกลบ",
      hearts: count[r.id] || 0, adminHeart: !!adminHeart[r.id]
    }));
  },
  async setStatus(id, status) {
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from("wall_posts").update({ status, moderated_at: new Date().toISOString(), moderated_by: u.user.id }).eq("id", id);
    fail(error, "บันทึกไม่สำเร็จ");
    await audit(`${status === "published" ? "อนุมัติ" : "นำออก"}ข้อความบนกำแพง ${id}`);
  },
  async post(text, replyTo) {
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from("wall_posts").insert({ author: u.user.id, text, reply_to: replyTo || null, status: "published", from_admin: true });
    fail(error, "โพสต์ไม่สำเร็จ");
    await audit(replyTo ? `แอดมินตอบกลับโพสต์ ${replyTo}` : "แอดมินโพสต์บนกำแพง");
  },
  async setHeart(postId, on) {
    const { data: u } = await sb.auth.getUser();
    const q = on ? sb.from("wall_hearts").insert({ post_id: postId, user_id: u.user.id }) : sb.from("wall_hearts").delete().eq("post_id", postId).eq("user_id", u.user.id);
    const { error } = await q;
    fail(error, "บันทึกไม่สำเร็จ");
  }
};
