/* Text to speech in a worker, so the app stays smooth. In: {id, text, slow, sid} (sid = speaker number) or {warm: 1}, which only loads. Out: {id, pcm, rate}, {id, err} or {load: 0..1}. */
import * as ort from './ort.mjs';
import { phonemize } from './phonemizer.js';
const at = f => new URL(f, import.meta.url).href, SIZE = 20081660;
let ready = null;
async function load() {
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm: at('ort.wasm') };
  const cfg = await (await fetch(at('config.json'))).json(), r = await fetch(at('voice.onnx')); if (!r.ok) throw new Error('voice file ' + r.status);
  const rd = r.body.getReader(), buf = new Uint8Array(SIZE); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; if (n + value.length > SIZE) throw new Error('voice file size'); buf.set(value, n); n += value.length; postMessage({ load: n / SIZE }); }
  if (n !== SIZE) throw new Error('voice file incomplete');
  return { cfg, s: await ort.InferenceSession.create(buf, { executionProviders: ['wasm'] }) };
}
async function say(text, slow, sid) {
  ready = ready || load().catch(e => { ready = null; throw e; }); const { cfg, s } = await ready; let ph = '';
  for (const part of text.split(/(?<=[,.;:!?])\s+/)) { const m = /^(.*?)([,.;:!?]*)$/s.exec(part); if (m[1].trim()) ph += (await phonemize(m[1], 'en-gb-x-rp')).join(' ').trim() + (m[2][0] || '') + ' '; }
  const x = [1, 0]; for (const c of ph.trim().normalize('NFD')) if (cfg.ids[c] != null) x.push(cfg.ids[c], 0); x.push(2);
  const big = v => new ort.Tensor('int64', BigInt64Array.from(v, BigInt), [v.length]);
  const o = await s.run({ input: new ort.Tensor('int64', BigInt64Array.from(x, BigInt), [1, x.length]), input_lengths: big([x.length]), scales: new ort.Tensor('float32', Float32Array.of(0.333, slow, 0.333), [3]), sid: big([sid]) });
  return Float32Array.from(Object.values(o)[0].data);
}
let line = Promise.resolve();
onmessage = e => { const { id, text, slow, sid, warm } = e.data; if (warm) { ready = ready || load().catch(() => { ready = null; }); return; }
  line = line.then(() => say(text, slow, sid)).then(pcm => postMessage({ id, pcm, rate: 22050 }, [pcm.buffer]), err => postMessage({ id, err: String(err && err.message || err) })); };
