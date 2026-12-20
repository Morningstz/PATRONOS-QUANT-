---
name: modern-motion-web
description: Pakai setiap kali diminta membuat atau mendesain ulang website, landing page, atau UI web, supaya hasilnya modern, penuh motion dan efek, bukan tampilan AI generik.
---

# Website modern penuh motion (anti "AI slop")

Tujuan: setiap website terasa seperti karya studio desain, bukan template AI.
Semua alat di bawah gratis dan open source.

## Stack default
- Vite + React (atau Next.js kalau perlu SSR/SEO), Tailwind CSS v4
- Motion (`motion/react`) untuk animasi komponen, hover, layout, page transition
- GSAP + `@gsap/react` + ScrollTrigger untuk efek scroll (pin, scrub, parallax, reveal). GSAP 100% gratis termasuk SplitText, ScrollSmoother, MorphSVG
- Lenis untuk smooth scroll (opsional)
- React Three Fiber + drei untuk 3D (lazy-load, jangan blokir halaman pertama)
- shadcn/ui untuk komponen dasar; inspirasi efek dari React Bits, Magic UI, Aceternity UI (tulis ulang, jangan copy buta)

## Larangan (ciri khas "AI slop")
- Gradien ungu-biru generik di semua tempat, emoji sebagai ikon, font Inter/Roboto/Arial tanpa alasan
- Layout 3 kartu fitur yang identik + hero rata tengah + CTA, tanpa ide visual
- Teks lorem/kosong, klaim palsu, angka asal
- Animasi `fade-in` yang sama untuk semua elemen
- Shadow tebal dan border radius besar di semua elemen

## Wajib
1. Tentukan arah visual dulu (1 kalimat): misal "editorial brutalist", "retro-futuristik", "luxury minimal", "playful 3D". Pilih palet 2-3 warna + 1 aksen dan pasangan font khas (Google Fonts gratis: misal Space Grotesk, Syne, Clash Display/Fontshare, Instrument Serif, Bricolage Grotesque).
2. Hero dengan "momen wow": teks split/stagger, 3D, video, atau tipografi besar yang bergerak.
3. Minimal 5 jenis motion berbeda di satu halaman, misal: split text reveal, magnetic button, spotlight/tilt card, scroll-linked progress, pinned horizontal scroll, parallax layer, marquee, count-up, page/section transition, cursor follower.
4. Hierarki dan ritme: variasi ukuran section, grid asimetris, whitespace berani, tipografi skala besar (clamp()).
5. Micro-interaction di setiap elemen interaktif (hover, focus, tap).
6. Hormati `prefers-reduced-motion`, jaga 60fps: animasikan hanya `transform` dan `opacity`, lazy-load 3D, `will-change` seperlunya.
7. Responsif sampai layar HP; efek hover diganti efek tap/scroll di mobile.
8. Cek hasil: jalankan dev server, ambil screenshot desktop dan mobile (Playwright), perbaiki apa pun yang terlihat generik sebelum menyerahkan.

## Pola kode cepat
- Stagger masuk: `motion.div` dengan `initial={{opacity:0,y:30}} whileInView={{opacity:1,y:0}} viewport={{once:true}}` dan delay per index.
- Scroll scrub GSAP: `useGSAP(() => gsap.to(el, { x: -dist, scrollTrigger: { trigger, pin: true, scrub: 1, end: '+=' + dist } }), { scope })`.
- Magnetic: `useSpring` pada x/y, set dari jarak kursor ke tengah elemen dikali 0.3.
- Spotlight: `radial-gradient(350px circle at ${x}px ${y}px, warna, transparent)` di overlay.

## MCP gratis yang membantu (kalau terpasang, pakai)
- shadcn MCP: cari dan pasang komponen shadcn/ui yang benar
- Magic UI MCP: ambil komponen animasi Magic UI
- Context7: dokumentasi terbaru Motion, GSAP, Tailwind, R3F (hindari API usang)
- Playwright MCP: buka halaman, screenshot, cek tampilan
