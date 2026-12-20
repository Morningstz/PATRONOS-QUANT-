// Halaman ini dirakit dari komponen Magic UI yang dipasang lewat registry shadcn:
//   npx shadcn@latest add @magicui/globe @magicui/bento-grid ...
// Itu persis yang dilakukan MCP shadcn / Magic UI saat Claude memakainya.
import { forwardRef, useRef, type ReactNode } from 'react'
import {
  BookOpen,
  Boxes,
  Code2,
  Globe2,
  Home,
  Layers,
  MonitorSmartphone,
  Sparkles,
  Terminal as TerminalIcon,
  User,
} from 'lucide-react'
import { motion } from 'motion/react'
import { AuroraText } from '@/components/ui/aurora-text'
import { WordRotate } from '@/components/ui/word-rotate'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import { ConfettiButton } from '@/components/ui/confetti'
import { LightRays } from '@/components/ui/light-rays'
import { Particles } from '@/components/ui/particles'
import { AnimatedBeam } from '@/components/ui/animated-beam'
import { BentoCard, BentoGrid } from '@/components/ui/bento-grid'
import { Globe } from '@/components/ui/globe'
import { OrbitingCircles } from '@/components/ui/orbiting-circles'
import { Terminal, TypingAnimation, AnimatedSpan } from '@/components/ui/terminal'
import { Meteors } from '@/components/ui/meteors'
import { NumberTicker } from '@/components/ui/number-ticker'
import { MagicCard } from '@/components/ui/magic-card'
import { BorderBeam } from '@/components/ui/border-beam'
import { RetroGrid } from '@/components/ui/retro-grid'
import { Dock, DockIcon } from '@/components/ui/dock'
import { cn } from '@/lib/utils'

const ORANGE = '#ff6b2c'
const SKY = '#7cc4ff'

const Node = forwardRef<HTMLDivElement, { children: ReactNode; label: string; className?: string }>(
  ({ children, label, className }, ref) => (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={ref}
        className={cn('z-10 flex size-14 items-center justify-center rounded-2xl border border-border bg-card text-sm font-bold shadow-[0_0_30px_-10px_#ff6b2c]', className)}
      >
        {children}
      </div>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  ),
)

// Diagram: kamu -> Claude -> 4 MCP -> website
function FlowDiagram() {
  const box = useRef<HTMLDivElement>(null)
  const you = useRef<HTMLDivElement>(null)
  const claude = useRef<HTMLDivElement>(null)
  const site = useRef<HTMLDivElement>(null)
  const m1 = useRef<HTMLDivElement>(null)
  const m2 = useRef<HTMLDivElement>(null)
  const m3 = useRef<HTMLDivElement>(null)
  const m4 = useRef<HTMLDivElement>(null)
  const mcps = [
    { ref: m1, label: 'shadcn', icon: <Boxes className="size-6" /> },
    { ref: m2, label: 'Magic UI', icon: <Sparkles className="size-6" /> },
    { ref: m3, label: 'Context7', icon: <BookOpen className="size-6" /> },
    { ref: m4, label: 'Playwright', icon: <MonitorSmartphone className="size-6" /> },
  ]
  return (
    <div ref={box} className="relative mx-auto flex w-full max-w-4xl items-center justify-between gap-4 rounded-3xl border border-border bg-card/40 p-6 sm:p-12">
      <Node ref={you} label="Kamu"><User className="size-6" /></Node>
      <Node ref={claude} label="Claude" className="size-20 bg-primary text-primary-foreground">AI</Node>
      <div className="flex flex-col gap-4">
        {mcps.map((m) => (
          <Node key={m.label} ref={m.ref} label={m.label}>{m.icon}</Node>
        ))}
      </div>
      <Node ref={site} label="Website" className="size-20"><Globe2 className="size-8" style={{ color: SKY }} /></Node>
      <AnimatedBeam containerRef={box} fromRef={you} toRef={claude} gradientStartColor={ORANGE} gradientStopColor={SKY} />
      {mcps.map((m, i) => (
        <AnimatedBeam key={m.label} containerRef={box} fromRef={claude} toRef={m.ref} curvature={(1.5 - i) * 30} delay={i * 0.3} gradientStartColor={ORANGE} gradientStopColor={SKY} />
      ))}
      {mcps.map((m, i) => (
        <AnimatedBeam key={m.label + 'o'} containerRef={box} fromRef={m.ref} toRef={site} curvature={(i - 1.5) * 30} delay={1 + i * 0.3} gradientStartColor={SKY} gradientStopColor={ORANGE} />
      ))}
    </div>
  )
}

const GLOBE = {
  width: 800,
  height: 800,
  onRender: () => {},
  devicePixelRatio: 2,
  phi: 0,
  theta: 0.2,
  dark: 1,
  diffuse: 1.2,
  mapSamples: 16000,
  mapBrightness: 6,
  baseColor: [0.3, 0.32, 0.36] as [number, number, number],
  markerColor: [1, 0.42, 0.17] as [number, number, number],
  glowColor: [0.49, 0.77, 1] as [number, number, number],
  markers: [
    { location: [-6.2, 106.85] as [number, number], size: 0.1 },
    { location: [-6.91, 107.61] as [number, number], size: 0.06 },
    { location: [-7.25, 112.75] as [number, number], size: 0.06 },
    { location: [-8.65, 115.22] as [number, number], size: 0.05 },
    { location: [3.59, 98.67] as [number, number], size: 0.05 },
    { location: [1.35, 103.82] as [number, number], size: 0.05 },
  ],
}

