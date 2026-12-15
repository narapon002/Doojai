# เชื่อม Supabase

## 1. สร้างโปรเจกต์และฐานข้อมูล

1. สร้างโปรเจกต์ที่ [supabase.com](https://supabase.com) เลือกภูมิภาค Singapore (ใกล้ไทยที่สุด)
2. เปิด **SQL Editor** วางเนื้อหาไฟล์ `supabase/migrations/0001_init.sql` แล้วกด Run
   (หรือใช้ Supabase CLI: `supabase link` แล้ว `supabase db push`)
3. ไฟล์นี้สร้างตาราง สิทธิ์การเข้าถึง (RLS) ที่เก็บภาพ `site-images` และฟังก์ชัน
   - `use_credit(spread, key)` หักสิทธิ์ กันหักซ้ำด้วยรหัสการดูในตาราง `credit_uses` (คีย์ผูกกับแบบการดู)
   - `check_promo` ตรวจโค้ดส่วนลด
   - `fulfill_payment` ยืนยันการชำระ ให้สิทธิ์ และนับโค้ดในธุรกรรมเดียว (เฉพาะ service role)
   - `complete_profile` บันทึกชื่อ เบอร์ วันเกิดหลังยืนยันอีเมล (เติมเฉพาะช่องว่าง)
   - `admin_grant_pack`, `admin_revoke_pack`, `admin_set_member_status` งานของแอดมิน (ตรวจ `is_admin()` และเขียน `audit_log`)
   - `handle_new_user` (trigger) สร้าง `profiles` เมื่ออีเมลได้รับการยืนยันแล้วเท่านั้น

## 2. ตั้งค่าการล็อกอิน

หน้าเว็บเลือกวิธียืนยันอีเมลด้วย `VITE_EMAIL_VERIFY` (โหมด local แสดงรหัสบนจอเสมอ)

| ค่า | ใช้เมื่อ | ผู้ใช้เห็นอะไร |
|---|---|---|
| `link` (ค่าตั้งต้น) | ยังไม่มี SMTP ของตัวเอง | กรอกฟอร์ม → "ส่งลิงก์ยืนยันไปที่ … แล้ว" → กดลิงก์ในอีเมล → กลับมาที่เว็บและเข้าสู่ระบบ |
| `code` | ตั้ง SMTP และแก้เทมเพลตแล้ว | กรอกฟอร์ม → กรอกรหัส 6 หลักบนหน้าเว็บ |

**ข้อจำกัดของโปรเจกต์แพ็กเกจฟรีที่ไม่มี SMTP ของตัวเอง**
- แก้เทมเพลตอีเมลไม่ได้ อีเมลตั้งต้นส่งเป็น "ลิงก์" ไม่มี `{{ .Token }}` จึงต้องใช้ `link`
- ระบบส่งอีเมลตั้งต้นของ Supabase **ส่งได้เฉพาะอีเมลของสมาชิกทีมในองค์กร Supabase** และจำนวนต่อชั่วโมงจำกัดมาก ลูกค้าทั่วไปจะไม่ได้รับอีเมล ใช้ทดสอบภายในเท่านั้น

**อีเมลแบบลิงก์ (`link`)**
- Authentication > URL Configuration: ใส่ Site URL และ Redirect URLs ให้มีที่อยู่เว็บลูกค้า เช่น `https://narapon002.github.io/Doojai/` และ `http://localhost:5173/` (ลิงก์ในอีเมลพากลับมาที่ `origin + pathname` ของหน้าที่กดสมัคร)
- ข้อมูลฟอร์มสมัคร (ชื่อ นามสกุล ชื่อเล่น เบอร์ วันเกิด) เก็บใน localStorage ของเครื่องนั้นชั่วคราว (คีย์ `doojai_pending_profile:<อีเมล>` อายุ 1 ชั่วโมง) เมื่อกดลิงก์แล้วกลับมาด้วยอีเมลเดียวกัน หน้าเว็บเรียก `complete_profile` แล้วลบทันที และลบทันทีเมื่อกดย้อนกลับไปแก้อีเมล ออกจากระบบแล้วลบของทุกอีเมลบนเครื่อง
- ถ้าเปิดลิงก์บนอุปกรณ์อื่น ข้อมูลฟอร์มไม่ตามไป หลังล็อกอินหน้าเว็บจะขอให้กรอกข้อมูลที่ขาด (อย่างน้อยวันเกิด)
- ลิงก์หมดอายุ/ใช้แล้ว: Supabase ส่ง `error_code=otp_expired` กลับมาใน URL หน้าเว็บแสดงข้อความไทยและล้าง URL

**สลับเป็นรหัส 6 หลัก (`code`) หลังตั้ง Brevo**
1. สมัคร Brevo ยืนยันโดเมนผู้ส่ง แล้วสร้าง SMTP key
2. Authentication > SMTP Settings: เปิด Custom SMTP ใส่ host `smtp-relay.brevo.com` port 587 ผู้ใช้/รหัสจาก Brevo และอีเมลผู้ส่ง
3. แก้เทมเพลตตามหัวข้อถัดไป แล้วตั้ง `VITE_EMAIL_VERIFY=code` (ใน `.env.local` และใน GitHub Actions Variables) แล้ว deploy ใหม่

**อีเมลแบบรหัส 6 หลัก (`code`)**
- Authentication > Email Templates > *Magic Link* และ *Confirm signup*: ใส่ `{{ .Token }}` ในข้อความ เพื่อให้อีเมลส่งรหัส 6 หลักแทนลิงก์
- Authentication > Providers > Email: ตั้ง **Email OTP Expiration = 600** วินาที (10 นาที ให้ตรงกับหน้าเว็บ) และ **OTP length = 6**
- การสมัครด้วยอีเมลใช้ `signInWithOtp({ shouldCreateUser: true })` แล้ว `verifyOtp` แถวใน `auth.users` เกิดตอนส่งรหัส (ยังไม่ยืนยัน ไม่มี session) แถวใน `profiles` เกิดเมื่อยืนยันแล้วเท่านั้น จากนั้นหน้าเว็บเรียก `complete_profile` บันทึกชื่อ เบอร์ วันเกิด (เติมเฉพาะช่องที่ว่าง ไม่เขียนทับบัญชีเดิม)
- กรอกรหัสผิดครบ 5 ครั้ง หน้าเว็บล็อกรหัสนั้น ต้องขอรหัสใหม่ (หลัง 60 วินาที) เหมือนโหมด local
- ส่งรหัสซ้ำ: หน้าเว็บหน่วง 60 วินาที และ Supabase มีจำกัดอีกชั้นที่ Authentication > Rate Limits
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
VITE_PAYMENT_MODE=mock
VITE_EMAIL_VERIFY=link
```

ใช้เฉพาะ anon key เท่านั้น **ห้ามใส่ service_role key ในเว็บ** (คีย์นี้ข้ามสิทธิ์ทุกอย่าง ใช้ได้เฉพาะใน Edge Functions)

## 4. ตั้งแอดมินคนแรก

สมัครบัญชีของคุณผ่านหน้าเว็บลูกค้าก่อน แล้วรันใน SQL Editor

```sql
update public.profiles set role = 'admin' where email = 'อีเมลของคุณ';
```

## 5. การชำระเงิน

### 5.1 โหมดจำลอง (ใช้ตอนนี้)

1. **ต้องตั้ง secret ทั้งสองตัวก่อน** (ไม่มีค่าตั้งต้น ถ้าขาดตัวใด `create-checkout` จะตอบ 501 "ระบบชำระเงินยังไม่เปิดใช้งาน (ยังไม่ได้ตั้งค่า …)"):
   `supabase secrets set PAYMENT_MODE=mock SITE_URLS=https://narapon002.github.io,http://localhost:5173`
   (`SITE_URLS` = origin ของเว็บลูกค้าที่อนุญาตเป็น returnUrl คั่นด้วยจุลภาค ไม่ต้องมี path)
2. Deploy: `supabase functions deploy create-checkout`
3. หน้าเว็บตั้ง `VITE_PAYMENT_MODE=mock` (ค่าตั้งต้น) หน้าเว็บส่งโหมดนี้ไปด้วย ถ้าไม่ตรงกับ `PAYMENT_MODE` ของเซิร์ฟเวอร์ เซิร์ฟเวอร์ตอบ 409 และไม่สร้างรายการ (กันป้าย "ทดลอง" แต่เก็บเงินจริง หรือกลับกัน) ทุกคำตอบมี `mode` บอกโหมดของเซิร์ฟเวอร์
4. กดชำระ → `create-checkout` ตรวจราคาและโค้ดจากฐานข้อมูล → สร้าง `payments` (pending, provider `mock`, ช่องทาง "พร้อมเพย์ (ทดลอง)"/"บัตร (ทดลอง)") → เรียก `fulfill_payment()` ให้เป็น paid + สร้าง `packs` + นับ `promos.used` (เกิน `max_uses` จะไม่ผ่านและรายการเป็น failed) → ตอบ `{ status: "paid", mode: "mock", pack }`

**ข้อควรระวัง**: โหมดนี้ใครที่ล็อกอินก็ได้สิทธิ์ฟรี ห้ามเปิดใช้งานจริงกับลูกค้าที่คาดว่าจะต้องจ่ายเงิน

### 5.2 โหมดจริง (ยังต้องทำ)

1. สมัครผู้ให้บริการรับชำระเงินที่รองรับพร้อมเพย์และบัตร (ต้องใช้เอกสารธุรกิจ)
2. เขียนส่วน `createProviderCharge()` ใน `supabase/functions/create-checkout/index.ts` และ `verifyAndParse()` ใน `supabase/functions/payment-webhook/index.ts` ตามคู่มือของผู้ให้บริการ
3. ใส่คีย์ลับของผู้ให้บริการเป็น secret: `supabase secrets set PAYMENT_MODE=live PAYMENT_PROVIDER=... <ชื่อคีย์>=...` และตั้ง `VITE_PAYMENT_MODE=live` ในหน้าเว็บ
4. Deploy: `supabase functions deploy create-checkout` และ `supabase functions deploy payment-webhook --no-verify-jwt`
5. ตั้ง webhook URL ที่ผู้ให้บริการเป็น `https://<project-ref>.supabase.co/functions/v1/payment-webhook`

ถ้าตั้ง `PAYMENT_MODE=live` แต่ยังไม่ได้เขียนส่วนผู้ให้บริการ ปุ่มชำระเงินจะแจ้งว่า "ระบบชำระเงินยังไม่เปิดใช้งาน" และไม่มีการให้สิทธิ์

## สิ่งที่ระบบป้องกันไว้

| ความเสี่ยง | วิธีป้องกัน |
|---|---|
| ลูกค้าเพิ่มสิทธิ์เอง | ตาราง `packs` และ `payments` ไม่มีสิทธิ์เขียนจากเบราว์เซอร์ เพิ่มได้จาก webhook เท่านั้น |
| ลูกค้าแก้ราคาในเบราว์เซอร์ | `create-checkout` อ่านราคาและโค้ดส่วนลดจากฐานข้อมูลเอง |
| ใช้สิทธิ์เกิน | `use_credit()` ล็อกแถวและเช็กสิทธิ์คงเหลือในฐานข้อมูล |
| หักสิทธิ์ซ้ำ (กดรัว/รีโหลด) | `use_credit(p_spread, p_key)` จองคีย์ใน `credit_uses` ก่อนหัก คีย์ซ้ำไม่หัก |
| ให้สิทธิ์ซ้ำจาก webhook ซ้ำ | `fulfill_payment()` ล็อกแถว payment ถ้า paid แล้วคืนแพ็กเกจเดิม และ `packs.payment_id` ไม่ซ้ำ |
| เว็บบอก "ทดลอง" แต่เก็บเงินจริง | `create-checkout` ไม่มีโหมดตั้งต้น และหยุดเมื่อ `clientMode` ไม่ตรงกับ `PAYMENT_MODE` |
| พาไปเว็บอื่นหลังชำระ | `returnUrl` ต้องอยู่ใน `SITE_URLS` (ไม่ตั้ง = 501) |
| ผู้ไม่ล็อกอินเรียกฟังก์ชันแอดมิน | `is_admin`, `journal_count`, `admin_*` เรียกได้เฉพาะ `authenticated` policy ที่ใช้ `is_admin()` กำหนด `to authenticated` ส่วนอ่านสาธารณะแยกเป็น policy `to anon, authenticated` |
| view ข้าม RLS | จำนวนหัวใจบนกำแพงใช้ฟังก์ชัน `wall_heart_counts()` คืนเฉพาะ (post_id, hearts) ของโพสต์ที่เผยแพร่ แทน view |
| แอดมินแก้สิทธิ์โดยไม่มีร่องรอย | แจก/ยกเลิกแพ็กเกจผ่าน `admin_grant_pack`/`admin_revoke_pack` เท่านั้น บังคับเหตุผลและเขียน `audit_log` |
| บันทึกประวัติซ้ำ | `readings.client_key` unique ต่อผู้ใช้ หน้าเว็บใช้ on conflict do nothing |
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
