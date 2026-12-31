-- Friends: invite people, and share a game marked Playing today. Safe to run again. It doesn't touch any existing table.
-- Nobody can read or write these tables directly. The app only goes through the functions below, and each one checks who is asking.
-- A friend can see your name and the games you shared with them. Never your lists, notes or email address.
create table if not exists public.friend_names (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 40)
);
create table if not exists public.friend_invites (
  code text primary key,
  user_id uuid not null references auth.users on delete cascade,
  expires timestamptz not null
);
create index if not exists friend_invites_user on public.friend_invites (user_id);
-- one row per friendship, smaller id first
create table if not exists public.friends (
  a uuid not null references auth.users on delete cascade,
  b uuid not null references auth.users on delete cascade,
  primary key (a, b),
  check (a < b)
);
create index if not exists friends_b on public.friends (b);
create table if not exists public.shared_games (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  day date not null,
  k text not null check (k in ('table', 'rpg')),
  q text not null check (q ~ '^[A-Za-z0-9]{1,24}$'),
  title text not null check (length(title) between 1 and 200),
  img text check (img ~ '^https://' and length(img) < 600),
  kind text check (kind in ('rpg', 'tcg', 'mini')),
  year int,
  guests text[] not null default '{}', -- names of players without an account
  unique (owner, day, k, q)
);
create table if not exists public.shared_with (
  game uuid not null references public.shared_games on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  off boolean not null default false, -- they took it off their own page
  primary key (game, user_id)
);
create index if not exists shared_with_user on public.shared_with (user_id);

alter table public.friend_names enable row level security;
alter table public.friend_invites enable row level security;
alter table public.friends enable row level security;
alter table public.shared_games enable row level security;
alter table public.shared_with enable row level security;
revoke all on public.friend_names, public.friend_invites, public.friends, public.shared_games, public.shared_with from public, anon, authenticated;

-- Everything the app shows: my name, my friends, games shared with me, and who I shared mine with (last two days).
create or replace function public.friends_state() returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'name', (select name from public.friend_names where user_id = auth.uid()),
    'friends', coalesce((select json_agg(json_build_object('id', n.user_id, 'name', n.name) order by lower(n.name), n.user_id)
      from public.friends f join public.friend_names n on n.user_id = case when f.a = auth.uid() then f.b else f.a end
      where auth.uid() in (f.a, f.b)), '[]'::json),
    'games', coalesce((select json_agg(json_build_object('id', g.id, 'owner', g.owner, 'day', g.day, 'k', g.k, 'q', g.q,
        'title', g.title, 'img', g.img, 'kind', g.kind, 'year', g.year, 'guests', g.guests,
        'who', (select coalesce(json_agg(json_build_object('id', p.user_id, 'name', n.name, 'off', p.off) order by lower(n.name)), '[]'::json)
          from public.shared_with p join public.friend_names n on n.user_id = p.user_id where p.game = g.id),
        'by', (select name from public.friend_names where user_id = g.owner),
        'off', coalesce((select p.off from public.shared_with p where p.game = g.id and p.user_id = auth.uid()), false)))
      from public.shared_games g where g.day >= current_date - 2
        and (g.owner = auth.uid() or exists (select 1 from public.shared_with p where p.game = g.id and p.user_id = auth.uid()))), '[]'::json))
$$;

create or replace function public.friend_name(n text) returns void language plpgsql security definer set search_path = '' as $$
declare v text := left(btrim(regexp_replace(coalesce(n, ''), '\s+', ' ', 'g')), 40);
begin
  if auth.uid() is null then raise exception 'signin'; end if;
  if v = '' then raise exception 'name'; end if;
  insert into public.friend_names values (auth.uid(), v) on conflict (user_id) do update set name = excluded.name;
end $$;

