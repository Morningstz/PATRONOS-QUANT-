'use strict';
/* /api/ask — chat with the HQ agents (free Gemini tier). Not set up without GEMINI_API_KEY: answers configured:false.
   POST (owner account or x-exec-token) { agent:{name,role,persona}, status, source, question, history:[{k:'q'|'a',t}] } → { answer } */
const { send, readJson } = require('../lib/http');
const { config } = require('../lib/config');
const { allowed } = require('../lib/auth');
const { llmConfig, generate } = require('../lib/llm');

async function handler(req, res, deps = {}) {
  const ai = deps.llm || llmConfig();
  if (req.method === 'GET') return send(res, 200, { configured: ai.configured, model: ai.configured ? ai.model : null });
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!ai.configured) return send(res, 503, { error: 'Agent chat is not set up on this server yet.' });
  if (!(await allowed(req, deps.cfg || config(), deps.fetch)).ok) return send(res, 401, { error: 'Sign in with an owner account, or add the execution token.' });
  let b; try { b = await readJson(req); } catch (e) { return send(res, 400, { error: 'Invalid JSON' }); }
  const q = String((b && b.question) || '').trim().slice(0, 1000);
  if (!q) return send(res, 400, { error: 'Ask a question.' });
  const ag = (b && b.agent) || {};
  const system = `You are ${String(ag.name || 'an agent').slice(0, 60)}, ${String(ag.role || 'a desk assistant').slice(0, 120)} at the Patronos trading desk. ` +
    `${String(ag.persona || '').slice(0, 400)} Your current status: ${String(b.status || '').slice(0, 200)} (source: ${String(b.source || '').slice(0, 80)}). ` +
    'Answer briefly (at most 4 sentences), plainly, in the language of the question. You cannot place or change trades and you never promise profits.';
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-6).map(h => `${h.k === 'q' ? 'User' : 'You'}: ${String(h.t || '').slice(0, 400)}`).join('\n');
  try {
    const answer = await generate(ai, { system, prompt: (hist ? hist + '\n' : '') + 'User: ' + q, maxTokens: 400 }, deps.fetch);
    return send(res, 200, { answer: answer.slice(0, 1500), model: ai.model });
  } catch (e) { return send(res, 502, { error: e.message }); }
}
module.exports = handler;
