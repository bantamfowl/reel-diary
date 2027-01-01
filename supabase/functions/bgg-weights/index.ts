// Junkie Monkey: how heavy (complex) board games are, how many can play and how long they take, from BoardGameGeek.
// Kept apart from the bgg function so this small part can change without touching box art and search.
// Uses the same BGG_TOKEN secret. "Verify JWT" is off because this code checks the user itself.
//
// Request:  POST { refs: ["boardgame/123", ...] }  (max 60)
// Response: { weights: { "boardgame/123": 3.03, "boardgame/456": 0 } }  1 (light) to 5 (heavy); 0 means nobody has rated it.
//             facts: { "boardgame/123": { p: [min, max players], t: [min, max minutes] } } }  0 means BGG doesn't say.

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
  return r.ok;
}

async function things(ids: string[]): Promise<string> {
  const token = Deno.env.get('BGG_TOKEN');
  if (!token) throw new Error('BGG_TOKEN secret is not set');
  for (let i = 0; i < 4; i++) {
    const r = await fetch('https://boardgamegeek.com/xmlapi2/thing?stats=1&id=' + ids.join(','), { headers: { Authorization: 'Bearer ' + token, Accept: 'application/xml' } });
    if (r.status === 200) return await r.text();
    if (r.status !== 202 && r.status !== 429 && r.status < 500) throw new Error('BGG error ' + r.status);
    await r.body?.cancel();
    await new Promise((res) => setTimeout(res, 700 * (i + 1)));
  }
  throw new Error('BGG is busy, try again');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!(await userOk(req))) return json({ error: 'Sign in to Junkie Monkey first.' }, 401);
  let refs: unknown = null;
  try { ({ refs } = await req.json()); } catch { /* fall through */ }
  if (!Array.isArray(refs)) return json({ error: 'Bad request' }, 400);
  const ok = [...new Set(refs.filter((r): r is string => typeof r === 'string' && /^boardgame(expansion)?\/\d+$/.test(r)))].slice(0, 60);
  try {
    const byId = new Map<string, { wt: number; p: number[]; t: number[] }>();
    for (let i = 0; i < ok.length; i += 20) {
      const xml = await things(ok.slice(i, i + 20).map((r) => r.split('/')[1]));
      for (const m of xml.matchAll(/<item\b[^>]*\sid="(\d+)"[^>]*>([\s\S]*?)<\/item>/g)) {
        const n = (tag: string) => +(m[2].match(new RegExp('<' + tag + '\\b[^>]*\\svalue="([\\d.]+)"'))?.[1] || 0);
        const any = n('playingtime');
        byId.set(m[1], { wt: n('averageweight'), p: [n('minplayers'), n('maxplayers')], t: [n('minplaytime') || any, n('maxplaytime') || any] });
      }
    }
    // games BGG didn't return are left out, so the app asks again another time
    const got = ok.flatMap((r) => { const g = byId.get(r.split('/')[1]); return g ? [{ r, g }] : []; });
    return json({ weights: Object.fromEntries(got.map(({ r, g }) => [r, g.wt])), facts: Object.fromEntries(got.map(({ r, g }) => [r, { p: g.p, t: g.t }])) });
  } catch (e) {
    return json({ error: (e as Error).message }, 503);
  }
});
