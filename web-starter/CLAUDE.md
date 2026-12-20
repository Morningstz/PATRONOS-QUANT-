# Aturan untuk Claude di project ini

- Setiap kali membuat atau mengubah halaman/website, ikuti skill `.claude/skills/modern-motion-web/SKILL.md`.
- Pakai ulang komponen di `src/components/effects/` sebelum membuat yang baru; komponen efek baru juga taruh di sana.
- Hanya gunakan library gratis/open source. Jangan menambah layanan berbayar.
- Generative UI: tambah blok baru di `src/genui/blocks.jsx` (registry) DAN di enum `type` pada `server/generate-ui.js`.
- Selesai mengubah tampilan: `npm run build` harus lolos, lalu cek screenshot desktop + mobile.
