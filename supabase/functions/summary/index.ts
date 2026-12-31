// Junkie Monkey: asks Claude to write a missing "How to play" summary, when Companion is pressed for a game without one.
// It starts one scheduled task on the app owner's Claude plan, so only the app's admin (public.is_admin) may use it.
// "Verify JWT" is off because this code checks the user itself.
//
// Secret:   SUMMARY_TOKEN, made on the task's API trigger at claude.ai/code/routines. It can only start that one task.
// Request:  POST { game: "287938" } (the BoardGameGeek number)
// Response: { ok: true, state: "started" | "asked" | "ready" }. Errors are { error: "..." }.

const TASK = 'https://api.anthropic.com/v1/claude_code/routines/trig_015FUif2dS6g5cP353dxi8pG/fire';
const LIST = 'https://bantamfowl.github.io/reel-diary/rules/summaries.json';
const AGAIN = 6 * 36e5; // don't ask for the same game again for six hours
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function isAdmin(req: Request): Promise<boolean> {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt || jwt.startsWith('sb_')) return false;
  const key = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const r = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/is_admin', {
    method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' }, body: '{}',
  });
  return r.ok && (await r.json()) === true;
}

const asked = new Map<string, number>();

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let game = '';
  try {
    if (!(await isAdmin(req))) return json({ error: 'Only the owner of the app can ask for summaries.' }, 403);
    const body = await req.json().catch(() => null) as { game?: unknown } | null;
    if (typeof body?.game !== 'string' || !/^[1-9]\d{0,6}$/.test(body.game)) return json({ error: 'That is not a BoardGameGeek number.' }, 400);
    const token = Deno.env.get('SUMMARY_TOKEN');
    if (!token) return json({ error: 'Not set up yet.' }, 501);
    if (Date.now() - (asked.get(body.game) || 0) < AGAIN) return json({ ok: true, state: 'asked' });
    asked.set(game = body.game, Date.now());
    const l = await fetch(LIST, { cache: 'no-store' });
    if (!l.ok) throw new Error('The list of summaries could not be read.');
    if ((await l.json()).games?.[game]) return json({ ok: true, state: 'ready' });
    const r = await fetch(TASK, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token.trim(), 'anthropic-version': '2023-06-01', 'anthropic-beta': 'experimental-cc-routine-2026-04-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'game ' + game }),
      signal: AbortSignal.timeout(30_000),
    });
    await r.body?.cancel();
    if (!r.ok) throw new Error('Claude could not be asked just now (' + r.status + ').');
    return json({ ok: true, state: 'started' });
  } catch (e) {
    asked.delete(game);
    return json({ error: (e as Error).message }, 503);
  }
});
