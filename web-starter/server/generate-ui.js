import { generateText, Output } from 'ai'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { z } from 'zod'

// Skema "bahasa UI" yang boleh dipakai AI. AI tidak menulis HTML,
// AI hanya memilih blok + mengisi teks. React yang merender bloknya.
// Ini inti dari Generative UI.
export const uiSchema = z.object({
  title: z.string().describe('Judul halaman'),
  theme: z.enum(['violet', 'emerald', 'amber', 'sky', 'rose']).describe('Warna utama'),
  blocks: z
    .array(
      z.object({
        type: z
          .enum(['hero', 'stats', 'features', 'pricing', 'testimonial', 'cta'])
          .describe('Jenis komponen'),
        heading: z.string(),
        text: z.string().describe('Kalimat pendukung, boleh kosong'),
        items: z
          .array(
            z.object({
              label: z.string(),
              value: z.string().describe('Angka/harga/emoji, boleh kosong'),
              description: z.string().describe('Boleh kosong'),
            }),
          )
          .describe('Isi untuk stats/features/pricing. Kosong untuk hero/cta/testimonial'),
      }),
    )
    .min(2)
    .max(6),
})

function pickModel() {
  const provider = (process.env.AI_PROVIDER || '').toLowerCase()
  if (provider === 'gemini' && process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY })
    return google(process.env.GEMINI_MODEL || 'gemini-2.5-flash')
  }
  if (provider === 'ollama') {
    const ollama = createOpenAICompatible({
      name: 'ollama',
      baseURL: process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1',
      supportsStructuredOutputs: true, // Ollama mendukung JSON schema
    })
    return ollama(process.env.OLLAMA_MODEL || 'llama3.2')
  }
  return null
}

export async function handleGenerateUI(method, rawBody) {
  if (method !== 'POST') return { status: 405, json: { error: 'Pakai POST' } }
  let prompt = ''
  try {
    prompt = String(JSON.parse(rawBody || '{}').prompt || '').slice(0, 500)
  } catch {
    return { status: 400, json: { error: 'Body harus JSON' } }
  }
  if (!prompt) return { status: 400, json: { error: 'Prompt kosong' } }

  const model = pickModel()
  if (!model) return { status: 501, json: { error: 'AI belum diatur, pakai mode demo', demo: true } }

  try {
    const { output } = await generateText({
      model,
      output: Output.object({ schema: uiSchema }),
      system:
        'Kamu desainer UI. Susun landing page singkat dari blok yang tersedia. ' +
        'Tulis dalam bahasa yang sama dengan permintaan user. Teks singkat dan menarik.',
      prompt,
    })
    return { status: 200, json: output }
  } catch (err) {
    return { status: 500, json: { error: String(err?.message || err) } }
  }
}
