import { motion } from 'motion/react'
import SpotlightCard from '../components/effects/SpotlightCard.jsx'

// "Registry": nama blok dari AI -> komponen React.
// Mau blok baru? Tambahkan di sini DAN di enum `type` pada server/generate-ui.js.
export const themeColors = {
  violet: { text: 'text-violet-300', bg: 'bg-violet-500', glow: 'rgba(139,92,246,0.25)', from: 'from-violet-500/30' },
  emerald: { text: 'text-emerald-300', bg: 'bg-emerald-500', glow: 'rgba(16,185,129,0.25)', from: 'from-emerald-500/30' },
  amber: { text: 'text-amber-300', bg: 'bg-amber-500', glow: 'rgba(245,158,11,0.25)', from: 'from-amber-500/30' },
  sky: { text: 'text-sky-300', bg: 'bg-sky-500', glow: 'rgba(14,165,233,0.25)', from: 'from-sky-500/30' },
  rose: { text: 'text-rose-300', bg: 'bg-rose-500', glow: 'rgba(244,63,94,0.25)', from: 'from-rose-500/30' },
}

const item = {
  hidden: { opacity: 0, y: 20 },
  show: (i) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08 } }),
}

function Hero({ b, c }) {
  return (
    <div className={`rounded-3xl bg-gradient-to-br ${c.from} to-transparent p-8 sm:p-12`}>
      <h3 className="text-3xl font-bold tracking-tight sm:text-5xl">{b.heading}</h3>
      {b.text && <p className="mt-4 max-w-xl text-zinc-300">{b.text}</p>}
      <button className={`mt-6 rounded-full ${c.bg} px-6 py-2.5 font-semibold text-zinc-950`}>Mulai</button>
    </div>
  )
}

function Stats({ b, c }) {
  return (
    <div>
      <h4 className="mb-4 text-lg font-semibold text-zinc-400">{b.heading}</h4>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {b.items.map((it, i) => (
          <motion.div key={i} custom={i} variants={item} initial="hidden" animate="show" className="rounded-2xl border border-white/10 p-5">
            <div className={`text-3xl font-bold ${c.text}`}>{it.value}</div>
            <div className="mt-1 text-sm text-zinc-400">{it.label}</div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function Features({ b, c }) {
  return (
    <div>
      <h4 className="text-2xl font-bold">{b.heading}</h4>
      {b.text && <p className="mt-1 text-zinc-400">{b.text}</p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {b.items.map((it, i) => (
          <motion.div key={i} custom={i} variants={item} initial="hidden" animate="show">
            <SpotlightCard color={c.glow} className="h-full">
              {it.value && <div className="text-2xl">{it.value}</div>}
              <div className="mt-2 font-semibold">{it.label}</div>
              {it.description && <p className="mt-1 text-sm text-zinc-400">{it.description}</p>}
            </SpotlightCard>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function Pricing({ b, c }) {
  const mid = Math.floor(b.items.length / 2)
  return (
    <div>
      <h4 className="text-2xl font-bold">{b.heading}</h4>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {b.items.map((it, i) => (
          <motion.div
            key={i}
            custom={i}
            variants={item}
            initial="hidden"
            animate="show"
            whileHover={{ y: -6 }}
            className={`rounded-2xl border p-6 ${i === mid ? `border-transparent ${c.bg} text-zinc-950` : 'border-white/10'}`}
          >
            <div className="font-semibold">{it.label}</div>
            <div className="mt-2 text-3xl font-bold">{it.value}</div>
            {it.description && <p className={`mt-1 text-sm ${i === mid ? 'text-zinc-900' : 'text-zinc-400'}`}>{it.description}</p>}
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function Testimonial({ b, c }) {
  return (
    <figure className="rounded-2xl border border-white/10 p-8 text-center">
      <blockquote className="text-xl font-medium italic sm:text-2xl">{b.heading}</blockquote>
      {b.text && <figcaption className={`mt-3 text-sm ${c.text}`}>{b.text}</figcaption>}
    </figure>
  )
}

function Cta({ b, c }) {
  return (
    <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-white/10 p-8 sm:flex-row">
      <div>
        <h4 className="text-2xl font-bold">{b.heading}</h4>
        {b.text && <p className="text-zinc-400">{b.text}</p>}
      </div>
      <button className={`rounded-full ${c.bg} px-6 py-2.5 font-semibold text-zinc-950`}>Daftar gratis</button>
    </div>
  )
}

export const registry = { hero: Hero, stats: Stats, features: Features, pricing: Pricing, testimonial: Testimonial, cta: Cta }
