import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  useAnimationFrame,
  wrap,
} from 'motion/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import Lenis from 'lenis'
import MagneticButton from '../components/effects/MagneticButton.jsx'
import TiltCard from '../components/effects/TiltCard.jsx'

gsap.registerPlugin(ScrollTrigger, useGSAP)
const Cup3D = lazy(() => import('./Cup3D.jsx'))

// ---------- Data (brand fiktif, contoh isi) ----------
const origins = ['Malabar', 'Gayo', 'Toraja', 'Kintamani', 'Flores Bajawa', 'Kerinci']

const steps = [
  { t: 'Petik merah', d: 'Hanya ceri kopi yang matang sempurna dipetik tangan.', art: 'cherry' },
  { t: 'Jemur 21 hari', d: 'Proses natural di rak bambu, dibalik setiap jam.', art: 'sun' },
  { t: 'Sangrai kecil', d: 'Batch 5 kg, profil disesuaikan per kebun.', art: 'fire' },
  { t: 'Seduh pelan', d: 'V60, tubruk, atau es kopi susu gula aren.', art: 'drip' },
]

const menu = [
  { id: 'aren', name: 'Es Kopi Aren', price: '28', tag: 'Paling laku', color: '#f4b81c', note: 'Espresso Gayo, susu segar, gula aren cair dari Garut.' },
  { id: 'v60', name: 'V60 Malabar', price: '35', tag: 'Manual brew', color: '#ff5a36', note: 'Natural process. Rasa nangka, cokelat, dan sedikit rempah.' },
  { id: 'tubruk', name: 'Tubruk Toraja', price: '22', tag: 'Klasik', color: '#fbf6ea', note: 'Diseduh langsung di gelas, ampas mengendap. Tebal dan hangat.' },
  { id: 'tonic', name: 'Kopi Tonik Jeruk', price: '38', tag: 'Baru', color: '#9fd8b1', note: 'Espresso Kintamani di atas tonik dan kulit jeruk Pontianak.' },
]

const reasons = [
  { t: 'Langsung dari petani', d: 'Kami beli ceri kopi di atas harga pasar dari 14 kelompok tani.', bg: '#f4b81c', fg: '#0d2b1f' },
  { t: 'Sangrai setiap Senin', d: 'Biji yang kamu terima tidak pernah lebih tua dari 7 hari.', bg: '#ff5a36', fg: '#0d2b1f' },
  { t: 'Buka sampai senja', d: 'Jam 07.00 sampai matahari terbenam. Lalu kami pulang.', bg: '#fbf6ea', fg: '#0d2b1f' },
]

// ---------- Smooth scroll (Lenis) yang tersambung ke GSAP ----------
function useLenis() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ lerp: 0.09 })
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (t) => lenis.raf(t * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
    }
  }, [])
}

// ---------- Preloader: angka 0 sampai 100 lalu tirai naik ----------
function Preloader({ onDone }) {
  const ref = useRef(null)
  useGSAP(
    () => {
      const n = { v: 0 }
      gsap
        .timeline({ onComplete: onDone })
        .to(n, {
          v: 100,
          duration: 1.4,
          ease: 'power2.inOut',
          onUpdate: () => (ref.current.querySelector('.num').textContent = Math.round(n.v)),
        })
        .to('.bar', { scaleX: 1, duration: 1.4, ease: 'power2.inOut' }, 0)
        .to(ref.current, { yPercent: -100, duration: 0.9, ease: 'expo.inOut' }, '+=0.15')
    },
    { scope: ref },
  )
  return (
    <div ref={ref} className="fixed inset-0 z-[70] flex flex-col justify-end bg-saffron p-6 text-forest sm:p-10">
      <div className="num font-display text-[28vw] font-black leading-none sm:text-[18vw]">0</div>
      <div className="bar mt-4 h-2 origin-left scale-x-0 bg-forest" />
    </div>
  )
}

