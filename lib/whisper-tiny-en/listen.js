// listen({ hint, say }) -> { stop(), cancel(), done } records one spoken question and turns it into words.
// Call it straight from a tap (iPhones need that for the microphone). It stops by itself after a pause, or on stop().
// done gives the text, '' when nothing was heard, or null after cancel(). hint can be a promise of words to expect, such as a game's own terms.
// say gets { step: 'ask'|'listen'|'level'|'read'|'download', ... } as it goes along.
// Runs on the device: free, no key, and the sound isn't sent anywhere or kept. The first use downloads the speech reader (sw.js keeps it).
let worker = null, next = 1, idle = 0, onLoad = null;
const jobs = new Map();
function ask(msg, move) {
  if (!worker) {
    worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    worker.onerror = (e) => { for (const j of jobs.values()) j.no(new Error('The speech reader stopped' + (e.message ? ': ' + e.message : '.'))); jobs.clear(); worker?.terminate(); worker = null; };
    worker.onmessage = ({ data }) => {
      if (data.progress) return onLoad?.(data.progress);
      const j = jobs.get(data.id); if (!j) return;
      jobs.delete(data.id); data.error ? j.no(new Error(data.error)) : j.yes(data.text);
    };
  }
  // give the memory back when it hasn't been used for a while
  clearTimeout(idle); idle = setTimeout(function tidy() { if (jobs.size) idle = setTimeout(tidy, 60000); else { worker?.terminate(); worker = null; } }, 90000);
  return new Promise((yes, no) => { const id = next++; jobs.set(id, { yes, no }); worker.postMessage({ id, ...msg }, move || []); });
}

const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor { process([i]) { if (i[0]) this.port.postMessage(i[0].slice()); return true; } });`;
const QUIET = 1.4, LONGEST = 15, WAIT = 7; // seconds: a pause that ends the question, the longest question, how long to wait for a first word

export const canListen = () => !!(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && window.Worker);
export function listen({ hint, say = () => {} } = {}) {
  const ctx = new AudioContext(); ctx.resume();
  let stream, gone = false, finish, heard = false;
  const ended = new Promise((r) => { finish = r; }), quiet = () => { stream?.getTracks().forEach((t) => t.stop()); if (ctx.state !== 'closed') ctx.close(); };
  const done = (async () => {
    try {
      say({ step: 'ask' });
      onLoad = (p) => say(p);
      ask({}).catch(() => {}); // get the reader ready while they talk; a failure shows up below
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (gone) return null;
      const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
      await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      if (gone) return null;
      const node = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 1 }), mute = ctx.createGain(); mute.gain.value = 0;
      ctx.createMediaStreamSource(stream).connect(node).connect(mute).connect(ctx.destination);
      const parts = [], rate = ctx.sampleRate; let n = 0, sum = 0, cnt = 0, floor = .02, loud = 0, last = 0, peak = 0;
      stream.getAudioTracks()[0].onended = () => finish();
      node.port.onmessage = ({ data }) => {
        parts.push(data); n += data.length; for (const v of data) sum += v * v; cnt += data.length;
        if (cnt < rate / 20) return;
        // 20 times a second: is this louder than the room?
        const rms = Math.sqrt(sum / cnt), t = n / rate; sum = cnt = 0; peak = Math.max(peak, rms);
        floor = rms < floor ? rms * .5 + floor * .5 : Math.min(floor * 1.01, .05);
        const talk = rms > Math.max(.006, floor * 2.5, peak * .12); if (talk) { loud++; last = t; } if (loud >= 4) heard = true;
        say({ step: 'level', level: Math.min(1, rms * 8) });
        if (heard ? t - last > QUIET : t > WAIT) finish(); if (t > LONGEST) finish();
      };
      say({ step: 'listen' });
      await ended; node.port.onmessage = null; quiet();
      if (gone) return null;
      if (!heard && peak < .01) return '';
      say({ step: 'read' });
      const all = new Float32Array(n); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
      const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(n * 16000 / rate)), 16000), buf = off.createBuffer(1, Math.max(1, n), rate), src = off.createBufferSource();
      buf.copyToChannel(all, 0); src.buffer = buf; src.connect(off.destination); src.start();
      const x = (await off.startRendering()).getChannelData(0).slice(), text = await ask({ x, hint: await Promise.resolve(hint).catch(() => '') }, [x.buffer]);
      return gone ? null : /[\p{L}\p{N}]/u.test(text) ? text : '';
    } finally { quiet(); onLoad = null; }
  })();
  return { stop: () => finish(), cancel: () => { gone = true; finish(); quiet(); }, done };
}
