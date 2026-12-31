// Turns speech into words, on the device: Whisper tiny.en (OpenAI) on ONNX Runtime Web (Microsoft, MIT). See listen.js for how to call it.
import * as ort from '../ppocr-6/ort.wasm.min.mjs';
const ORT = new URL('../ppocr-6/', import.meta.url).href;
ort.env.wasm.wasmPaths = ORT;
ort.env.wasm.numThreads = 1; // more needs headers GitHub Pages can't send

const LAYERS = 4, HEADS = 6, SIZE = 64;                       // the shape of the model (config.json)
const END = 50256, START = 50257, BEFORE = 50360, PLAIN = 50362; // its special tokens: end, start, "what came before", no times
// sounds and symbols the model shouldn't write (generation_config.json)
const HUSH = [1, 2, 7, 8, 9, 10, 14, 25, 26, 27, 28, 29, 31, 58, 59, 60, 61, 62, 63, 90, 91, 92, 93, 357, 366, 438, 532, 685, 705, 796, 930, 1058, 1220, 1267, 1279, 1303, 1343, 1377, 1391, 1635, 1782, 1875, 2162, 2361, 2488, 3467, 4008, 4211, 4600, 4808, 5299, 5855, 6329, 7203, 9609, 9959, 10563, 10786, 11420, 11709, 11907, 13163, 13697, 13700, 14808, 15306, 16410, 16791, 17992, 19203, 19510, 20724, 22305, 22935, 27007, 30109, 30420, 33409, 34949, 40283, 40493, 40549, 47282, 49146];
let enc, dec, words, rank, loading;

async function get(url, onBytes) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Couldn’t download the speech reader (' + r.status + ').');
  const parts = [], rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); onBytes(value.length); }
  return new Response(new Blob(parts));
}
async function load() {
  let n = 0; const onBytes = (b) => { n += b; postMessage({ progress: { step: 'download', bytes: n } }); }, here = (f) => new URL(f, import.meta.url);
  const [w, e, d, t] = await Promise.all([get(ORT + 'ort-wasm-simd-threaded.wasm', onBytes), get(here('enc.onnx'), onBytes), get(here('dec.onnx'), onBytes), get(here('words.txt'), onBytes)]);
  ort.env.wasm.wasmBinary = await w.arrayBuffer();
  words = (await t.text()).split('\n'); rank = new Map(words.map((x, i) => [x, i]));
  const open = async (m) => ort.InferenceSession.create(new Uint8Array(await m.arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableMemPattern: false });
  enc = await open(e); dec = await open(d);
}
const ready = () => loading ||= load().catch((e) => { loading = null; throw e; });

