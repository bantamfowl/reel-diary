// Junkie Monkey: board game designers from BoardGameGeek (photo, biography, and pictures of their games).
// Kept apart from the bgg function so this part can change without touching box art and search.
// Uses the same BGG_TOKEN secret. "Verify JWT" is off because this code checks the user itself.
// BGG can't list a designer's games, so the app sends the ids it knows about (designers/data.json) and this checks extra ones.
//
// Person:  POST { id?: "2", name?: "Reiner Knizia", refs?: ["123", ...], hot?: true }  (max 60 refs)
//          -> { person: { id, name, bio, img } | null, games: [{ id, name, year, thumb }, ...] }
//          games = the ones among refs (and BGG's hot list, if hot) that this person designed.
// Art:     POST { art: ["123", ...] }  (max 60)  -> { games: [{ id, name, year, thumb }, ...] }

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

async function bgg(path: string): Promise<string> {
  const token = Deno.env.get('BGG_TOKEN');
  if (!token) throw new Error('BGG_TOKEN secret is not set');
  for (let i = 0; i < 4; i++) {
    const r = await fetch('https://boardgamegeek.com/' + path, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/xml' } });
    if (r.status === 200) return await r.text();
    await r.body?.cancel();
    if (r.status !== 202 && r.status !== 429 && r.status < 500) throw new Error('BGG error ' + r.status);
    await new Promise((res) => setTimeout(res, 700 * (i + 1)));
  }
  throw new Error('BGG is busy, try again');
}

const unx = (s: string) => s.replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
const attr = (x: string, a: string) => unx((x.match(new RegExp('\\s' + a + '="([^"]*)"')) || [])[1] || '');
const tag = (x: string, t: string) => unx((x.match(new RegExp('<' + t + '>\\s*([\\s\\S]*?)\\s*</' + t + '>')) || [])[1] || '');
const items = (x: string) => [...x.matchAll(/<item\b[^>]*>[\s\S]*?<\/item>/g)].map((m) => m[0]);
const pic = (u: string) => (u.startsWith('//') ? 'https:' + u : u);
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

type Game = { id: string; name: string; year: number; thumb: string; des: string[]; type: string };
const seen = new Map<string, { at: number; g: Game }>();
async function games(ids: string[]): Promise<Game[]> {
  const fresh = (id: string) => { const c = seen.get(id); return c && Date.now() - c.at < 864e5 ? c.g : null; };
  const need = ids.filter((id) => !fresh(id));
  for (let i = 0; i < need.length; i += 20) {
    for (const it of items(await bgg('xmlapi2/thing?id=' + need.slice(i, i + 20).join(',')))) {
      const g: Game = {
        id: attr(it, 'id'), type: attr(it, 'type'), name: attr((it.match(/<name type="primary"[^>]*>/) || [''])[0], 'value'),
        year: +attr((it.match(/<yearpublished\b[^>]*>/) || [''])[0], 'value') || 0, thumb: pic(tag(it, 'thumbnail')),
        des: [...it.matchAll(/<link\b[^>]*type="boardgamedesigner"[^>]*>/g)].map((m) => attr(m[0], 'id')),
      };
      if (seen.size > 5000) seen.clear();
      seen.set(g.id, { at: Date.now(), g });
    }
  }
  return ids.map(fresh).filter((g): g is Game => !!g);
}
let hotIds: { at: number; v: string[] } | null = null;
async function hot(): Promise<string[]> {
  if (!hotIds || Date.now() - hotIds.at > 36e5) hotIds = { at: Date.now(), v: items(await bgg('xmlapi2/hot?type=boardgame')).map((x) => attr(x, 'id')) };
  return hotIds.v;
}
async function person(id: string, name: string) {
  if (!id && name) {
    const L = items(await bgg('xmlapi2/search?type=boardgamedesigner&query=' + encodeURIComponent(name)));
    id = attr(L.find((x) => norm(attr((x.match(/<name\b[^>]*>/) || [''])[0], 'value')) === norm(name)) || '', 'id');
  }
  if (!id) return null;
  const [a, b] = await Promise.all([bgg('xmlapi/boardgamedesigner/' + id), bgg('xmlapi2/person?id=' + id).catch(() => '')]);
  const nm = tag(a, 'name');
  // BGG biographies run on into awards, links and lists of games: the first part is enough
  const bio = unx(tag(a, 'description')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 900);
  return nm ? { id, name: nm, bio, img: pic(tag(b, 'thumbnail') || tag(b, 'image')) } : null;
}

const idList = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map(String).filter((x) => /^\d{1,9}$/.test(x)))].slice(0, 60);
const out = (L: Game[]) => L.map(({ id, name, year, thumb }) => ({ id, name, year, thumb }));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!(await userOk(req))) return json({ error: 'Sign in to Junkie Monkey first.' }, 401);
  let b: { id?: unknown; name?: unknown; refs?: unknown; hot?: unknown; art?: unknown } = {};
  try { b = (await req.json()) || {}; } catch { /* fall through */ }
  try {
    if (b.art) return json({ games: out(await games(idList(b.art))) });
    const id = /^\d{1,9}$/.test(String(b.id || '')) ? String(b.id) : '', name = typeof b.name === 'string' ? b.name.slice(0, 120) : '';
    if (!id && !name) return json({ error: 'Bad request' }, 400);
    const p = await person(id, name);
    if (!p) return json({ person: null, games: [] });
    const ids = [...new Set([...idList(b.refs), ...(b.hot ? await hot().catch(() => []) : [])])];
    return json({ person: p, games: out((await games(ids)).filter((g) => g.type === 'boardgame' && g.des.includes(p.id))) });
  } catch (e) {
    return json({ error: (e as Error).message }, 503);
  }
});
