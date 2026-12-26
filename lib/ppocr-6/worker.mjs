// Reads the words in a photo, on the device: PP-OCRv6 (PaddlePaddle, Apache 2.0) on ONNX Runtime Web (Microsoft, MIT).
// One network finds the lines of text at any angle, a second reads each line. See ocr.js for how to call it.
import * as ort from './ort.wasm.min.mjs';

ort.env.wasm.wasmPaths = new URL('./', import.meta.url).href;
ort.env.wasm.numThreads = 1; // more needs headers GitHub Pages can't send

const TILE = 1280, LAP = 160;          // big photos are searched in overlapping squares, to keep memory low on phones
const THRESH = 0.2, BOX = 0.45, GROW = 1.4; // the model's own settings (inference.yml)
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
let det, rec, chars;

// sw.js keeps everything in lib/ on the device after the first download.
async function get(name, onBytes) {
  const r = await fetch(new URL(name, import.meta.url));
  if (!r.ok) throw new Error('Couldn’t download the text reader (' + r.status + ').');
  const parts = [], rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); onBytes(value.length); }
  return new Response(new Blob(parts));
}

async function load(say) {
  if (det) return;
  let n = 0; const onBytes = (b) => { n += b; say({ step: 'download', bytes: n }); };
  const [w, d, r, c] = await Promise.all(['ort-wasm-simd-threaded.wasm', 'det.onnx', 'rec.onnx', 'letters.txt'].map((f) => get(f, onBytes)));
  say({ step: 'start' });
  ort.env.wasm.wasmBinary = await w.arrayBuffer();
  chars = ['', ...(await c.text()).split('\n'), ' '];
  const open = async (m) => ort.InferenceSession.create(new Uint8Array(await m.arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableMemPattern: false });
  const a = await open(d); rec = await open(r); det = a;
}

const canvas = (w, h) => { const c = new OffscreenCanvas(w, h); return [c, c.getContext('2d', { willReadFrequently: true })]; };
// RGBA pixels to the channel-first BGR floats the models expect
function tensor(ctx, w, h, mean, std) {
  const p = ctx.getImageData(0, 0, w, h).data, n = w * h, f = new Float32Array(n * 3);
  for (let i = 0, j = 0; i < n; i++, j += 4) for (let c = 0; c < 3; c++) f[c * n + i] = (p[j + 2 - c] / 255 - mean[c]) / std[c];
  return new ort.Tensor('float32', f, [1, 3, h, w]);
}

function hull(P) {
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (L) => { const H = []; for (const p of L) { while (H.length > 1) { const a = H[H.length - 2], b = H[H.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; H.pop(); } H.push(p); } H.pop(); return H; };
  return P.length < 3 ? P : [...half(P), ...half(P.slice().reverse())];
}
// the smallest rectangle, at any angle, around some points: centre, width, height, angle
function minRect(P) {
  const H = hull(P); let best = null;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of H) { const u = x * c + y * s, v = y * c - x * s; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (!best || w * h < best.w * best.h) { const u = (x0 + x1) / 2, v = (y0 + y1) / 2; best = { x: u * c - v * s, y: u * s + v * c, w, h, a: t }; }
  }
  return best;
}

// lines of text in one square of the photo
async function find(img, x0, y0, tw, th) {
  const w = Math.ceil(tw / 32) * 32, h = Math.ceil(th / 32) * 32, [, ctx] = canvas(w, h);
  ctx.drawImage(img, x0, y0, tw, th, 0, 0, tw, th);
  const out = await det.run({ [det.inputNames[0]]: tensor(ctx, w, h, MEAN, STD) });
  const map = out[det.outputNames[0]].data, seen = new Uint8Array(w * h), boxes = [], stack = [];
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || map[i] <= THRESH) continue;
    let sum = 0, n = 0; const edge = []; seen[i] = 1; stack.push(i);
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0; sum += map[p]; n++; let rim = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= w || v >= h) continue; const q = v * w + u;
        if (map[q] <= THRESH) rim = true; else if (!seen[q]) { seen[q] = 1; stack.push(q); }
      }
      if (rim) edge.push([x, y]);
    }
    if (n < 24 || sum / n < BOX) continue;
    const b = minRect(edge); if (Math.min(b.w, b.h) < 3) continue;
    const g = (b.w * b.h * GROW) / (2 * (b.w + b.h)); b.w += 2 * g; b.h += 2 * g; b.x += x0; b.y += y0;
    // cut off by the edge of this square: the neighbouring square sees all of it
    const cx = b.x - x0, cy = b.y - y0, ex = (Math.abs(Math.cos(b.a)) * b.w + Math.abs(Math.sin(b.a)) * b.h) / 2, ey = (Math.abs(Math.sin(b.a)) * b.w + Math.abs(Math.cos(b.a)) * b.h) / 2;
    b.cut = (x0 > 0 && cx - ex < 2) || (y0 > 0 && cy - ey < 2) || (x0 + tw < img.width && cx + ex > tw - 2) || (y0 + th < img.height && cy + ey > th - 2);
    boxes.push(b);
  }
  return boxes;
}

