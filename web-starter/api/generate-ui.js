// Vercel Serverless Function: otomatis aktif di /api/generate-ui saat deploy ke Vercel.
import { handleGenerateUI } from '../server/generate-ui.js'

export default async function handler(req, res) {
  const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {})
  const { status, json } = await handleGenerateUI(req.method, body)
  res.status(status).json(json)
}