const libs = ['Motion', 'GSAP', 'Tailwind', 'R3F', 'React', 'Vite']

const features = [
  {
    Icon: Boxes,
    name: 'shadcn MCP',
    description: 'Claude mencari dan memasang komponen dasar: tombol, form, dialog, tabel. Semua kode masuk ke project kamu.',
    href: 'https://ui.shadcn.com/docs/mcp',
    cta: 'Dokumentasi',
    className: 'col-span-3 lg:col-span-1',
    background: (
      <Terminal className="absolute right-3 top-3 h-auto max-w-[85%] origin-top-right scale-90 text-xs [mask-image:linear-gradient(to_top,transparent_5%,#000_45%)]" startOnView>
        <TypingAnimation>&gt; npx shadcn add @magicui/globe</TypingAnimation>
        <AnimatedSpan className="text-green-400">✔ Checking registry.</AnimatedSpan>
        <AnimatedSpan className="text-green-400">✔ Installing dependencies.</AnimatedSpan>
        <AnimatedSpan className="text-sky-300">ℹ Created src/components/ui/globe.tsx</AnimatedSpan>
      </Terminal>
    ),
  },
  {
    Icon: Sparkles,
    name: 'Magic UI MCP',
    description: '258 komponen dan contoh animasi siap pakai. Globe di kanan ini salah satunya, bisa diputar dengan mouse.',
    href: 'https://magicui.design/docs/mcp',
    cta: 'Lihat katalog',
    className: 'col-span-3 lg:col-span-2',
    background: <Globe config={GLOBE} className="top-0 h-[600px] w-[600px] translate-x-1/3 opacity-90 [mask-image:linear-gradient(to_top,transparent_25%,#000_70%)] lg:left-auto lg:right-0" />,
  },
  {
    Icon: BookOpen,
    name: 'Context7',
    description: 'Dokumentasi terbaru semua library, jadi kode Claude tidak memakai API yang sudah usang.',
    href: 'https://context7.com',
    cta: 'Buka Context7',
    className: 'col-span-3 lg:col-span-2',
    background: (
      <div className="absolute right-0 top-0 flex h-[300px] w-[300px] items-center justify-center lg:right-10">
        <OrbitingCircles radius={110} iconSize={64}>
          {libs.map((l) => (
            <span key={l} className="rounded-full border border-border bg-background px-2 py-1 font-mono text-[11px]">{l}</span>
          ))}
        </OrbitingCircles>
        <OrbitingCircles radius={50} reverse iconSize={30}>
          <BookOpen className="size-5" style={{ color: ORANGE }} />
          <Layers className="size-5" style={{ color: SKY }} />
        </OrbitingCircles>
      </div>
    ),
  },
  {
    Icon: MonitorSmartphone,
    name: 'Playwright MCP',
    description: 'Claude membuka website buatannya sendiri, ambil screenshot desktop dan HP, lalu memperbaiki yang jelek.',
    href: 'https://github.com/microsoft/playwright-mcp',
    cta: 'GitHub',
    className: 'col-span-3 lg:col-span-1',
    background: (
      <div className="absolute inset-0 overflow-hidden">
        <Meteors number={14} />
      </div>
    ),
  },
]

const ideas = [
  ['Landing page produk', 'Hero 3D, harga, FAQ, testimoni asli kamu'],
  ['Dashboard trading', 'Grafik live, ticker angka, kartu glow'],
  ['Portofolio pribadi', 'Bento grid, dock seperti macOS, globe'],
  ['Toko online', 'Kartu produk tilt, keranjang animasi, confetti saat checkout'],
]

