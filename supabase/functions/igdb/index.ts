// Junkie Monkey: IGDB proxy for Game Junkies.
// IGDB (run by Twitch) can't be called straight from a web page: it needs a secret and has no CORS.
// This Supabase Edge Function holds the Twitch credentials, gets the app access token,
// and passes read-only queries from signed-in Junkie Monkey users through to IGDB.
//
// Setup (Supabase dashboard): Edge Functions › Deploy a new function › Via Editor › name it  igdb  › paste this file › Deploy.
// Then Edge Functions › Secrets: add TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET (from dev.twitch.tv/console).
// In the function's Details, turn OFF "Verify JWT" (this code checks the user itself, which also works with the new API keys).

const ENDPOINTS = new Set(['games', 'game_time_to_beats', 'release_dates', 'popularity_primitives', 'platforms', 'game_videos', 'websites']);
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', ...extra } });

let tok: { v: string; exp: number } | null = null;
async function twitchToken(force = false): Promise<string> {
  if (!force && tok && Date.now() < tok.exp) return tok.v;
  const id = Deno.env.get('TWITCH_CLIENT_ID'), secret = Deno.env.get('TWITCH_CLIENT_SECRET');
  if (!id || !secret) throw Object.assign(new Error('TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET secrets are not set'), { code: 'no_secrets' });
  const r = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'client_credentials' }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw Object.assign(new Error('Twitch refused the client id/secret (' + r.status + ')'), { code: 'bad_secrets' });
  tok = { v: j.access_token, exp: Date.now() + ((+j.expires_in || 3600) - 300) * 1000 };
  return tok.v;
}

// Only signed-in users of this Supabase project may use the proxy.
const okUsers = new Map<string, number>();
async function userOk(req: Request): Promise<boolean> {
  const auth = req.headers.get('authorization') || '';
  const jwt = auth.replace(/^Bearer\s+/i, '');
  if (!jwt || jwt.startsWith('sb_')) return false;
  const until = okUsers.get(jwt);
  if (until && until > Date.now()) return true;
  const url = Deno.env.get('SUPABASE_URL');
  const key = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const r = await fetch(url + '/auth/v1/user', { headers: { apikey: key, Authorization: 'Bearer ' + jwt } });
  if (!r.ok) return false;
  if (okUsers.size > 500) okUsers.clear();
  okUsers.set(jwt, Date.now() + 10 * 60 * 1000);
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!(await userOk(req))) return json({ error: 'Sign in to Junkie Monkey first.', code: 'not_signed_in' }, 401);
  let ep = '', q = '';
  try { ({ ep, q } = await req.json()); } catch { /* fall through */ }
  if (!ENDPOINTS.has(ep) || typeof q !== 'string' || q.length > 4000) return json({ error: 'Bad request' }, 400);
  try {
    const call = async (force: boolean) => fetch('https://api.igdb.com/v4/' + ep, {
      method: 'POST',
      headers: { 'Client-ID': Deno.env.get('TWITCH_CLIENT_ID')!, Authorization: 'Bearer ' + (await twitchToken(force)), Accept: 'application/json' },
      body: q,
    });
    let r = await call(false);
    if (r.status === 401) r = await call(true);
    const text = await r.text();
    return new Response(text, { status: r.status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=600' } });
  } catch (e) {
    const err = e as Error & { code?: string };
    return json({ error: err.message, code: err.code || 'igdb_failed' }, 503);
  }
});
