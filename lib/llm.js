'use strict';
/* Free AI for the desk: Google Gemini API free tier (key from aistudio.google.com, set GEMINI_API_KEY in Vercel).
   Without a key every AI endpoint answers configured:false and the desk keeps its local rule check.
   The AI only gives an opinion: it can never place an order or skip a risk check. */
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

function llmConfig(env = process.env) {
  const key = env.GEMINI_API_KEY || '';
  return { configured: !!key, key, model: env.GEMINI_MODEL || 'gemini-flash-latest', provider: 'gemini' };
}

/* → parsed JSON object when json=true, else text */
async function generate(cfg, { system, prompt, json = false, maxTokens = 700 }, fetchImpl = globalThis.fetch) {
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2, maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const r = await fetchImpl(BASE + encodeURIComponent(cfg.model) + ':generateContent', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.key }, body: JSON.stringify(body),
    signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || 'AI HTTP ' + r.status);
  const c = (j.candidates || [])[0];
  const text = c && c.content && (c.content.parts || []).map(p => p.text || '').join('').trim();
  if (!text) throw new Error('AI returned no answer' + (c && c.finishReason ? ' (' + c.finishReason + ')' : ''));
  if (!json) return text;
  try { return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (e) { throw new Error('AI answer was not valid JSON'); }
}

module.exports = { llmConfig, generate };