// GPT-2's byte alphabet, both ways
const CH = [], BY = {};
for (let b = 0, n = 0; b < 256; b++) { const own = (b > 32 && b < 127) || (b > 160 && b !== 173); CH[b] = String.fromCharCode(own ? b : 256 + n++); BY[CH[b]] = b; }
function toIds(text) {
  const ids = [];
  for (const [w] of text.matchAll(/'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+/gu)) {
    const p = [...new TextEncoder().encode(w)].map((b) => CH[b]);
    for (;;) { let at = -1, best = Infinity; for (let i = 0; i + 1 < p.length; i++) { const r = rank.get(p[i] + p[i + 1]); if (r < best) { best = r; at = i; } } if (at < 0) break; p.splice(at, 2, p[at] + p[at + 1]); }
    ids.push(...p.map((x) => rank.get(x)));
  }
  return ids;
}
const toText = (ids) => new TextDecoder().decode(new Uint8Array([...ids.map((i) => words[i] || '').join('')].map((c) => BY[c]))).trim();

// The picture of the sound that Whisper reads: 80 bands of pitch, 100 slices a second, always 30 seconds long
const N = 400, HOP = 160, BANDS = 80, SLICES = 3000, HALF = N / 2 + 1;
const WIN = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), COS = Float32Array.from({ length: N }, (_, i) => Math.cos(2 * Math.PI * i / N)), SIN = Float32Array.from({ length: N }, (_, i) => Math.sin(2 * Math.PI * i / N));
const BANK = (() => {
  const up = (h) => h >= 1000 ? 15 + Math.log(h / 1000) * 27 / Math.log(6.4) : 3 * h / 200, down = (m) => m >= 15 ? 1000 * Math.exp(Math.log(6.4) / 27 * (m - 15)) : 200 * m / 3;
  const p = Array.from({ length: BANDS + 2 }, (_, i) => down(up(8000) * i / (BANDS + 1)));
  return Array.from({ length: BANDS }, (_, i) => { const L = []; for (let k = 0; k < HALF; k++) { const f = k * 8000 / (HALF - 1), v = Math.min((f - p[i]) / (p[i + 1] - p[i]), (p[i + 2] - f) / (p[i + 2] - p[i + 1])) * 2 / (p[i + 2] - p[i]); if (v > 0) L.push([k, v]); } return L; });
})();
function picture(x) {
  const out = new Float32Array(BANDS * SLICES).fill(-10), pow = new Float32Array(HALF), fr = new Float32Array(N), used = Math.min(SLICES, Math.ceil((x.length + N / 2) / HOP)); let top = -10;
  for (let s = 0; s < used; s++) {
    for (let i = 0; i < N; i++) { const at = Math.abs(s * HOP - N / 2 + i); fr[i] = (x[at] || 0) * WIN[i]; }
    for (let k = 0; k < HALF; k++) { let a = 0, b = 0; for (let i = 0, j = 0; i < N; i++) { a += fr[i] * COS[j]; b += fr[i] * SIN[j]; j += k; if (j >= N) j -= N; } pow[k] = a * a + b * b; }
    for (let m = 0; m < BANDS; m++) { let v = 0; for (const [k, w] of BANK[m]) v += pow[k] * w; v = Math.log10(Math.max(1e-10, v)); out[m * SLICES + s] = v; if (v > top) top = v; }
  }
  for (let i = 0; i < out.length; i++) out[i] = (Math.max(out[i], top - 8) + 4) / 4;
  return new ort.Tensor('float32', out, [1, BANDS, SLICES]);
}

async function hear(x, hint) {
  const h = (await enc.run({ input_features: picture(x) })).last_hidden_state;
  // the hint goes in as "what was said before", which teaches it the game's own words
  let ids = [...(hint ? [BEFORE, ...toIds(' ' + hint).slice(0, 200)] : []), START, PLAIN]; const past = {}, said = [];
  for (let l = 0; l < LAYERS; l++) for (const a of ['decoder', 'encoder']) for (const b of ['key', 'value']) past[`past_key_values.${l}.${a}.${b}`] = new ort.Tensor('float32', new Float32Array(0), [1, HEADS, 0, SIZE]);
  for (let step = 0; step < 60; step++) {
    const r = await dec.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), encoder_hidden_states: h, use_cache_branch: new ort.Tensor('bool', [step > 0], [1]), ...past });
    const [, n, V] = r.logits.dims, L = r.logits.data.subarray((n - 1) * V, n * V);
    for (const i of HUSH) L[i] = -Infinity; if (!step) L[220] = L[END] = -Infinity;
    let t = 0; for (let i = 1; i <= END; i++) if (L[i] > L[t]) t = i;
    if (t === END) break;
    said.push(t); ids = [t];
    for (const k in past) if (!step || k.includes('.decoder.')) past[k] = r[k.replace('past_key_values', 'present')];
  }
  return toText(said);
}

onmessage = async ({ data: { id, x, hint } }) => {
  try { await ready(); postMessage({ id, text: x ? await hear(x, hint) : '' }); } catch (e) { postMessage({ id, error: e?.message || String(e) }); }
};