// ---------- Kursor kustom ----------
function Cursor() {
  const x = useSpring(useMotionValue(-100), { stiffness: 500, damping: 40 })
  const y = useSpring(useMotionValue(-100), { stiffness: 500, damping: 40 })
  const [label, setLabel] = useState('')
  useEffect(() => {
    const move = (e) => {
      x.set(e.clientX)
      y.set(e.clientY)
      setLabel(e.target.closest?.('[data-cursor]')?.dataset.cursor || '')
    }
    addEventListener('pointermove', move)
    return () => removeEventListener('pointermove', move)
  }, [x, y])
  return (
    <motion.div
      aria-hidden
      className="cursor pointer-events-none fixed left-0 top-0 z-[65] flex items-center justify-center rounded-full bg-saffron font-display text-[11px] font-bold text-forest mix-blend-normal"
      style={{ x, y, translateX: '-50%', translateY: '-50%' }}
      animate={{ width: label ? 92 : 14, height: label ? 92 : 14 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
    >
      {label}
    </motion.div>
  )
}

// ---------- Navigasi yang sembunyi saat scroll ke bawah ----------
function Nav() {
  const { scrollY } = useScroll()
  const [hidden, setHidden] = useState(false)
  useMotionValueEvent(scrollY, 'change', (v) => setHidden(v > 200 && v > (scrollY.getPrevious() ?? 0)))
  return (
    <motion.header
      animate={{ y: hidden ? -100 : 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-5 py-4 sm:px-10"
    >
      <a href="#top" className="font-display text-lg font-black tracking-tight">
        kopi<span className="text-saffron">senja</span>
      </a>
      <nav className="hidden gap-8 text-sm md:flex">
        {[['#proses', 'Proses'], ['#menu', 'Menu'], ['#kenapa', 'Kenapa kami']].map(([h, l]) => (
          <a key={h} href={h} className="group relative">
            {l}
            <span className="absolute -bottom-1 left-0 h-px w-full origin-right scale-x-0 bg-saffron transition-transform duration-300 group-hover:origin-left group-hover:scale-x-100" />
          </a>
        ))}
      </nav>
      <MagneticButton data-cursor="Pesan" className="bg-tomato px-5 py-2 text-sm text-forest">
        Pesan
      </MagneticButton>
    </motion.header>
  )
}

// ---------- Hero ----------
function Hero({ ready }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const sunY = useTransform(scrollYProgress, [0, 1], ['0%', '60%'])
  const textY = useTransform(scrollYProgress, [0, 1], ['0%', '-25%'])
  const lines = ['Diseduh', 'pelan,', 'diminum', 'sampai senja.']

  return (
    <section ref={ref} id="top" className="relative min-h-[100svh] overflow-hidden pt-24">
      {/* matahari terbenam + bukit (parallax) */}
      <motion.div style={{ y: sunY }} className="absolute right-[-10vw] top-[18vh] h-[70vmin] w-[70vmin] rounded-full bg-gradient-to-b from-saffron to-tomato opacity-90" />
      <svg className="absolute inset-x-0 bottom-0 h-[38vh] w-full" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden>
        <path d="M0 260 C 240 150 420 210 640 170 S 1080 90 1440 200 V400 H0Z" fill="#164534" />
        <path d="M0 320 C 300 250 520 300 760 260 S 1200 240 1440 290 V400 H0Z" fill="#0d2b1f" />
      </svg>

      <div className="relative mx-auto grid max-w-[1400px] items-center gap-4 px-5 sm:px-10 lg:grid-cols-[1.2fr_1fr]">
        <motion.h1 style={{ y: textY }} className="font-display text-[13vw] font-black leading-[0.92] tracking-tight lg:text-[7.2vw]">
          {lines.map((l, i) => (
            <span key={l} className="block overflow-hidden pb-[0.06em]">
              <motion.span
                className={`block ${i === 3 ? 'text-saffron' : ''}`}
                initial={{ y: '110%' }}
                animate={ready ? { y: 0 } : {}}
                transition={{ delay: 0.1 + i * 0.09, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              >
                {l}
              </motion.span>
            </span>
          ))}
        </motion.h1>
        <Suspense fallback={<div className="h-[50vh]" />}>
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={ready ? { opacity: 1, scale: 1 } : {}} transition={{ delay: 0.5, duration: 1 }}>
            <Cup3D className="h-[46vh] lg:h-[70vh]" />
          </motion.div>
        </Suspense>
      </div>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={ready ? { opacity: 1, y: 0 } : {}}
        transition={{ delay: 0.9 }}
        className="relative mx-5 mt-2 max-w-sm text-lg text-milk/80 sm:mx-10"
      >
        Roastery kecil di Dago, Bandung. Biji kopi dari enam gunung di Indonesia, disangrai setiap Senin.
      </motion.p>
    </section>
  )
}

// ---------- Marquee yang miring mengikuti kecepatan scroll ----------
function VelocityMarquee({ items, base = 3 }) {
  const x = useMotionValue(0)
  const { scrollY } = useScroll()
  const vel = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 })
  const skew = useTransform(vel, [-2000, 2000], [12, -12])
  const factor = useTransform(vel, [-1000, 0, 1000], [-4, 1, 4], { clamp: false })
  const xPct = useTransform(x, (v) => `${wrap(-50, 0, v)}%`)
  useAnimationFrame((_, delta) => x.set(x.get() - base * (delta / 1000) * factor.get()))
  const row = [...items, ...items]
  return (
    <div className="overflow-hidden border-y border-milk/15 bg-saffron py-5 text-forest">
      <motion.div style={{ x: xPct, skewX: skew }} className="flex w-max">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-8 pr-8 font-display text-4xl font-black sm:text-6xl">
            {t} <span className="text-tomato">✺</span>
          </span>
        ))}
      </motion.div>
    </div>
  )
}

// ---------- Teks yang menyala mengikuti scroll (GSAP scrub) ----------
function Manifesto() {
  const ref = useRef(null)
  useGSAP(
    () => {
      gsap.fromTo('.w', { opacity: 0.15 }, {
        opacity: 1, stagger: 0.08, ease: 'none',
        scrollTrigger: { trigger: ref.current, start: 'top 75%', end: 'bottom 50%', scrub: true },
      })
    },
    { scope: ref },
  )
  const text = 'Kami percaya kopi enak tidak perlu rumit. Cukup biji yang jujur, sangrai yang sabar, dan tempat duduk menghadap barat.'
  return (
    <section className="mx-auto max-w-5xl px-5 py-32 sm:px-10">
      <p ref={ref} className="font-display text-3xl font-bold leading-tight sm:text-5xl">
        {text.split(' ').map((w, i) => (
          <span key={i} className={`w ${/senja|barat\.|sabar,|jujur,/.test(w) ? 'text-saffron' : ''}`}>{w} </span>
        ))}
      </p>
    </section>
  )
}

// ---------- Ilustrasi SVG kecil untuk setiap langkah ----------
function Art({ kind }) {
  const common = 'h-40 w-40 sm:h-56 sm:w-56'
  if (kind === 'cherry')
    return (
      <svg viewBox="0 0 200 200" className={common} aria-hidden>
        <path d="M100 20 C 90 60 70 80 60 110" stroke="#9fd8b1" strokeWidth="6" fill="none" />
        <path d="M100 20 C 115 60 130 85 140 115" stroke="#9fd8b1" strokeWidth="6" fill="none" />
        <ellipse cx="120" cy="45" rx="30" ry="12" fill="#2f7a55" transform="rotate(-25 120 45)" />
        <circle cx="60" cy="130" r="30" fill="#ff5a36" />
        <circle cx="140" cy="135" r="30" fill="#e0452a" />
        <circle cx="52" cy="120" r="7" fill="#fbf6ea" opacity=".6" />
      </svg>
    )
  if (kind === 'sun')
    return (
      <svg viewBox="0 0 200 200" className={common} aria-hidden>
        <g className="origin-center animate-[spin_12s_linear_infinite]" style={{ transformBox: 'fill-box' }}>
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x="96" y="8" width="8" height="30" rx="4" fill="#f4b81c" transform={`rotate(${i * 30} 100 100)`} />
          ))}
        </g>
        <circle cx="100" cy="100" r="48" fill="#f4b81c" />
        <rect x="30" y="150" width="140" height="10" rx="5" fill="#a0703a" />
      </svg>
    )
  if (kind === 'fire')
    return (
      <svg viewBox="0 0 200 200" className={common} aria-hidden>
        <rect x="45" y="40" width="110" height="90" rx="14" fill="#fbf6ea" />
        <circle cx="100" cy="85" r="28" fill="#3b1d0e" />
        <path d="M70 175 C 60 150 85 140 80 120 C 100 135 105 150 100 175Z" fill="#ff5a36" className="animate-pulse" />
        <path d="M105 175 C 100 155 120 145 120 125 C 138 145 135 160 130 175Z" fill="#f4b81c" className="animate-pulse" />
      </svg>
    )
  return (
    <svg viewBox="0 0 200 200" className={common} aria-hidden>
      <path d="M50 40 H150 L115 95 H85 Z" fill="#fbf6ea" />
      <circle cx="100" cy="112" r="6" fill="#5a2e14" className="animate-bounce" />
      <path d="M60 130 H140 V165 a15 15 0 0 1 -15 15 H75 a15 15 0 0 1 -15 -15Z" fill="#f4b81c" />
    </svg>
  )
}

