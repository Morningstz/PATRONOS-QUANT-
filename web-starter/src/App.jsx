import { lazy, Suspense } from 'react'
import { motion, useScroll, useSpring } from 'motion/react'
import AuroraBackground from './components/effects/AuroraBackground.jsx'
import ShinyText from './components/effects/ShinyText.jsx'
import SplitText from './components/effects/SplitText.jsx'
import MagneticButton from './components/effects/MagneticButton.jsx'
import SpotlightCard from './components/effects/SpotlightCard.jsx'
import TiltCard from './components/effects/TiltCard.jsx'
import CountUp from './components/effects/CountUp.jsx'
import Marquee from './components/effects/Marquee.jsx'
import ScrollReveal from './components/effects/ScrollReveal.jsx'
import HorizontalScroll from './components/effects/HorizontalScroll.jsx'
import GenerativeUI from './genui/GenerativeUI.jsx'

// 3D dimuat belakangan (lazy) supaya halaman pertama tetap cepat
const Scene3D = lazy(() => import('./components/effects/Scene3D.jsx'))

const tools = ['React', 'Vite', 'Tailwind CSS', 'Motion', 'GSAP', 'Three.js', 'React Three Fiber', 'Vercel AI SDK', 'Ollama', 'Gemini']

const effects = [
  { name: 'SplitText', lib: 'Motion', file: 'SplitText.jsx', desc: 'Huruf muncul satu per satu dengan blur dan pegas.' },
  { name: 'MagneticButton', lib: 'Motion', file: 'MagneticButton.jsx', desc: 'Tombol tertarik ke kursor seperti magnet.' },
  { name: 'SpotlightCard', lib: 'React', file: 'SpotlightCard.jsx', desc: 'Cahaya senter mengikuti kursor di atas kartu.' },
  { name: 'TiltCard', lib: 'Motion', file: 'TiltCard.jsx', desc: 'Kartu miring 3D mengikuti mouse.' },
  { name: 'AuroraBackground', lib: 'Tailwind', file: 'AuroraBackground.jsx', desc: 'Latar warna bergerak yang di-blur.' },
  { name: 'ScrollReveal', lib: 'GSAP', file: 'ScrollReveal.jsx', desc: 'Kata menyala mengikuti scroll.' },
  { name: 'HorizontalScroll', lib: 'GSAP', file: 'HorizontalScroll.jsx', desc: 'Scroll ke bawah, konten jalan ke samping.' },
  { name: 'Scene3D', lib: 'R3F', file: 'Scene3D.jsx', desc: 'Bola 3D yang meleleh dan ikut kursor.' },
]

const steps = [
  { n: '01', t: 'Install alat', d: 'VS Code, Node.js LTS, dan Git. Semuanya gratis.' },
  { n: '02', t: 'Jalankan', d: 'npm install lalu npm run dev. Buka localhost:5173.' },
  { n: '03', t: 'Utak-atik', d: 'Ubah angka, warna, teks di folder src/components/effects.' },
  { n: '04', t: 'Tambah AI', d: 'Sambungkan Ollama atau Gemini gratis lewat file .env.' },
  { n: '05', t: 'Online-kan', d: 'Push ke GitHub, import ke Vercel. Gratis.' },
]

function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 25 })
  return <motion.div style={{ scaleX }} className="fixed inset-x-0 top-0 z-50 h-1 origin-left bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400" />
}

function Section({ id, eyebrow, title, children, className = '' }) {
  return (
    <section id={id} className={`mx-auto max-w-6xl px-6 py-24 ${className}`}>
      <p className="text-sm font-semibold uppercase tracking-widest text-violet-400">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">{title}</h2>
      <div className="mt-10">{children}</div>
    </section>
  )
}

