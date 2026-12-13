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

## GitHub Pages

ตั้ง `BASE_PATH` ให้ตรงกับชื่อ repo ตอน build เช่น

```bash
BASE_PATH=/Doojai/ npm run build:web
```

GitHub Pages ของ repo แบบ private ต้องใช้แพ็กเกจ GitHub ที่รองรับ

## ก่อนเปิดใช้งานจริง

- ตั้ง `VITE_DATA_SOURCE=supabase` ทุกครั้งบนเซิร์ฟเวอร์จริง ถ้าลืมตั้งค่า Supabase เว็บจะขึ้นหน้าแจ้ง "ตั้งค่าเว็บยังไม่ครบ" ไม่ถอยไปโหมดทดลองเอง
- ต่อระบบชำระเงินจริงตาม [SUPABASE.md](SUPABASE.md) ข้อ 5
- เพิ่มหน้านโยบายความเป็นส่วนตัว เงื่อนไขการใช้บริการ และนโยบายคืนเงิน
- ทดสอบบนมือถือจริง (iPhone Safari, Android Chrome)
