import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { registry, themeColors } from './blocks.jsx'
import { demoSpec } from './demoSpec.js'

const examples = [
  'Landing page kedai kopi kekinian di Bandung dengan paket harga',
  'Website bot trading crypto otomatis',
  'Halaman aplikasi belajar bahasa Inggris untuk anak',
]

// Generative UI: user menulis prompt -> AI mengembalikan JSON (bukan HTML)
// -> kita render JSON itu menjadi komponen React yang sudah kita desain.
export default function GenerativeUI() {
  const [prompt, setPrompt] = useState(examples[0])
  const [spec, setSpec] = useState(null)
  const [loading, setLoading] = useState(false)
  const [source, setSource] = useState('')
  const [error, setError] = useState('')

  async function generate(e) {
    e?.preventDefault()
    if (!prompt.trim()) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/generate-ui`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.blocks) {
        setSpec(data)
        setSource('ai')
      } else {
        if (data?.error && !data?.demo) setError(data.error)
        throw new Error('fallback')
      }
    } catch {
      // Tidak ada server/AI (misal di GitHub Pages): pakai mode demo
      await new Promise((r) => setTimeout(r, 600))
      setSpec(demoSpec(prompt))
      setSource('demo')
    } finally {
      setLoading(false)
    }
  }

  const c = themeColors[spec?.theme] || themeColors.violet

  return (
    <div>
      <form onSubmit={generate} className="flex flex-col gap-3 sm:flex-row">
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Contoh: landing page toko sepatu dengan paket harga"
          className="flex-1 rounded-full border border-white/10 bg-white/5 px-5 py-3 outline-none ring-violet-500/50 placeholder:text-zinc-500 focus:ring-2"
        />
        <button
          disabled={loading}
          className="rounded-full bg-violet-500 px-6 py-3 font-semibold text-white transition hover:bg-violet-400 disabled:opacity-60"
        >
          {loading ? 'Membuat…' : 'Buat UI ✨'}
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {examples.map((ex) => (
          <button key={ex} onClick={() => setPrompt(ex)} className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-400 hover:text-white">
            {ex}
          </button>
        ))}
      </div>

      {source && (
        <p className="mt-4 text-xs text-zinc-500">
          {source === 'ai' ? '✅ Dibuat oleh AI asli.' : '🧪 Mode demo (AI belum diatur). Lihat README bagian Generative UI untuk menyambungkan Ollama/Gemini gratis.'}
          {error && <span className="text-rose-400"> Error AI: {error}</span>}
        </p>
      )}

      <div className="mt-6 min-h-40">
        <AnimatePresence mode="wait">
          {loading && (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/5" />
              ))}
            </motion.div>
          )}
          {!loading && spec && (
            <motion.div
              key={JSON.stringify(spec).length + spec.title}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6 rounded-3xl border border-white/10 bg-zinc-900/60 p-4 sm:p-6"
            >
              {spec.blocks.map((b, i) => {
                const Block = registry[b.type]
                if (!Block) return null
                return (
                  <motion.div key={i} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.12 }}>
                    <Block b={{ ...b, items: b.items || [] }} c={c} />
                  </motion.div>
                )
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