export default function App() {
  return (
    <>
      <ScrollProgress />

      <nav className="fixed inset-x-0 top-4 z-40 mx-auto flex w-fit gap-1 rounded-full border border-white/10 bg-zinc-950/60 p-1 text-sm backdrop-blur">
        {[
          ['#efek', 'Efek'],
          ['#ai', 'Generative UI'],
          ['#belajar', 'Belajar'],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full px-4 py-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-white">
            {label}
          </a>
        ))}
      </nav>

      {/* HERO */}
      <AuroraBackground className="min-h-screen">
        <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-8 px-6 pt-20 lg:grid-cols-2">
          <div>
            <motion.span
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-block rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-zinc-300"
            >
              100% gratis &amp; open source
            </motion.span>
            <h1 className="mt-5 text-5xl font-black leading-[1.05] tracking-tight sm:text-7xl" style={{ perspective: 600 }}>
              <SplitText text="Bikin web" />
              <br />
              <ShinyText>
                <SplitText text="yang memukau." delay={0.35} />
              </ShinyText>
            </h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              className="mt-6 max-w-md text-lg text-zinc-400"
            >
              Starter project berisi efek animasi, 3D, dan Generative UI seperti yang sering kamu lihat di YouTube. Tinggal dipelajari dan dimodifikasi.
            </motion.p>
            <div className="mt-8 flex flex-wrap gap-4">
              <a href="#efek">
                <MagneticButton className="bg-white text-zinc-950 hover:bg-violet-200">Lihat efek</MagneticButton>
              </a>
              <a href="#ai">
                <MagneticButton className="border border-white/20 text-white hover:bg-white/10">Coba AI ✨</MagneticButton>
              </a>
            </div>
          </div>
          <Suspense fallback={<div className="h-[420px]" />}>
            <Scene3D className="h-[360px] sm:h-[480px]" />
          </Suspense>
        </div>
      </AuroraBackground>

      <div className="border-y border-white/5 py-6">
        <Marquee items={tools} />
      </div>

      {/* STATS */}
      <section className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-6 py-20 sm:grid-cols-4">
        {[
          [8, '', 'komponen efek'],
          [6, '', 'blok Generative UI'],
          [0, '', 'rupiah biaya'],
          [100, '%', 'open source'],
        ].map(([to, suf, label]) => (
          <div key={label} className="text-center">
            <CountUp to={to} suffix={suf} className="text-5xl font-black text-white" />
            <p className="mt-2 text-sm text-zinc-400">{label}</p>
          </div>
        ))}
      </section>

      {/* EFFECTS */}
      <Section id="efek" eyebrow="Komponen siap pakai" title="Semua efek ada di satu folder">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {effects.map((e, i) => (
            <motion.div
              key={e.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ delay: (i % 4) * 0.08 }}
            >
              <TiltCard>
                <SpotlightCard className="h-full">
                  <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-xs text-violet-300">{e.lib}</span>
                  <h3 className="mt-3 text-lg font-semibold">{e.name}</h3>
                  <p className="mt-1 text-sm text-zinc-400">{e.desc}</p>
                  <code className="mt-4 block text-xs text-zinc-500">effects/{e.file}</code>
                </SpotlightCard>
              </TiltCard>
            </motion.div>
          ))}
        </div>
      </Section>

      {/* GSAP SCROLL REVEAL */}
      <section className="mx-auto max-w-5xl px-6 py-32">
        <ScrollReveal
          className="text-3xl font-bold leading-snug sm:text-5xl"
          text="Scroll pelan-pelan. Setiap kata menyala mengikuti posisi scroll kamu. Ini dibuat dengan GSAP ScrollTrigger, library yang sekarang gratis 100% termasuk semua plugin premiumnya."
        />
      </section>

      {/* GSAP HORIZONTAL */}
      <HorizontalScroll>
        <div className="w-[80vw] max-w-md shrink-0">
          <p className="text-sm font-semibold uppercase tracking-widest text-violet-400">GSAP pin + scrub</p>
          <h2 className="mt-2 text-4xl font-bold sm:text-6xl">Jalur belajar →</h2>
          <p className="mt-4 text-zinc-400">Scroll ke bawah, kartu bergerak ke samping.</p>
        </div>
        {steps.map((s) => (
          <div key={s.n} className="flex h-[55vh] w-[75vw] max-w-sm shrink-0 flex-col justify-between rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-transparent p-8">
            <span className="text-6xl font-black text-white/10">{s.n}</span>
            <div>
              <h3 className="text-2xl font-bold">{s.t}</h3>
              <p className="mt-2 text-zinc-400">{s.d}</p>
            </div>
          </div>
        ))}
      </HorizontalScroll>

      {/* GENERATIVE UI */}
      <Section id="ai" eyebrow="Generative UI" title={<>Tulis prompt, <ShinyText>AI menyusun UI-nya</ShinyText></>}>
        <p className="-mt-6 mb-8 max-w-2xl text-zinc-400">
          AI mengembalikan data JSON (jenis blok + teks), lalu React merendernya dengan komponen beranimasi. Tanpa API key, ini jalan di mode demo.
          Sambungkan Ollama (lokal) atau Gemini (free tier) untuk AI asli.
        </p>
        <GenerativeUI />
      </Section>

      {/* LEARN */}
      <Section id="belajar" eyebrow="Peta belajar gratis" title="Mulai dari mana?">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            ['Dasar', ['HTML, CSS, JavaScript: freeCodeCamp', 'React: react.dev/learn', 'Tailwind: tailwindcss.com/docs']],
            ['Efek', ['Motion: motion.dev/docs', 'GSAP: gsap.com/resources', 'React Three Fiber: r3f.docs.pmnd.rs']],
            ['Inspirasi & AI', ['React Bits, Magic UI, Aceternity UI, shadcn/ui', 'Vercel AI SDK: ai-sdk.dev', 'Ollama: ollama.com']],
          ].map(([title, list]) => (
            <SpotlightCard key={title}>
              <h3 className="text-lg font-semibold">{title}</h3>
              <ul className="mt-3 space-y-2 text-sm text-zinc-400">
                {list.map((l) => (
                  <li key={l}>• {l}</li>
                ))}
              </ul>
            </SpotlightCard>
          ))}
        </div>
      </Section>

      <footer className="border-t border-white/5 py-10 text-center text-sm text-zinc-500">
        Dibuat dengan React + Vite + Tailwind + Motion + GSAP + R3F + AI SDK. Bebas dipakai dan dimodifikasi.
      </footer>
    </>
  )
}
