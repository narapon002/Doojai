# เชื่อม Supabase

## 1. สร้างโปรเจกต์และฐานข้อมูล

1. สร้างโปรเจกต์ที่ [supabase.com](https://supabase.com) เลือกภูมิภาค Singapore (ใกล้ไทยที่สุด)
2. เปิด **SQL Editor** วางเนื้อหาไฟล์ `supabase/migrations/0001_init.sql` แล้วกด Run
   (หรือใช้ Supabase CLI: `supabase link` แล้ว `supabase db push`)
3. ไฟล์นี้สร้างตาราง สิทธิ์การเข้าถึง (RLS) ฟังก์ชัน `use_credit`, `check_promo` และที่เก็บภาพ `site-images`

## 2. ตั้งค่าการล็อกอิน

**อีเมลแบบรหัส 6 หลัก**
- Authentication > Email Templates > *Magic Link* และ *Confirm signup*: ใส่ `{{ .Token }}` ในข้อความ เพื่อให้อีเมลส่งรหัส 6 หลักแทนลิงก์
- แนะนำตั้ง SMTP ของตัวเอง (Authentication > SMTP Settings) เพราะอีเมลของ Supabase ส่งได้จำกัดต่อชั่วโมง

**Google**
- สร้าง OAuth Client ใน Google Cloud Console (ประเภท Web application)
- Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
- นำ Client ID และ Secret ไปใส่ที่ Authentication > Providers > Google
- Authentication > URL Configuration: ใส่โดเมนเว็บลูกค้าใน Site URL และ Redirect URLs

## 3. ใส่ค่าในเว็บ

สร้างไฟล์ `apps/web/.env.local` และ `apps/admin/.env.local`

```
VITE_DATA_SOURCE=supabase
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon / publishable key>
```

ใช้เฉพาะ anon key เท่านั้น **ห้ามใส่ service_role key ในเว็บ** (คีย์นี้ข้ามสิทธิ์ทุกอย่าง ใช้ได้เฉพาะใน Edge Functions)

## 4. ตั้งแอดมินคนแรก

สมัครบัญชีของคุณผ่านหน้าเว็บลูกค้าก่อน แล้วรันใน SQL Editor

```sql
update public.profiles set role = 'admin' where email = 'อีเมลของคุณ';
```

## 5. การชำระเงิน (ยังต้องทำ)

1. สมัครผู้ให้บริการรับชำระเงินที่รองรับพร้อมเพย์และบัตร (ต้องใช้เอกสารธุรกิจ)
2. เขียนส่วน `createProviderCharge()` ใน `supabase/functions/create-checkout/index.ts` และ `verifyAndParse()` ใน `supabase/functions/payment-webhook/index.ts` ตามคู่มือของผู้ให้บริการ
3. ใส่คีย์ลับของผู้ให้บริการเป็น secret: `supabase secrets set PAYMENT_PROVIDER=... <ชื่อคีย์>=...`
4. Deploy: `supabase functions deploy create-checkout` และ `supabase functions deploy payment-webhook --no-verify-jwt`
5. ตั้ง webhook URL ที่ผู้ให้บริการเป็น `https://<project-ref>.supabase.co/functions/v1/payment-webhook`

ระหว่างที่ยังไม่ได้ทำขั้นนี้ ปุ่มชำระเงินในโหมด Supabase จะแจ้งว่า "ระบบชำระเงินยังไม่เปิดใช้งาน" และไม่มีการให้สิทธิ์

## สิ่งที่ระบบป้องกันไว้

| ความเสี่ยง | วิธีป้องกัน |
|---|---|
| ลูกค้าเพิ่มสิทธิ์เอง | ตาราง `packs` และ `payments` ไม่มีสิทธิ์เขียนจากเบราว์เซอร์ เพิ่มได้จาก webhook เท่านั้น |
| ลูกค้าแก้ราคาในเบราว์เซอร์ | `create-checkout` อ่านราคาและโค้ดส่วนลดจากฐานข้อมูลเอง |
| ใช้สิทธิ์เกิน | `use_credit()` ล็อกแถวและเช็กสิทธิ์คงเหลือในฐานข้อมูล |
| ลูกค้าตั้งตัวเองเป็นแอดมิน | สมาชิกแก้ได้เฉพาะคอลัมน์ชื่อ เบอร์ วันเกิด เพศ |
| คนอื่นอ่านสมุดระบายใจ | RLS ให้อ่านได้เฉพาะเจ้าของ แอดมินเห็นแค่จำนวน |
| โพสต์บนกำแพงโดยไม่ผ่านการตรวจ | โพสต์จากสมาชิกบังคับสถานะ `pending` |

## หลังบ้าน: หน้าที่ยังต้องต่อฐานข้อมูล

ในโหมด Supabase หลังบ้านต้องล็อกอินด้วยบัญชีแอดมิน และหน้า **กำแพงกำลังใจ** ใช้ข้อมูลจริงแล้ว หน้าอื่นยังใช้ข้อมูลตัวอย่าง (`apps/admin/src/store.js`) ตารางที่รองรับมีให้แล้ว

| หน้า | ตาราง |
|---|---|
| ชุดไพ่ / หลังไพ่ | `decks`, `card_backs`, ภาพใน storage `site-images` |
| สมาชิก | `profiles`, `packs`, `payments`, `readings`, ฟังก์ชัน `journal_count`, `admin_set_member_status` |
| รวมยอดขาย / คืนเงิน | `payments`, `packs` (การคืนเงินจริงต้องสั่งผ่านผู้ให้บริการ แล้วให้ Edge Function อัปเดตสถานะ) |
| สินค้า / โปรโมชั่น | `products`, `promos` |
| แบนเนอร์ / บทความ | `banners`, `articles` |
| บันทึกการแก้ไข / ตั้งค่า | `audit_log`, `settings` |

หน้าลูกค้ายังใช้ราคาจากตาราง `products` แล้ว แต่ยังไม่ได้อ่านชุดไพ่ แบนเนอร์ และบทความจากฐานข้อมูล