// ---------- Section pin: scroll ke bawah, langkah jalan ke samping ----------
function Process() {
  const wrapRef = useRef(null)
  const track = useRef(null)
  useGSAP(
    () => {
      const dist = () => track.current.scrollWidth - innerWidth
      const tween = gsap.to(track.current, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: { trigger: wrapRef.current, pin: true, scrub: 1, end: () => '+=' + dist(), invalidateOnRefresh: true },
      })
      gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: wrapRef.current, start: 'top top', end: () => '+=' + dist(), scrub: true } })
      gsap.utils.toArray('.step-art').forEach((el) => {
        gsap.from(el, { rotate: -25, scale: 0.6, scrollTrigger: { trigger: el, containerAnimation: tween, start: 'left 90%', end: 'left 40%', scrub: true } })
      })
    },
    { scope: wrapRef },
  )
  return (
    <section id="proses" ref={wrapRef} className="relative overflow-hidden bg-moss">
      <div className="progress absolute inset-x-0 top-0 h-1.5 origin-left scale-x-0 bg-saffron" />
      <div ref={track} className="flex h-[100svh] w-max items-center gap-6 px-5 sm:gap-10 sm:px-10">
        <div className="w-[85vw] max-w-xl shrink-0">
          <h2 className="font-display text-5xl font-black leading-none sm:text-7xl">
            Dari kebun<br />ke <span className="text-saffron">cangkir.</span>
          </h2>
          <p className="mt-6 max-w-sm text-milk/75">Empat langkah, sekitar tiga bulan. Scroll terus untuk ikut perjalanannya.</p>
        </div>
        {steps.map((s, i) => (
          <article key={s.t} className="flex h-[70svh] w-[80vw] max-w-md shrink-0 flex-col justify-between rounded-[2rem] bg-forest p-8">
            <span className="font-display text-sm text-saffron">Langkah {i + 1} dari 4</span>
            <div className="step-art self-center"><Art kind={s.art} /></div>
            <div>
              <h3 className="font-display text-3xl font-bold">{s.t}</h3>
              <p className="mt-2 text-milk/70">{s.d}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

// ---------- Menu: kartu tilt + modal yang "tumbuh" dari kartunya (layoutId) ----------
function Menu() {
  const [open, setOpen] = useState(null)
  const item = menu.find((m) => m.id === open)
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && setOpen(null)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])
  return (
    <section id="menu" className="mx-auto max-w-[1400px] px-5 py-32 sm:px-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h2 className="font-display text-5xl font-black sm:text-7xl">Menu</h2>
        <p className="max-w-xs text-milk/70">Klik salah satu minuman untuk melihat ceritanya. Harga dalam ribu rupiah.</p>
      </div>
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {menu.map((m, i) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 60 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ delay: i * 0.08, ease: [0.22, 1, 0.36, 1], duration: 0.8 }}>
            <TiltCard max={10}>
              <motion.button
                layoutId={`card-${m.id}`}
                onClick={() => setOpen(m.id)}
                data-cursor="Lihat"
                className="flex aspect-[3/4] w-full flex-col justify-between rounded-[2rem] p-6 text-left text-forest"
                style={{ background: m.color }}
              >
                <span className="w-fit rounded-full border border-forest/30 px-3 py-1 text-xs font-semibold">{m.tag}</span>
                <Glass color={m.id} />
                <span>
                  <motion.span layoutId={`name-${m.id}`} className="block font-display text-2xl font-bold leading-tight">{m.name}</motion.span>
                  <span className="mt-1 block font-display text-lg">{m.price}k</span>
                </span>
              </motion.button>
            </TiltCard>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {item && (
          <motion.div className="fixed inset-0 z-[55] flex items-center justify-center bg-forest/70 p-5 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div layoutId={`card-${item.id}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={item.name} className="w-full max-w-lg rounded-[2rem] p-8 text-forest" style={{ background: item.color }}>
              <motion.h3 layoutId={`name-${item.id}`} className="font-display text-4xl font-black">{item.name}</motion.h3>
              <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-4 text-lg">{item.note}</motion.p>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-8 flex items-center justify-between">
                <span className="font-display text-3xl font-bold">Rp{item.price}.000</span>
                <button onClick={() => setOpen(null)} className="rounded-full bg-forest px-5 py-2 font-semibold text-milk">Tutup</button>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function Glass({ color }) {
  // gelas kecil berbeda per minuman, digambar dengan SVG
  const fill = { aren: ['#c98a4b', '#fbf6ea'], v60: ['#3b1d0e', '#3b1d0e'], tubruk: ['#2a1206', '#2a1206'], tonic: ['#f4b81c', '#3b1d0e'] }[color]
  return (
    <svg viewBox="0 0 120 120" className="mx-auto h-28 w-28" aria-hidden>
      <path d="M30 20 H90 L82 105 a8 8 0 0 1 -8 7 H46 a8 8 0 0 1 -8 -7Z" fill="#ffffff55" stroke="#0d2b1f" strokeWidth="3" />
      <path d="M34 55 H86 L82 105 a8 8 0 0 1 -8 7 H46 a8 8 0 0 1 -8 -7Z" fill={fill[0]} />
      <path d="M33 45 H87 L86 55 H34Z" fill={fill[1]} />
    </svg>
  )
}

// ---------- Kartu yang bertumpuk (sticky + mengecil) ----------
function StackCard({ r, i, total, progress }) {
  const scale = useTransform(progress, [i / total, 1], [1, 1 - (total - i) * 0.05])
  return (
    <div className="sticky top-0 flex h-[100svh] items-center justify-center px-5">
      <motion.div style={{ scale, background: r.bg, color: r.fg, top: `${i * 28}px` }} className="relative flex h-[62svh] w-full max-w-4xl origin-top flex-col justify-between rounded-[2.5rem] p-8 sm:p-14">
        <span className="font-display text-sm">0{i + 1}</span>
        <div>
          <h3 className="font-display text-4xl font-black leading-none sm:text-6xl">{r.t}</h3>
          <p className="mt-4 max-w-md text-lg">{r.d}</p>
        </div>
      </motion.div>
    </div>
  )
}

function Reasons() {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  return (
    <section id="kenapa" ref={ref} className="relative">
      <h2 className="mx-auto max-w-[1400px] px-5 pt-10 font-display text-5xl font-black sm:px-10 sm:text-7xl">Kenapa kami?</h2>
      {reasons.map((r, i) => (
        <StackCard key={r.t} r={r} i={i} total={reasons.length} progress={scrollYProgress} />
      ))}
    </section>
  )
}

// ---------- Footer: huruf raksasa naik satu per satu ----------
function Footer() {
  const word = 'SENJA'
  return (
    <footer className="overflow-hidden bg-saffron px-5 pt-24 text-forest sm:px-10">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-8">
        <div>
          <p className="font-display text-3xl font-bold sm:text-5xl">Mampir sore ini?</p>
          <p className="mt-3 max-w-sm">Jl. Dago Atas (alamat contoh). Buka 07.00 sampai matahari terbenam.</p>
        </div>
        <MagneticButton data-cursor="Ayo" className="bg-forest px-8 py-4 text-lg text-milk">Lihat lokasi</MagneticButton>
      </div>
      <div className="mt-16 flex justify-between font-display text-[18.5vw] font-black leading-[0.78]" aria-label={word}>
        {[...word].map((c, i) => (
          <motion.span key={i} aria-hidden initial={{ y: '100%' }} whileInView={{ y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.07, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
            {c}
          </motion.span>
        ))}
      </div>
      <p className="py-4 text-center text-xs">Kopi Senja adalah brand fiktif, contoh dari web-starter. Dibuat dengan React, Motion, GSAP, Lenis, dan React Three Fiber.</p>
    </footer>
  )
}

export default function KopiApp() {
  const [ready, setReady] = useState(false)
  useLenis()
  return (
    <div className="grain">
      {!ready && <Preloader onDone={() => setReady(true)} />}
      <Cursor />
      <Nav />
      <main>
        <Hero ready={ready} />
        <VelocityMarquee items={origins} />
        <Manifesto />
        <Process />
        <Menu />
        <Reasons />
      </main>
      <Footer />
    </div>
  )
}