export default function McpShowcase() {
  return (
    <div className="dark">
      {/* HERO */}
      <section className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-5 text-center">
        <LightRays color="rgba(255,107,44,0.25)" count={8} />
        <Particles className="absolute inset-0" quantity={90} color="#ffffff" ease={60} />
        <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="relative z-10 rounded-full border border-border bg-card/60 px-4 py-1 font-mono text-xs text-muted-foreground">
          Semua komponen di halaman ini dipasang lewat registry shadcn + Magic UI
        </motion.p>
        <h1 className="relative z-10 mt-6 max-w-4xl text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl">
          Website ini dirakit dari <AuroraText colors={[ORANGE, '#ffb347', SKY, ORANGE]}>MCP gratis</AuroraText>
        </h1>
        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-2 text-xl text-muted-foreground sm:text-2xl">
          <span>Bisa untuk</span>
          <WordRotate className="font-bold text-foreground" words={['landing page', 'dashboard', 'portofolio', 'toko online', 'aplikasi web']} />
        </div>
        <div className="relative z-10 mt-10 flex flex-wrap justify-center gap-4">
          <a href="#cara">
            <ShimmerButton background={ORANGE} shimmerColor="#ffffff" className="font-semibold text-[#0e1116]">Lihat cara kerjanya</ShimmerButton>
          </a>
          <ConfettiButton className="h-auto rounded-full border border-border bg-card px-6 py-3 font-semibold text-foreground hover:bg-muted">Tekan aku 🎉</ConfettiButton>
        </div>
      </section>

      {/* FLOW */}
      <section id="cara" className="mx-auto max-w-6xl px-5 py-24">
        <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">Cara kerjanya</h2>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Kamu menulis permintaan. Claude memanggil MCP untuk mengambil komponen, membaca dokumentasi terbaru, dan mengecek tampilan. Hasilnya kode website di project kamu.
        </p>
        <div className="mt-10"><FlowDiagram /></div>
      </section>

      {/* BENTO */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">Empat MCP gratis, empat kekuatan</h2>
        <p className="mt-3 max-w-xl text-muted-foreground">Arahkan mouse ke tiap kartu.</p>
        <BentoGrid className="mt-10">
          {features.map((f) => (
            <BentoCard key={f.name} {...f} />
          ))}
        </BentoGrid>
      </section>

      {/* NUMBERS */}
      <section className="mx-auto grid max-w-6xl grid-cols-2 gap-5 px-5 py-16 sm:grid-cols-4">
        {[
          [258, 'komponen & contoh Magic UI'],
          [17, 'komponen dipakai di halaman ini'],
          [4, 'MCP gratis'],
          [0, 'rupiah biaya'],
        ].map(([v, l]) => (
          <MagicCard key={l} className="rounded-2xl p-6" gradientColor="#ff6b2c33">
            <NumberTicker value={v as number} className="text-5xl font-bold text-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">{l}</p>
          </MagicCard>
        ))}
      </section>

      {/* INSTALL TERMINAL */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-24 lg:grid-cols-2">
        <div>
          <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">Pasang di laptop kamu</h2>
          <p className="mt-3 text-muted-foreground">
            Jalankan di terminal setelah install Claude Code. Atau buka folder <code className="font-mono text-foreground">web-starter</code>, semuanya sudah terdaftar di <code className="font-mono text-foreground">.mcp.json</code>.
          </p>
        </div>
        <div className="relative overflow-hidden rounded-xl">
          <Terminal className="max-w-none font-mono text-xs sm:text-sm">
            <TypingAnimation>&gt; npx shadcn@latest mcp init --client claude</TypingAnimation>
            <AnimatedSpan className="text-green-400">✔ shadcn MCP siap</AnimatedSpan>
            <TypingAnimation>&gt; claude mcp add magicui -- npx -y @magicuidesign/mcp@latest</TypingAnimation>
            <AnimatedSpan className="text-green-400">✔ Magic UI MCP siap</AnimatedSpan>
            <TypingAnimation>&gt; claude mcp add --transport http context7 https://mcp.context7.com/mcp</TypingAnimation>
            <AnimatedSpan className="text-green-400">✔ Context7 siap</AnimatedSpan>
            <TypingAnimation>&gt; claude mcp add playwright -- npx -y @playwright/mcp@latest</TypingAnimation>
            <AnimatedSpan className="text-green-400">✔ Playwright siap</AnimatedSpan>
          </Terminal>
          <BorderBeam size={120} duration={8} colorFrom={ORANGE} colorTo={SKY} />
        </div>
      </section>

      {/* IDEAS */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">Coba minta Claude membuat…</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {ideas.map(([t, d]) => (
            <MagicCard key={t} className="rounded-2xl p-6" gradientColor="#7cc4ff22">
              <h3 className="text-2xl font-bold">{t}</h3>
              <p className="mt-2 text-muted-foreground">{d}</p>
            </MagicCard>
          ))}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative flex h-[70svh] flex-col items-center justify-center overflow-hidden px-5 pb-28 text-center">
        <RetroGrid lightLineColor={ORANGE} darkLineColor={ORANGE} opacity={0.4} />
        <h2 className="relative z-10 text-5xl font-bold tracking-tight sm:text-7xl">Giliran kamu.</h2>
        <p className="relative z-10 mt-4 max-w-md text-muted-foreground">Tulis: "Buatkan website ... pakai skill modern-motion-web dan MCP Magic UI."</p>
        <div className="absolute inset-x-0 bottom-6 z-40 flex justify-center">
          <Dock iconMagnification={64} iconDistance={120} className="border-border bg-card/80 backdrop-blur">
            {[
              [Home, '#'],
              [Layers, '#cara'],
              [TerminalIcon, '#'],
              [Code2, 'https://github.com/Morningstz/PATRONOS-QUANT-/tree/claude/project-thread-fxjeld/web-starter'],
            ].map(([Icon, href], i) => {
              const I = Icon as typeof Home
              return (
                <DockIcon key={i}>
                  <a href={href as string} aria-label="link" className="flex size-full items-center justify-center"><I className="size-5" /></a>
                </DockIcon>
              )
            })}
          </Dock>
        </div>
      </footer>
    </div>
  )
}
