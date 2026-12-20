# Peta MCP dan Skill gratis supaya Claude bikin website modern (bukan "AI slop")

MCP = "colokan" yang memberi Claude akses ke alat tambahan (katalog komponen, dokumentasi terbaru, browser).
Skill = instruksi tetap yang otomatis dipakai Claude untuk jenis pekerjaan tertentu.

## 1. Skill (gratis)

| Skill | Cara pasang | Fungsi |
|---|---|---|
| **modern-motion-web** (dibuat untuk kamu) | Sudah ada di folder `.claude/skills/` project ini. Untuk semua project, simpan dari kartu skill di chat Claude | Aturan desain: motion wajib, larangan gaya AI generik, cek screenshot |
| **frontend-design** (resmi Anthropic) | Di Claude Code ketik `/plugin`, cari **frontend-design**, install. Halaman: https://claude.com/marketplace/plugins/frontend-design | Skill anti "AI slop" dari Anthropic: tipografi, warna, dan layout yang berani |

## 2. MCP gratis

Semua sudah didaftarkan di file `.mcp.json`, jadi saat kamu membuka folder ini di Claude Code, Claude akan bertanya apakah MCP itu boleh dipakai. Jawab **Yes**.

| MCP | Gratis? | Perintah manual (Claude Code) | Fungsi |
|---|---|---|---|
| **shadcn** | Ya, open source | `npx shadcn@latest mcp init --client claude` | Cari dan pasang komponen shadcn/ui |
| **Magic UI** | Ya, open source | `claude mcp add magicui -- npx -y @magicuidesign/mcp@latest` | 150+ komponen animasi (marquee, shimmer, globe, dll) |
| **Context7** | Ya (free tier) | `claude mcp add --transport http context7 https://mcp.context7.com/mcp` | Dokumentasi terbaru Motion, GSAP, Tailwind, R3F, supaya kode tidak usang |
| **Playwright** | Ya, open source | `claude mcp add playwright -- npx -y @playwright/mcp@latest` | Claude bisa buka websitenya sendiri, screenshot, dan memperbaiki tampilan |
| 21st.dev Magic | Sebagian (perlu API key, ada batas gratis) | `npx @21st-dev/cli@latest init --client claude` | Generator komponen. Opsional, tidak wajib |

Di claude.ai (web/HP), shadcn juga tersedia sebagai connector: https://claude.com/connectors/shadcn-ui

## 3. Library efek (semua gratis, tinggal `npm install`)

- **Motion** `motion` : animasi React
- **GSAP** `gsap @gsap/react` : scroll effect, sekarang 100% gratis termasuk plugin premium
- **Lenis** `lenis` : smooth scroll
- **Three.js / React Three Fiber** `three @react-three/fiber @react-three/drei` : 3D
- Situs komponen copy-paste: React Bits (reactbits.dev), Magic UI (magicui.design), Aceternity UI (ui.aceternity.com), shadcn/ui (ui.shadcn.com)

## 4. Cara menyuruh Claude

Contoh prompt:

> Buat landing page untuk kedai kopi di Bandung. Arah visual: retro editorial, warna krem + coklat + aksen oranye. Pakai skill modern-motion-web. Hero dengan teks split + 3D cangkir, section menu dengan horizontal scroll GSAP, testimoni marquee. Cek hasilnya pakai Playwright di desktop dan HP.

Semakin spesifik arah visualnya, semakin jauh dari tampilan AI generik.
