// node lid/feats2.mjs <me> <all> : streams open speech collections, runs both listeners, keeps only averaged numbers
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import * as ort from 'onnxruntime-node';
const DOCS = process.env.DOCS; const [me, all] = process.argv.slice(2).map(Number);
const { features } = await import('./pk.mjs');
const pieces = (await import('./parakeet-words.mjs')).default, piezas = (await import('./parakeet-es-words.mjs')).default;
const o = { intraOpNumThreads: 1 };
const enc = await ort.InferenceSession.create('models/parakeet/encoder-model.int8.onnx', o);
const dec = await ort.InferenceSession.create('models/parakeet/decoder_joint-model.int8.onnx', o);
const esm = await ort.InferenceSession.create(`${DOCS}/listener-es-1/model.onnx`, o);
const T = (t, d, s) => new ort.Tensor(t, d, s);
const lp = (x, from, to, k) => { let m = -1e9; for (let i = from; i < to; i++) m = Math.max(m, x[i]); let z = 0; for (let i = from; i < to; i++) z += Math.exp(x[i] - m); return x[k] - m - Math.log(z); };
async function en(f) {
  const r = await enc.run({ audio_signal: T('float32', f.data, [1, 80, f.count]), length: T('int64', BigInt64Array.of(BigInt(f.count)), [1]) });
  const out = r.outputs; const [, W, N] = out.dims;
  const mean = new Float32Array(W); for (let i = 0; i < W; i++) { let s = 0; for (let t = 0; t < N; t++) s += out.data[i * N + t]; mean[i] = s / N; }
  const blank = pieces.length - 1; let last = blank, a = T('float32', new Float32Array(640), [1, 1, 640]), b = a, text = '', conf = [];
  for (let t = 0, here = 0; t < N;) {
    const m = Float32Array.from({ length: W }, (_, i) => out.data[i * N + t]);
    const n = await dec.run({ encoder_outputs: T('float32', m, [1, W, 1]), targets: T('int32', Int32Array.of(last), [1, 1]), target_length: T('int32', Int32Array.of(1), [1]), input_states_1: a, input_states_2: b });
    const s = n.outputs.data; let p = 0; for (let i = 1; i <= blank; i++) if (s[i] > s[p]) p = i;
    let h = blank + 1; for (let i = h + 1; i < s.length; i++) if (s[i] > s[h]) h = i; let ahead = h - blank - 1;
    if (p !== blank) { text += pieces[p]; conf.push(lp(s, 0, blank + 1, p)); last = p; a = n.output_states_1; b = n.output_states_2; here++; }
    if (!ahead && (p === blank || here >= 10)) ahead = 1; if (ahead) here = 0; t += ahead;
  }
  return { mean, text: text.replace(/▁/g, ' ').trim(), conf };
}
async function es(f) {
  const r = await esm.run({ audio_signal: T('float32', f.data, [1, 80, f.count]), length: T('int64', BigInt64Array.of(BigInt(f.count)), [1]) });
  const out = r.logprobs; const [, N, W] = out.dims; const blank = piezas.length - 1;
  const mean = new Float32Array(W); let last = blank, text = '', conf = [];
  for (let t = 0; t < N; t++) { let p = 0; for (let k = 0; k < W; k++) { const v = out.data[t * W + k]; mean[k] += Math.exp(v) / N; if (v > out.data[t * W + p]) p = k; } if (p !== blank && p !== last) { text += piezas[p]; conf.push(out.data[t * W + p]); } last = p; }
  return { mean, text: text.replace(/▁/g, ' ').trim(), conf };
}
// decoder child
const py = spawn(process.env.PY, ['dev/language-check/decode.py']); let buf = Buffer.alloc(0), want = null;
py.stdout.on('data', (d) => { buf = Buffer.concat([buf, d]); pump(); });
function pump() { while (want && buf.length >= 4) { const n = buf.readUInt32LE(0); if (buf.length < 4 + n) return; const x = new Float32Array(buf.buffer.slice(buf.byteOffset + 4, buf.byteOffset + 4 + n)); buf = buf.subarray(4 + n); const w = want; want = null; w(x); } }
const decode = (bytes) => new Promise((r) => { want = r; const h = Buffer.alloc(4); h.writeUInt32LE(bytes.length); py.stdin.write(Buffer.concat([h, bytes])); pump(); });
const SRV = 'https://datasets-server.huggingface.co';
async function ask(url) { for (let t = 0; t < 8; t++) { try { const j = await (await fetch(url, { signal: AbortSignal.timeout(30000) })).json(); if (!j.error) return j; } catch {} await new Promise((r) => setTimeout(r, 3000 * (t + 1))); } console.log('gave up on', url); return { rows: [] }; }
const noises = ['cafe', 'street', 'restaurant'].map((n) => { const b = readFileSync(`noise/${n}.f32`); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); });
let seed = 1 + me; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// [dataset, config, split, how many, language, use, every how many rows]
const JOBS = [
  ['PolyAI/minds14', 'en-GB', 'train', 300, 'en', 'train', 1], ['PolyAI/minds14', 'en-AU', 'train', 150, 'en', 'train', 4], ['PolyAI/minds14', 'en-US', 'train', 150, 'en', 'train', 3],
  ['openslr/librispeech_asr', 'clean', 'validation', 300, 'en', 'train', 9], ['google/fleurs', 'en_us', 'validation', 300, 'en', 'train', 1],
  ['PolyAI/minds14', 'es-ES', 'train', 486, 'es', 'train', 1], ['facebook/multilingual_librispeech', 'spanish', 'dev', 500, 'es', 'train', 4], ['facebook/multilingual_librispeech', 'spanish', 'test', 300, 'es', 'train', 7],
  ['ylacombe/google-argentinian-spanish', 'female', 'train', 80, 'es', 'test', 47], ['ylacombe/google-colombian-spanish', 'male', 'train', 80, 'es', 'test', 31], ['ylacombe/google-chilean-spanish', 'female', 'train', 80, 'es', 'test', 21],
  ['ylacombe/english_dialects', 'northern_male', 'train', 60, 'en', 'test', 33], ['ylacombe/english_dialects', 'southern_female', 'train', 60, 'en', 'test', 30], ['ylacombe/english_dialects', 'scottish_male', 'train', 60, 'en', 'test', 7], ['ylacombe/english_dialects', 'irish_male', 'train', 60, 'en', 'test', 7], ['ylacombe/english_dialects', 'welsh_female', 'train', 60, 'en', 'test', 19],
];
const items = [];
for (const [ds, cfg, split, count, lang, use, every] of JOBS) for (let k = 0; k < count; k++) items.push({ ds, cfg, split, row: k * every, lang, use });
const out = []; const t0 = Date.now(); let done = 0;
const pages = new Map();
for (const [n, it] of items.entries()) {
  const page = Math.floor(it.row / 100) * 100, key = `${it.ds}|${it.cfg}|${it.split}|${page}`;
  let hash = 0; for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  if (hash % all !== me) continue; // each page belongs to one process, so the server is asked once
  if (!pages.has(key)) pages.set(key, (await ask(`${SRV}/rows?dataset=${encodeURIComponent(it.ds)}&config=${it.cfg}&split=${it.split}&offset=${page}&length=100`)).rows);
  const row = pages.get(key)?.[it.row - page]?.row; if (!row) continue;
  const audio = Object.values(row).find((v) => Array.isArray(v) && v[0]?.src); if (!audio) continue;
  let bytes; try { bytes = Buffer.from(await (await fetch(audio[0].src, { signal: AbortSignal.timeout(30000) })).arrayBuffer()); } catch { continue; }
  let x = await decode(bytes); bytes = null; if (x.length < 16000) continue;
  const who = `${it.ds}:${it.cfg}:${row.speaker_id ?? row.client_id ?? row.id ?? it.row}`;
  const noisy = it.use === 'train' && rnd() < 0.35 ? { n: Math.floor(rnd() * 3), db: 5 + rnd() * 15 } : null;
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); let i0 = x.findIndex((v) => Math.abs(v) > pk * 0.1); i0 = Math.max(0, i0 - 3200);
  for (const len of [1.5, 3, 7]) {
    if (len > 1.5 && x.length - i0 < (len === 7 ? 4 : len / 2) * 16000 * 1.1) continue;
    let y = x.slice(i0, i0 + len * 16000);
    if (noisy) { const z = noises[noisy.n]; const off = Math.floor(rnd() * (z.length - y.length - 1)); let ps = 0, pn = 0; for (let k = 0; k < y.length; k++) { ps += y[k] ** 2; pn += z[(off + k) % z.length] ** 2; } const g = Math.sqrt(ps / (pn + 1e-9) / 10 ** (noisy.db / 10)); y = y.map((v, k) => v + g * z[(off + k) % z.length]); }
    let s = 0; for (const v of y) s += v * v; const g = 0.06 / (Math.sqrt(s / y.length) + 1e-6); y = y.map((v) => Math.max(-1, Math.min(1, v * g)));
    const f = features(y); const a = await en(f), b = await es(f);
    out.push({ lang: it.lang, use: it.use, set: `${it.ds.split('/')[1]}:${it.cfg}`, who, len, noisy: !!noisy, en: { text: a.text, conf: a.conf, mean: [...a.mean].map((v) => +v.toFixed(4)) }, es: { text: b.text, conf: b.conf, mean: [...b.mean].map((v) => +v.toFixed(5)) } });
  }
  x = null; if (++done % 50 === 0) console.log(done, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
writeFileSync(`lid/open-${me}.json`, JSON.stringify(out)); console.log('saved', out.length); py.stdin.end(); process.exit(0);
