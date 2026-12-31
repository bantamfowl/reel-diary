// Junkie Monkey: passes a rulebook PDF from the site it's published on to the app, so it can be added with one button.
// Most sites don't let a web page fetch their PDFs. This only fetches addresses listed in rules/books.json, for signed-in users, and keeps nothing.
// "Verify JWT" is off because this code checks the user itself. It uses no secrets.
//
// Request:  POST { ping: true } or { url: "https://..." }
// Response: { ok: true }, or the PDF. Errors are { error: "..." }.

const LIST = 'https://bantamfowl.github.io/reel-diary/rules/books.json';
const MAX = 60_000_000; // bytes
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function userOk(req: Request): Promise<boolean> {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt || jwt.startsWith('sb_')) return false;
  const key = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const r = await fetch(Deno.env.get('SUPABASE_URL') + '/auth/v1/user', { headers: { apikey: key, Authorization: 'Bearer ' + jwt } });
  await r.body?.cancel();
  return r.ok;
}

let list = new Set<string>(), at = 0;
async function listed(url: string): Promise<boolean> {
  if (!list.has(url) && Date.now() - at > 60_000) {
    const r = await fetch(LIST);
    if (!r.ok) throw new Error('The list of rulebooks could not be read.');
    const { books } = await r.json() as { books: Record<string, [string, string, (number | string)?][]> };
    list = new Set(Object.values(books).flat().filter((b) => b[2] !== 'web' && b[1].startsWith('https://')).map((b) => b[1]));
    at = Date.now();
  }
  return list.has(url);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  try {
    if (!(await userOk(req))) return json({ error: 'Sign in to Junkie Monkey first.' }, 401);
    const body = await req.json().catch(() => null) as { ping?: boolean; url?: unknown } | null;
    if (body?.ping) return json({ ok: true });
    if (typeof body?.url !== 'string' || !(await listed(body.url))) return json({ error: 'That rulebook is not on the list.' }, 400);
    const r = await fetch(body.url, { headers: { Accept: 'application/pdf,*/*;q=0.8', 'User-Agent': 'Mozilla/5.0 (compatible; rulebook reader)' }, signal: AbortSignal.timeout(100_000) });
    const size = +(r.headers.get('content-length') || 0);
    if (!r.ok || !r.body || size > MAX) { await r.body?.cancel(); return json({ error: size > MAX ? 'That rulebook is too big.' : 'The site did not send the rulebook (' + r.status + ').' }, 502); }
    // look at the start before passing it on: a sign-in or error page isn't a rulebook
    const rd = r.body.getReader();
    let head = new Uint8Array(0);
    while (head.length < 1024) {
      const { done, value } = await rd.read();
      if (done) break;
      const b = new Uint8Array(head.length + value.length); b.set(head); b.set(value, head.length); head = b;
    }
    if (!new TextDecoder('latin1').decode(head.subarray(0, 1024)).includes('%PDF-')) { await rd.cancel(); return json({ error: 'The site did not send a PDF.' }, 502); }
    let n = head.length;
    const out = new ReadableStream<Uint8Array>({
      start(c) { c.enqueue(head); },
      async pull(c) {
        const { done, value } = await rd.read();
        if (done) return c.close();
        if ((n += value.length) > MAX) { await rd.cancel(); return c.error(new Error('Too big')); }
        c.enqueue(value);
      },
      cancel(e) { return rd.cancel(e); },
    });
    return new Response(out, { headers: { ...CORS, 'Content-Type': 'application/pdf', ...(size && !r.headers.get('content-encoding') ? { 'Content-Length': String(size) } : {}), 'Cache-Control': 'no-store' } });
  } catch (e) {
    return json({ error: (e as Error).message }, 503);
  }
});
