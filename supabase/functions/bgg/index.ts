// Junkie Monkey: BoardGameGeek proxy for Tabletop and RPG Junkies (box and cover art).
// BGG's XML API needs a registered app token and can't be called from a web page (no CORS),
// so this Supabase Edge Function holds the token and looks up images for signed-in users.
//
// Setup (Supabase dashboard): Edge Functions › Deploy a new function › Via Editor › name it  bgg  › paste this file › Deploy.
// Then Edge Functions › Secrets: add BGG_TOKEN (from boardgamegeek.com/applications, non-commercial use).
// In the function's Details, turn OFF "Verify JWT" (this code checks the user itself).
//
// Request:  POST { items: [{ ref?: "boardgame/123" | "rpgitem/456" | "rpg/789", name?: "Wavelength", kind: "boardgame" | "rpg", year?: 2019 }] }  (max 25)
// Response: { results: [{ ref, img, thumb, name } | null, ...] }  in the same order.
// Videos:   POST { videos: ["boardgame/123" | "rpgitem/456" | "rpg/789", ...] }  (max 25)
//           -> { videos: { "boardgame/123": [{ yt, title, cat, lang, date }], ... } }  YouTube videos users linked on BGG/RPGGeek.
//           For an RPG line (rpg/…) the videos come from its core book.
// Search:   POST { search: ["wingspan pocket", ...], kind: "boardgame" | "rpg" }  (max 4 spellings)
//           -> { found: [{ ref, name, year, img, thumb, n }, ...] }  n = how many people rated it.
// Hot:      POST { hot: "boardgame" | "rpg" }
//           -> { hot: [{ ref, name, year, thumb, rank }, ...] }  BGG's hot list (what people are looking at most right now).
// Details:  POST { detail: "boardgame/123" }
//           -> { detail: { ref, name, year, img, thumb, minp, maxp, dur, desc, des, pub, ex: [{ ref, name }] } }

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', ...extra } });

const okUsers = new Map<string, number>();
async function userOk(req: Request): Promise<boolean> {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt || jwt.startsWith('sb_')) return false;
  const until = okUsers.get(jwt);
  if (until && until > Date.now()) return true;
  const key = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const r = await fetch(Deno.env.get('SUPABASE_URL') + '/auth/v1/user', { headers: { apikey: key, Authorization: 'Bearer ' + jwt } });
  if (!r.ok) return false;
  if (okUsers.size > 500) okUsers.clear();
  okUsers.set(jwt, Date.now() + 10 * 60 * 1000);
  return true;
}

