// readText(canvas or image, onProgress?) -> [{ text, score 0..1, x, y, w, h, angle }] for every line of text, at any angle.
// x, y is the middle of the line; angle is in radians (0 = across, about 1.57 = running down a book spine).
// Runs entirely on the device in a worker: free, no key, and the photo isn't sent anywhere.
// The first use downloads the reader (kept on the device afterwards); onProgress gets { step: 'download'|'start'|'find'|'read', bytes, done, of }.
let worker = null, next = 1, idle = 0;
const jobs = new Map();
function start() {
  worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
  const fail = (m) => { for (const j of jobs.values()) j.no(new Error(m)); jobs.clear(); worker?.terminate(); worker = null; };
  worker.onerror = (e) => fail('The text reader stopped' + (e.message ? ': ' + e.message : '. Try a smaller photo.'));
  worker.onmessage = ({ data }) => {
    const j = jobs.get(data.id); if (!j) return;
    if (data.progress) return j.say?.(data.progress);
    jobs.delete(data.id); data.error ? j.no(new Error(data.error)) : j.yes(data.lines);
    // give the memory back when it hasn't been used for a while
    clearTimeout(idle); idle = setTimeout(() => { if (!jobs.size) { worker?.terminate(); worker = null; } }, 60000);
  };
}
export async function readText(source, onProgress) {
  const img = await createImageBitmap(source);
  if (!worker) start();
  return new Promise((yes, no) => { const id = next++; jobs.set(id, { yes, no, say: onProgress }); worker.postMessage({ id, img }, [img]); });
}
