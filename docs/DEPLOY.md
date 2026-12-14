# นำขึ้นเซิร์ฟเวอร์

ทั้งสองแอปเป็นเว็บแบบ static หลัง build แล้ววางไฟล์ในโฟลเดอร์ `dist` บนโฮสต์ใดก็ได้

## Vercel / Netlify / Cloudflare Pages (แนะนำ)

สร้าง 2 โปรเจกต์จาก repo เดียวกัน

| ค่า | หน้าลูกค้า | หลังบ้าน |
|---|---|---|
| Root directory | (ราก repo) | (ราก repo) |
| Install command | `npm install` | `npm install` |
| Build command | `npm run build:web` | `npm run build:admin` |
| Output directory | `apps/web/dist` | `apps/admin/dist` |
| Environment variables | `VITE_DATA_SOURCE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | เหมือนกัน |

แนะนำให้หลังบ้านใช้โดเมนแยก (เช่น `admin.ชื่อเว็บ`) และเปิดการป้องกันเพิ่มของโฮสต์ (เช่น Vercel Password Protection หรือ Cloudflare Access) อีกชั้นหนึ่ง

## GitHub Pages (ตั้งไว้แล้ว)

ไฟล์ `.github/workflows/deploy-pages.yml` จะ build หน้าลูกค้าและขึ้นเว็บให้ทุกครั้งที่ push เข้า `main`

1. ตั้งค่าครั้งแรก: GitHub > Settings > Pages > Build and deployment > Source เลือก **GitHub Actions**
2. ดูความคืบหน้าที่แท็บ Actions เสร็จแล้วเว็บอยู่ที่ `https://narapon002.github.io/Doojai/`
3. เมื่อพร้อมใช้ Supabase ใส่ค่าที่ Settings > Secrets and variables > Actions > **Variables**: `VITE_DATA_SOURCE=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` แล้วกด Run workflow ใหม่

ถ้าเปลี่ยน repo เป็น private ต้องใช้แพ็กเกจ GitHub ที่รองรับ Pages แบบ private (เช่น Pro) ถ้าไม่มี ให้ใช้ Vercel หรือ Netlify แทน

หลังบ้าน (`apps/admin`) ไม่ได้ขึ้น GitHub Pages ด้วย ตั้งใจไว้เพื่อไม่ให้หน้าแอดมินเปิดเป็นสาธารณะ

## ก่อนเปิดใช้งานจริง

- ตั้ง `VITE_DATA_SOURCE=supabase` ทุกครั้งบนเซิร์ฟเวอร์จริง ถ้าลืมตั้งค่า Supabase เว็บจะขึ้นหน้าแจ้ง "ตั้งค่าเว็บยังไม่ครบ" ไม่ถอยไปโหมดทดลองเอง
- ต่อระบบชำระเงินจริงตาม [SUPABASE.md](SUPABASE.md) ข้อ 5
- เพิ่มหน้านโยบายความเป็นส่วนตัว เงื่อนไขการใช้บริการ และนโยบายคืนเงิน
- ทดสอบบนมือถือจริง (iPhone Safari, Android Chrome)