async function readLine(img, b, turn) {
  const H = 48, W = Math.min(2400, Math.max(48, Math.ceil((b.w / b.h) * H))), [, ctx] = canvas(W, H);
  ctx.setTransform(W / b.w, 0, 0, H / b.h, W / 2, H / 2); ctx.rotate(-b.a - turn); ctx.translate(-b.x, -b.y);
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0);
  const o = (await rec.run({ [rec.inputNames[0]]: tensor(ctx, W, H, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]) }))[rec.outputNames[0]], [, T, C] = o.dims, d = o.data;
  let text = '', last = 0, sum = 0, n = 0;
  for (let t = 0; t < T; t++) { let k = 0, m = -1; for (let c = 0; c < C; c++) { const v = d[t * C + c]; if (v > m) { m = v; k = c; } } if (k && k !== last) { text += chars[k] ?? ''; sum += m; n++; } last = k; }
  return { text: text.trim(), score: n ? sum / n : 0 };
}

async function read(img, say) {
  const xs = [], ys = [], cuts = (L, A) => { if (L <= TILE) return A.push([0, L]); const n = Math.ceil((L - LAP) / (TILE - LAP)), step = (L - TILE) / (n - 1); for (let i = 0; i < n; i++) A.push([Math.round(i * step), TILE]); };
  cuts(img.width, xs); cuts(img.height, ys);
  let boxes = [], k = 0;
  for (const [y, h] of ys) for (const [x, w] of xs) { say({ step: 'find', done: k++, of: xs.length * ys.length }); boxes.push(...await find(img, x, y, w, h)); }
  // the same line seen from two squares: join the pieces of a long one, and drop repeats
  for (const b of boxes) { if (b.w < b.h) { [b.w, b.h] = [b.h, b.w]; b.a += Math.PI / 2; } }
  boxes.sort((a, b) => b.w - a.w);
  const keep = [];
  for (const b of boxes) {
    let used = false;
    for (const o of keep) {
      const c = Math.cos(o.a), s = Math.sin(o.a), dx = b.x - o.x, dy = b.y - o.y, u = dx * c + dy * s, v = Math.abs(dy * c - dx * s), turn = Math.abs(Math.sin(b.a - o.a));
      if (Math.abs(u) < o.w / 2 && v < o.h / 2 && b.h < o.h * 1.6) { used = true; break; }
      if (o.cut && b.cut && turn < 0.12 && v < Math.min(o.h, b.h) * 0.4 && Math.max(o.h, b.h) < Math.min(o.h, b.h) * 1.7 && Math.abs(u) < (o.w + b.w) / 2) {
        const p = Math.min(-o.w / 2, u - b.w / 2), q = Math.max(o.w / 2, u + b.w / 2); o.x += ((p + q) / 2) * c; o.y += ((p + q) / 2) * s; o.w = q - p; used = true; break;
      }
    }
    if (!used) keep.push(b);
  }
  const lines = [];
  for (let i = 0; i < keep.length; i++) {
    if (i % 5 === 0) say({ step: 'read', done: i, of: keep.length });
    const b = keep[i];
    b.a = Math.atan2(Math.sin(b.a), Math.cos(b.a)); // point it the usual way: left to right, or down a spine
    if (b.a > Math.PI * 0.75) b.a -= Math.PI; if (b.a <= -Math.PI / 4) b.a += Math.PI;
    let r = await readLine(img, b, 0), a = b.a;
    if (r.score < 0.85) { const u = await readLine(img, b, Math.PI); if (u.score > r.score + 0.05) { r = u; a += Math.PI; } }
    if (r.text) lines.push({ ...r, x: b.x, y: b.y, w: b.w, h: b.h, angle: a });
  }
  return lines;
}

let queue = Promise.resolve();
onmessage = ({ data: { id, img } }) => {
  queue = queue.then(async () => {
    const say = (p) => postMessage({ id, progress: p });
    try { await load(say); const lines = await read(img, say); postMessage({ id, lines }); }
    catch (e) { postMessage({ id, error: e?.message || String(e) }); }
    finally { img.close?.(); }
  });
};
