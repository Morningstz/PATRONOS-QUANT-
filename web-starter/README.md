# ✨ Web Starter: Efek Animasi + 3D + Generative UI (100% gratis)

Starter project untuk belajar membuat website dan app dengan efek keren seperti yang sering dipamerkan di YouTube.
Semua alat di sini **gratis dan open source**.

**Isinya:**
- 8 komponen efek siap pakai di `src/components/effects/` (split text, tombol magnet, kartu spotlight, kartu tilt 3D, latar aurora, scroll reveal GSAP, horizontal scroll GSAP, bola 3D)
- Demo **Generative UI**: tulis prompt, AI menyusun tampilan dari komponen yang sudah didesain
- Siap online gratis di Vercel, Netlify, atau GitHub Pages
- Aturan + skill untuk Claude (`CLAUDE.md`, `.claude/skills/`) dan daftar MCP gratis (`.mcp.json`, [docs/MCP-DAN-SKILL-GRATIS.md](docs/MCP-DAN-SKILL-GRATIS.md)) supaya Claude membuat website modern, bukan tampilan AI generik

---

## 1. Install alat (sekali saja, semuanya gratis)

| Alat | Untuk apa | Download |
|---|---|---|
| **VS Code** | Editor kode | https://code.visualstudio.com |
| **Node.js (versi LTS)** | Menjalankan project JavaScript | https://nodejs.org |
| **Git** | Menyimpan dan upload kode ke GitHub | https://git-scm.com |

Cek instalasi di Terminal (VS Code: menu **Terminal → New Terminal**):

```bash
node -v   # harus muncul angka versi, misal v22.x
git -v
```

Extension VS Code yang disarankan (gratis): **Tailwind CSS IntelliSense**, **ES7+ React snippets**, **Prettier**.

## 2. Download dan jalankan

```bash
git clone https://github.com/Morningstz/PATRONOS-QUANT-.git
cd PATRONOS-QUANT-
git checkout claude/project-thread-fxjeld
cd web-starter
npm install
npm run dev
```

Buka http://localhost:5173 di browser. Setiap kali kamu menyimpan file, halaman langsung berubah.

## 2b. Contoh website lengkap: Kopi Senja

Buka http://localhost:5173/kopi.html saat `npm run dev`. Ini contoh website brand fiktif yang dibuat mengikuti skill `modern-motion-web`, isinya:
preloader angka 0-100 + tirai, kursor kustom, smooth scroll (Lenis), judul dengan mask reveal, cangkir kopi 3D dengan uap (React Three Fiber),
marquee yang miring mengikuti kecepatan scroll, teks menyala saat scroll, section pin horizontal dengan ilustrasi SVG (GSAP),
kartu menu tilt yang "tumbuh" menjadi modal (Motion layoutId), kartu bertumpuk saat scroll, dan footer huruf raksasa.
Kodenya di `src/kopi/`.

## 2c. Showcase MCP: komponen Magic UI lewat shadcn

Buka http://localhost:5173/mcp.html. Semua komponen di halaman ini (globe, bento grid, animated beam, terminal, dock, confetti, dll)
dipasang dengan satu perintah, sama seperti yang dilakukan MCP shadcn / Magic UI untuk Claude:

```bash
npx shadcn@latest add @magicui/globe @magicui/bento-grid @magicui/animated-beam
```

Hasilnya masuk ke `src/components/ui/`. Daftar lengkap komponen: https://magicui.design/docs

## 3. Struktur folder

```
web-starter/
├─ src/
│  ├─ App.jsx                  ← halaman utama (gabungan semua efek)
│  ├─ index.css                ← Tailwind + animasi CSS (aurora, marquee, shine)
│  ├─ components/effects/      ← komponen efek, tinggal copy ke project lain
│  └─ genui/                   ← Generative UI (form prompt + daftar blok)
├─ server/generate-ui.js       ← logika AI (dipakai saat dev dan di Vercel)
├─ api/generate-ui.js          ← endpoint Vercel
├─ .env.example                ← contoh pengaturan AI
├─ CLAUDE.md, .claude/skills/  ← aturan desain untuk Claude
└─ .mcp.json                   ← MCP gratis untuk Claude Code
```

## 4. Peta efek: file mana pakai library apa

| Efek | File | Library | Coba ubah |
|---|---|---|---|
| Huruf muncul satu-satu | `SplitText.jsx` | Motion | `stiffness`, delay `0.035` |
| Tombol magnet | `MagneticButton.jsx` | Motion | `strength` |
| Cahaya ikut kursor | `SpotlightCard.jsx` | React | ukuran `350px`, `color` |
| Kartu miring 3D | `TiltCard.jsx` | Motion | `max` (derajat) |
| Latar aurora | `AuroraBackground.jsx` | Tailwind | warna `bg-violet-600/30` |
| Kata menyala saat scroll | `ScrollReveal.jsx` | GSAP ScrollTrigger | `start`, `end` |
| Scroll ke samping | `HorizontalScroll.jsx` | GSAP ScrollTrigger | `scrub` |
| Bola 3D meleleh | `Scene3D.jsx` | React Three Fiber + drei | `distort`, `color` |
| Angka menghitung | `CountUp.jsx` | Motion | `duration` |
| Teks berjalan | `Marquee.jsx` | CSS | kecepatan di `index.css` |