const API = 'https://boardgamegeek.com/xmlapi2/';
async function bgg(path: string): Promise<string> {
  const token = Deno.env.get('BGG_TOKEN');
  if (!token) throw Object.assign(new Error('BGG_TOKEN secret is not set'), { code: 'no_secrets' });
  for (let i = 0; i < 4; i++) {
    const r = await fetch(API + path, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/xml' } });
    if (r.status === 401 || r.status === 403) throw Object.assign(new Error('BGG refused the token (' + r.status + ')'), { code: 'bad_secrets' });
    if (r.status === 200) return await r.text();
    if (r.status !== 202 && r.status !== 429 && r.status < 500) throw new Error('BGG error ' + r.status);
    await new Promise((res) => setTimeout(res, 700 * (i + 1)));
  }
  throw new Error('BGG is busy, try again');
}

const unx = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
const tag = (xml: string, t: string) => { const m = xml.match(new RegExp('<' + t + '>\\s*([^<]*?)\\s*</' + t + '>')); return m ? unx(m[1]) : ''; };
const attr = (xml: string, a: string) => { const m = xml.match(new RegExp('\\s' + a + '="([^"]*)"')); return m ? unx(m[1]) : ''; };
const items = (xml: string) => [...xml.matchAll(/<item\b[^>]*>[\s\S]*?<\/item>|<item\b[^>]*\/>/g)].map((m) => m[0]);
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const fixUrl = (u: string) => (u && u.startsWith('//') ? 'https:' + u : u);

type Art = { ref: string; img: string; thumb: string; name: string } | null;
const cache = new Map<string, { at: number; v: Art }>();
const DAY = 864e5;
const fromCache = (k: string) => { const c = cache.get(k); return c && Date.now() - c.at < 7 * DAY ? c : null; };
const toCache = (k: string, v: Art) => { if (cache.size > 3000) cache.clear(); cache.set(k, { at: Date.now(), v }); };

// image + thumbnail for things (boardgame / rpgitem), max 20 ids per call
async function things(ids: string[]): Promise<Map<string, Art>> {
  const out = new Map<string, Art>();
  for (let i = 0; i < ids.length; i += 20) {
    const xml = await bgg('thing?id=' + ids.slice(i, i + 20).join(','));
    for (const it of items(xml)) {
      const id = attr(it, 'id'), type = attr(it, 'type');
      const nm = it.match(/<name type="primary"[^>]*value="([^"]*)"/);
      out.set(id, { ref: type + '/' + id, img: fixUrl(tag(it, 'image')), thumb: fixUrl(tag(it, 'thumbnail')), name: nm ? unx(nm[1]) : '' });
    }
  }
  return out;
}
// RPGGeek "rpg" entries are game lines whose own picture is usually the logo, so use the cover of the line's core book instead.
// A line also lists every third-party module (Mothership has hundreds), so go by the title first, then by how many people rated it.
const CORE = [/core (set|box|rule ?book|rules)/i, /core\b/i, /rule ?book/i, /(player|warden|keeper|game ?master)'?s'? (\w+ )?(handbook|guide|manual)/i, /starter|beginner|quick ?start/i];
const coreScore = (n: string) => { const i = CORE.findIndex((re) => re.test(n)); return i < 0 ? CORE.length : i; };
const NOTBOOK = /homebrew|screen|dice|cards?\b|deck|map|token|miniature|compatible|character sheet/i;
type Book = NonNullable<Art> & { n: number };
function bestBook(books: Book[], line: string): Book | null {
  const ln = norm(line);
  // a core-sounding title counts for four times its ratings, so a famous module can't beat the rulebook but an obscure "rulebook" can't win either
  const score = (b: Book) => (b.n + 1) * (norm(b.name) === ln || coreScore(b.name) < CORE.length ? 4 : 1);
  const ok = books.filter((b) => (b.img || b.thumb) && !NOTBOOK.test(b.name));
  ok.sort((a, b) => score(b) - score(a) || coreScore(a.name) - coreScore(b.name) || +a.ref.split('/')[1] - +b.ref.split('/')[1]);
  return ok[0] || null;
}
// the line's own entry and its core book
async function lineOf(id: string): Promise<{ own: Art; book: Book | null }> {
  const it = items(await bgg('family?id=' + id))[0];
  if (!it) return { own: null, book: null };
  const line = primary(it);
  const own: Art = { ref: 'rpg/' + id, img: fixUrl(tag(it, 'image')), thumb: fixUrl(tag(it, 'thumbnail')), name: line };
  const links = [...it.matchAll(/<link\b[^>]*>/g)].map((m) => ({ id: attr(m[0], 'id'), name: attr(m[0], 'value') })).filter((l) => /^\d+$/.test(l.id) && !NOTBOOK.test(l.name));
  // up to 60 to look at: core-sounding titles first, then the earliest added (the line's first books)
  const rank = (n: string) => (norm(n) === norm(line) ? -1 : coreScore(n));
  const early = [...links].sort((a, b) => +a.id - +b.id);
  const core = early.filter((l) => rank(l.name) < CORE.length).sort((a, b) => rank(a.name) - rank(b.name)).slice(0, 40);
  const ids = [...new Set([...core, ...early].map((l) => l.id))].slice(0, 60);
  const books: Book[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    for (const b of items(await bgg('thing?stats=1&id=' + ids.slice(i, i + 20).join(',')))) {
      books.push({ ref: attr(b, 'type') + '/' + attr(b, 'id'), img: fixUrl(tag(b, 'image')), thumb: fixUrl(tag(b, 'thumbnail')), name: primary(b), n: +val(b, 'usersrated') || 0 });
    }
  }
  const book = bestBook(books, line);
  console.log(`cover for ${line} (rpg/${id}): ${book ? `${book.name} (${book.ref}, ${book.n} ratings)` : 'none'}, from ${books.length} of ${links.length}`);
  return { own, book };
}
async function family(id: string): Promise<Art> {
  const { own, book } = await lineOf(id);
  return own && book ? { ref: own.ref, img: book.img, thumb: book.thumb, name: book.name } : own;
}
// best matching id for a name: exact name first (closest year), else the first result whose name starts with it
async function findId(name: string, kind: string, year?: number): Promise<string> {
  const type = kind === 'rpg' ? 'rpgitem' : 'boardgame';
  const q = encodeURIComponent(name);
  const pick = (xml: string, exactOnly: boolean) => {
    const n = norm(name);
    const rows = items(xml).map((it) => ({ id: attr(it, 'id'), name: (it.match(/<name[^>]*value="([^"]*)"/) || [])[1] || '', year: +(attr(it.match(/<yearpublished[^>]*\/>/)?.[0] || '', 'value') || 0) }))
      .map((r) => ({ ...r, n: norm(unx(r.name)) }));
    let c = rows.filter((r) => r.n === n);
    if (!c.length && !exactOnly) c = rows.filter((r) => r.n.startsWith(n + ' ') && !/homebrew|screen|dice|cards?\b|deck|map|token|miniature/.test(r.n)).sort((a, b) => coreScore(a.n) - coreScore(b.n) || a.n.length - b.n.length);
    if (year && c.length > 1) c.sort((a, b) => Math.abs((a.year || 0) - year) - Math.abs((b.year || 0) - year));
    return c[0]?.id || '';
  };
  let id = pick(await bgg(`search?type=${type}&exact=1&query=${q}`), true);
  if (!id) id = pick(await bgg(`search?type=${type}&query=${q}`), false);
  return id;
}

// YouTube videos linked to things (newest first), cached a day
const vcache = new Map<string, { at: number; v: Vid[] }>();
type Vid = { yt: string; title: string; cat: string; lang: string; date: string };
const ytId = (u: string) => (u.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/) || [])[1] || '';
async function thingVideos(ids: string[]): Promise<Map<string, Vid[]>> {
  const out = new Map<string, Vid[]>();
  for (let i = 0; i < ids.length; i += 20) {
    const xml = await bgg('thing?videos=1&id=' + ids.slice(i, i + 20).join(','));
    for (const it of items(xml)) {
      const vids = [...it.matchAll(/<video\b[^>]*\/?>/g)].map((m) => m[0])
        .map((v) => ({ yt: ytId(attr(v, 'link')), title: attr(v, 'title'), cat: attr(v, 'category'), lang: attr(v, 'language'), date: attr(v, 'postdate').slice(0, 10) }))
        .filter((v) => v.yt).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
      out.set(attr(it, 'id'), vids);
    }
  }
  return out;
}
async function coreBook(fid: string): Promise<string> {
  const { book } = await lineOf(fid);
  return book ? book.ref.split('/')[1] : '';
}
async function videos(refs: string[]): Promise<Record<string, Vid[]>> {
  const res: Record<string, Vid[]> = {};
  const idOf = new Map<string, string>();
  for (const r of refs) {
    const c = vcache.get(r);
    if (c && Date.now() - c.at < DAY) { res[r] = c.v; continue; }
    idOf.set(r, r.startsWith('rpg/') ? await coreBook(r.split('/')[1]).catch(() => '') : r.split('/')[1]);
  }
  const ids = [...new Set([...idOf.values()].filter(Boolean))];
  const m = ids.length ? await thingVideos(ids) : new Map<string, Vid[]>();
  for (const [r, id] of idOf) { const v = m.get(id) || []; res[r] = v; if (vcache.size > 3000) vcache.clear(); vcache.set(r, { at: Date.now(), v }); }
  return res;
}

// search everything on BGG / RPGGeek by name
type Hit = { ref: string; name: string; year: number; img: string; thumb: string; n: number };
const scache = new Map<string, { at: number; v: Hit[] }>();
const val = (xml: string, t: string) => attr(xml.match(new RegExp('<' + t + '\\b[^>]*>'))?.[0] || '', 'value');
const primary = (it: string) => { const m = it.match(/<name type="primary"[^>]*value="([^"]*)"/) || it.match(/<name\b[^>]*value="([^"]*)"/); return m ? unx(m[1]) : ''; };
async function searchAll(qs: string[], kind: string): Promise<Hit[]> {
  const type = kind === 'rpg' ? 'rpgitem' : 'boardgame';
  const ck = type + ':' + qs.map(norm).join('|');
  const c = scache.get(ck);
  if (c && Date.now() - c.at < DAY) return c.v;
  const best = new Map<string, number>();
  for (const q of qs) {
    const n = norm(q);
    for (const it of items(await bgg(`search?type=${type}&query=${encodeURIComponent(q)}`))) {
      const nm = norm(unx((it.match(/<name\b[^>]*value="([^"]*)"/) || [])[1] || ''));
      const s = nm === n ? 0 : (nm.startsWith(n) ? 1 : 2) + Math.min(nm.length, 99) / 100;
      const id = attr(it, 'id');
      if (id && s < (best.get(id) ?? 9)) best.set(id, s);
    }
  }
  const ids = [...best].sort((a, b) => a[1] - b[1]).slice(0, 40).map((x) => x[0]);
  const out: Hit[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    for (const it of items(await bgg('thing?stats=1&id=' + ids.slice(i, i + 20).join(',')))) {
      out.push({ ref: attr(it, 'type') + '/' + attr(it, 'id'), name: primary(it), year: +val(it, 'yearpublished') || 0, img: fixUrl(tag(it, 'image')), thumb: fixUrl(tag(it, 'thumbnail')), n: +val(it, 'usersrated') || 0 });
    }
  }
  const v = out.filter((h) => h.name).sort((a, b) => b.n - a.n);
  if (scache.size > 500) scache.clear();
  scache.set(ck, { at: Date.now(), v });
  return v;
}
const hotCache: Record<string, { at: number; v: unknown[] }> = {};
async function hot(type: string) {
  const c = hotCache[type];
  if (c && Date.now() - c.at < 3600e3) return c.v;
  const v = items(await bgg('hot?type=' + type)).map((it) => {
    const id = attr(it, 'id');
    const thumb = (it.match(/<thumbnail\b[^>]*value="([^"]*)"/) || [])[1] || '';
    return {
      ref: (type === 'rpg' ? 'rpg/' : 'boardgame/') + id,
      name: unx((it.match(/<name\b[^>]*value="([^"]*)"/) || [])[1] || ''),
      year: +((it.match(/<yearpublished\b[^>]*value="([^"]*)"/) || [])[1] || 0) || 0,
      thumb: fixUrl(unx(thumb)),
      rank: +attr(it, 'rank') || 0,
    };
  }).filter((h) => h.name && /\d$/.test(h.ref));
  hotCache[type] = { at: Date.now(), v };
  return v;
}
async function detail(ref: string) {
  const it = items(await bgg('thing?id=' + ref.split('/')[1]))[0];
  if (!it) return null;
  const links = [...it.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]);
  const names = (t: string, max: number) => links.filter((l) => attr(l, 'type') === t).slice(0, max).map((l) => attr(l, 'value')).join(', ');
  return {
    ref, name: primary(it), year: +val(it, 'yearpublished') || 0, img: fixUrl(tag(it, 'image')), thumb: fixUrl(tag(it, 'thumbnail')),
    minp: val(it, 'minplayers'), maxp: val(it, 'maxplayers'), dur: +val(it, 'playingtime') || 0,
    desc: unx(unx(tag(it, 'description'))).replace(/\s+/g, ' ').trim().slice(0, 700),
    des: names('boardgamedesigner', 4) || names('rpgdesigner', 4), pub: names('boardgamepublisher', 1) || names('rpgpublisher', 1),
    ex: links.filter((l) => attr(l, 'type') === 'boardgameexpansion' && attr(l, 'inbound') !== 'true').slice(0, 60).map((l) => ({ ref: 'boardgameexpansion/' + attr(l, 'id'), name: attr(l, 'value') })),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!(await userOk(req))) return json({ error: 'Sign in to Junkie Monkey first.', code: 'not_signed_in' }, 401);
  let list: { ref?: string; name?: string; kind?: string; year?: number }[] = [];
  let vlist: unknown = null, sq: unknown = null, dref: unknown = null, kind: unknown = '', hq: unknown = null;
  try { ({ items: list, videos: vlist, search: sq, detail: dref, kind, hot: hq } = await req.json()); } catch { /* fall through */ }
  if (hq === 'boardgame' || hq === 'rpg') {
    try { return json({ hot: await hot(hq) }, 200, { 'Cache-Control': 'private, max-age=3600' }); }
    catch (e) { const err = e as Error & { code?: string }; return json({ error: err.message, code: err.code || 'bgg_failed' }, 503); }
  }
  if (Array.isArray(sq) || typeof dref === 'string') {
    try {
      if (typeof dref === 'string') {
        if (!/^(boardgame|boardgameexpansion|rpgitem)\/\d+$/.test(dref)) return json({ error: 'Bad request' }, 400);
        return json({ detail: await detail(dref) }, 200, { 'Cache-Control': 'private, max-age=3600' });
      }
      const qs = (sq as unknown[]).filter((q): q is string => typeof q === 'string' && !!q.trim() && q.length < 200).slice(0, 4);
      return json({ found: qs.length ? await searchAll(qs, kind === 'rpg' ? 'rpg' : 'boardgame') : [] }, 200, { 'Cache-Control': 'private, max-age=3600' });
    } catch (e) { const err = e as Error & { code?: string }; return json({ error: err.message, code: err.code || 'bgg_failed' }, 503); }
  }
  if (Array.isArray(vlist)) {
    const refs = vlist.filter((r): r is string => typeof r === 'string' && /^(boardgame|boardgameexpansion|rpgitem|rpg)\/\d+$/.test(r)).slice(0, 25);
    try { return json({ videos: await videos(refs) }, 200, { 'Cache-Control': 'private, max-age=3600' }); }
    catch (e) { const err = e as Error & { code?: string }; return json({ error: err.message, code: err.code || 'bgg_failed' }, 503); }
  }
  if (!Array.isArray(list) || list.length > 25) return json({ error: 'Bad request' }, 400);
  try {
    const res: Art[] = new Array(list.length).fill(null);
    const refs: string[] = [];
    // 1) turn names into ids where there's no BGG id yet
    for (let i = 0; i < list.length; i++) {
      const x = list[i] || {};
      let ref = String(x.ref || '');
      if (!/^(boardgame|boardgameexpansion|rpgitem|rpg)\/\d+$/.test(ref)) ref = '';
      if (!ref && x.name && typeof x.name === 'string' && x.name.length < 200) {
        const ck = 'n:' + (x.kind || '') + ':' + norm(x.name) + ':' + (x.year || '');
        const c = fromCache(ck);
        if (c) ref = c.v?.ref || '';
        else { const id = await findId(x.name, x.kind || 'boardgame', x.year); ref = id ? (x.kind === 'rpg' ? 'rpgitem/' : 'boardgame/') + id : ''; toCache(ck, ref ? { ref, img: '', thumb: '', name: '' } : null); }
      }
      refs[i] = ref;
    }
    // 2) fetch images: things in batches, RPG families one by one
    const need = [...new Set(refs.filter((r) => r && !r.startsWith('rpg/') && !fromCache('r:' + r)).map((r) => r.split('/')[1]))];
    if (need.length) { const m = await things(need); for (const id of need) { const r = refs.find((x) => x.split('/')[1] === id)!; toCache('r:' + r, m.get(id) || null); } }
    for (let i = 0; i < refs.length; i++) {
      const r = refs[i];
      if (!r) continue;
      let c = fromCache('r:' + r);
      if (!c && r.startsWith('rpg/')) { toCache('r:' + r, await family(r.split('/')[1]).catch(() => null)); c = fromCache('r:' + r); }
      res[i] = c?.v && (c.v.img || c.v.thumb) ? c.v : null;
    }
    return json({ results: res }, 200, { 'Cache-Control': 'private, max-age=3600' });
  } catch (e) {
    const err = e as Error & { code?: string };
    return json({ error: err.message, code: err.code || 'bgg_failed' }, 503);
  }
});
