'use strict';
/* /api/confirm — AI second opinion on a trade the strategy wants to take.
   GET  → { configured, model }
   POST (owner account or x-exec-token) body = the desk's trade context → { decision:'approve'|'reject', confidence, summary, reasons, risks, model }
   Without GEMINI_API_KEY: configured:false and the desk uses its local rule check.
   Hard rules are applied on top of the AI, so the AI can only make the desk more careful, never less:
   a high-impact event within the hour, an entry into an opposing higher-timeframe gap, or less than 1.5R is always rejected. */
const { send, readJson } = require('../lib/http');
const { config } = require('../lib/config');
const { allowed } = require('../lib/auth');
const { llmConfig, generate } = require('../lib/llm');

const SYSTEM = 'You are a cautious risk reviewer for a crypto day-trading desk. You get one proposed trade as JSON. ' +
  'Judge only from the data given. Prefer rejecting when evidence is thin. Answer ONLY JSON: ' +
  '{"decision":"approve"|"reject","confidence":0-100,"summary":"one short sentence","reasons":["..."],"risks":["..."]} with at most 4 reasons and 4 risks, plain English.';

function hardRules(ctx) {
  const out = [];
  const ev = ((ctx.eventRisk || {}).highImpactNext12h || []).find(e => e.minutesFromNow > -15 && e.minutesFromNow < 60);
  if (ev) out.push(`${ev.title} in ${ev.minutesFromNow} min`);
  if (ctx.checklist && ctx.checklist.insideOpposingHtfGap) out.push('Entering into an opposing higher-timeframe gap');
  if (+ctx.rewardToRisk > 0 && +ctx.rewardToRisk < 1.5) out.push(`Reward to risk only ${ctx.rewardToRisk}R`);
  return out;
}

function clean(a, model, hard) {
  const list = x => (Array.isArray(x) ? x : []).map(s => String(s).slice(0, 160)).slice(0, 4);
  let decision = a && a.decision === 'approve' ? 'approve' : 'reject';
  let confidence = Math.max(0, Math.min(100, Math.round(+((a && a.confidence) || 0))));
  const risks = list(a && a.risks);
  if (hard.length) { decision = 'reject'; confidence = Math.min(confidence, 20); risks.unshift(...hard.filter(h => !risks.includes(h))); }
  return { decision, confidence, summary: String((a && a.summary) || (decision === 'approve' ? 'Looks acceptable.' : 'Too many risks.')).slice(0, 200), reasons: list(a && a.reasons), risks: risks.slice(0, 6), model };
}

async function handler(req, res, deps = {}) {
  const ai = deps.llm || llmConfig();
  if (req.method === 'GET') return send(res, 200, { configured: ai.configured, model: ai.configured ? ai.model : null, note: ai.configured ? 'Free Gemini review' : 'AI review is not set up on this server. The desk uses its local rule check instead.' });
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!ai.configured) return send(res, 503, { error: 'AI review is not set up on this server.' });
  if (!(await allowed(req, deps.cfg || config(), deps.fetch)).ok) return send(res, 401, { error: 'Sign in with an owner account, or add the execution token.' });
  let ctx; try { ctx = await readJson(req); } catch (e) { return send(res, 400, { error: 'Invalid JSON' }); }
  if (!ctx || typeof ctx !== 'object' || !ctx.symbol) return send(res, 400, { error: 'Trade context is missing.' });
  try {
    const a = await generate(ai, { system: SYSTEM, prompt: 'Proposed trade:\n' + JSON.stringify(ctx).slice(0, 12000), json: true, maxTokens: 600 }, deps.fetch);
    return send(res, 200, clean(a, ai.model, hardRules(ctx)));
  } catch (e) { return send(res, 502, { error: e.message }); }
}
module.exports = handler;
module.exports.hardRules = hardRules;
module.exports.clean = clean;