Cara memakai di project lain: copy file-nya, install library yang dipakai, lalu `import`.

## 5. Generative UI (UI yang dibuat AI)

Cara kerjanya:
1. User menulis prompt, misal "landing page toko sepatu dengan paket harga".
2. Server mengirim prompt ke AI lewat **Vercel AI SDK** dengan **skema** (`server/generate-ui.js`). AI hanya boleh menjawab JSON: daftar blok (`hero`, `stats`, `features`, `pricing`, `testimonial`, `cta`) + teksnya.
3. React mencocokkan nama blok ke komponen di `src/genui/blocks.jsx`, lalu merendernya dengan animasi.

AI tidak menulis HTML sembarangan, jadi tampilannya selalu rapi dan sesuai desain kamu.

**Tanpa pengaturan apa pun**, demo jalan di **mode demo** (jawaban contoh tanpa AI). Untuk AI asli, pilih salah satu yang gratis:

### Pilihan A: Ollama (gratis total, jalan di laptop sendiri)
1. Install dari https://ollama.com
2. Di terminal: `ollama pull llama3.2` (laptop RAM 8GB cukup; kalau kuat, coba `qwen2.5:7b`)
3. Copy `.env.example` menjadi `.env` (isinya sudah memakai Ollama)
4. Jalankan ulang `npm run dev`

### Pilihan B: Google Gemini (free tier)
1. Ambil API key gratis di https://aistudio.google.com/apikey
2. Di file `.env`:
   ```
   AI_PROVIDER=gemini
   GOOGLE_GENERATIVE_AI_API_KEY=key_kamu
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Jalankan ulang `npm run dev`

⚠️ Jangan pernah upload file `.env` ke GitHub (sudah diabaikan oleh `.gitignore`).

**Menambah blok baru** (misal `faq`): tambahkan `'faq'` ke enum `type` di `server/generate-ui.js`, buat komponen `Faq` di `src/genui/blocks.jsx`, lalu daftarkan di `registry`.

## 6. Online-kan gratis

### Vercel (disarankan, Generative UI ikut jalan)
1. Push project ke GitHub.
2. Buka https://vercel.com, login dengan GitHub, **Add New → Project**, pilih repo.
3. **Root Directory**: `web-starter`. Framework otomatis terdeteksi Vite.
4. Kalau mau AI: di **Settings → Environment Variables** isi `AI_PROVIDER=gemini` dan `GOOGLE_GENERATIVE_AI_API_KEY` (Ollama tidak bisa dipakai dari Vercel karena jalan di laptop).
5. Deploy. Paket Hobby gratis.

### Netlify
Base directory `web-starter`, build command `npm run build`, publish directory `web-starter/dist`. Generative UI jalan di mode demo (endpoint `api/` khusus Vercel).

### GitHub Pages
```bash
VITE_BASE=/nama-repo/ npm run build
```
Lalu upload isi folder `dist` ke branch `gh-pages`, atau pakai GitHub Actions "Deploy static content to Pages". Generative UI jalan di mode demo.

## 7. Jalur belajar gratis

1. **Dasar web**: freeCodeCamp (Responsive Web Design + JavaScript), MDN Web Docs
2. **React**: https://react.dev/learn (tutorial tic-tac-toe)
3. **Tailwind**: https://tailwindcss.com/docs
4. **Motion**: https://motion.dev/docs/react
5. **GSAP**: https://gsap.com/resources/React dan https://gsap.com/docs/v3/Plugins/ScrollTrigger
6. **3D**: https://r3f.docs.pmnd.rs dan contoh di https://drei.docs.pmnd.rs
7. **AI**: https://ai-sdk.dev/docs dan https://ollama.com
8. **Inspirasi komponen**: React Bits, Magic UI, Aceternity UI, shadcn/ui. Copy, pelajari, lalu ubah sendiri.

Tips: jangan hanya menonton. Setiap belajar satu efek, ubah angkanya di project ini dan lihat apa yang berubah.

## 8. Aplikasi HP

Untuk app Android/iOS, pakai **Expo** (React Native, gratis): `npx create-expo-app@latest`. Animasi: `react-native-reanimated` dan `moti` (mirip Motion). Komponen React di sini perlu ditulis ulang untuk React Native, tapi konsepnya sama.
