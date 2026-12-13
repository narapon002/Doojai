import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// ภาพไพ่ตั้งต้นอยู่ที่ shared-public/cards ใช้ร่วมกับหน้าลูกค้า
// ตั้ง BASE_PATH เมื่อวางเว็บใต้โฟลเดอร์ย่อย เช่น GitHub Pages: BASE_PATH=/Doojai/
export default defineConfig({
  plugins: [react()],
  base: process.env.BASE_PATH || "/",
  publicDir: fileURLToPath(new URL("../../shared-public", import.meta.url)),
  envDir: fileURLToPath(new URL(".", import.meta.url)),
  resolve: { alias: { "@core": fileURLToPath(new URL("../../packages/core/src", import.meta.url)) } },
  server: { port: 5174 }
});