-- A code works once and for 7 days. The app makes it (12 random characters).
create or replace function public.friend_invite(c text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'signin'; end if;
  if c is null or c !~ '^[a-z0-9]{12}$' then raise exception 'code'; end if;
  if not exists (select 1 from public.friend_names where user_id = auth.uid()) then raise exception 'name'; end if;
  delete from public.friend_invites where expires < now();
  if (select count(*) from public.friend_invites where user_id = auth.uid()) >= 20 then raise exception 'toomany'; end if;
  insert into public.friend_invites values (c, auth.uid(), now() + interval '7 days');
end $$;

-- Who sent this invite? Null if it's used, out of date or wrong.
create or replace function public.friend_peek(c text) returns text language sql stable security definer set search_path = '' as $$
  select n.name from public.friend_invites i join public.friend_names n using (user_id)
  where i.code = c and i.expires > now() and auth.uid() is not null $$;

create or replace function public.friend_accept(c text) returns text language plpgsql security definer set search_path = '' as $$
declare o uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'signin'; end if;
  if not exists (select 1 from public.friend_names where user_id = me) then raise exception 'name'; end if;
  select user_id into o from public.friend_invites where code = c and expires > now() for update;
  if o is null then raise exception 'gone'; end if;
  if o = me then raise exception 'self'; end if;
  if (select count(*) from public.friends where me in (a, b)) >= 100 or (select count(*) from public.friends where o in (a, b)) >= 100 then raise exception 'toomany'; end if;
  delete from public.friend_invites where code = c;
  insert into public.friends values (least(o, me), greatest(o, me)) on conflict do nothing;
  return (select name from public.friend_names where user_id = o);
end $$;

-- Ends it for both people, and takes back the games they shared with each other.
create or replace function public.friend_remove(f uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'signin'; end if;
  delete from public.friends where a = least(f, auth.uid()) and b = greatest(f, auth.uid());
  delete from public.shared_with p using public.shared_games g where p.game = g.id
    and ((g.owner = auth.uid() and p.user_id = f) or (g.owner = f and p.user_id = auth.uid()));
end $$;

-- Share a game I'm playing with some friends. An empty list stops sharing it. Anyone who isn't my friend is ignored.
create or replace function public.game_share(gday date, gk text, gq text, gtitle text, gimg text, gkind text, gyear int, who uuid[], gguests text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); g uuid; w uuid[];
begin
  if me is null then raise exception 'signin'; end if;
  if gday is null or gday not between current_date - 1 and current_date + 1 then raise exception 'day'; end if;
  delete from public.shared_games where owner = me and day < current_date - 2;
  select coalesce(array_agg(x), '{}') into w from (select distinct x from unnest(who) x
    where exists (select 1 from public.friends f where f.a = least(x, me) and f.b = greatest(x, me))) s;
  if cardinality(w) = 0 then delete from public.shared_games where owner = me and day = gday and k = gk and q = gq; return; end if;
  if (select count(*) from public.shared_games where owner = me) >= 100 then raise exception 'toomany'; end if;
  insert into public.shared_games (owner, day, k, q, title, img, kind, year, guests) values (me, gday, gk, gq, left(gtitle, 200), gimg, gkind, gyear,
      coalesce((select array_agg(left(x, 40)) from unnest(gguests[1:20]) x where btrim(x) <> ''), '{}'))
    on conflict (owner, day, k, q) do update set title = excluded.title, img = excluded.img, guests = excluded.guests returning id into g;
  delete from public.shared_with where game = g and user_id <> all (w);
  insert into public.shared_with (game, user_id) select g, unnest(w) on conflict do nothing;
end $$;

-- Take a game a friend shared off my own page. It stays on theirs.
create or replace function public.game_leave(gid uuid) returns void language sql security definer set search_path = '' as $$
  update public.shared_with set off = true where game = gid and user_id = auth.uid() $$;

revoke all on function public.friends_state(), public.friend_name(text), public.friend_invite(text), public.friend_peek(text), public.friend_accept(text),
  public.friend_remove(uuid), public.game_share(date, text, text, text, text, text, int, uuid[], text[]), public.game_leave(uuid) from public, anon;
grant execute on function public.friends_state(), public.friend_name(text), public.friend_invite(text), public.friend_peek(text), public.friend_accept(text),
  public.friend_remove(uuid), public.game_share(date, text, text, text, text, text, int, uuid[], text[]), public.game_leave(uuid) to authenticated;
notify pgrst, 'reload schema';
