-- Junkie Monkey: run once in Supabase › SQL Editor › New query › Run.

-- Each person's lists and settings (one row per list), private to them.
create table if not exists public.user_data (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  k text not null,
  v text not null,
  t bigint not null,
  primary key (user_id, k)
);
alter table public.user_data enable row level security;
drop policy if exists "own rows" on public.user_data;
create policy "own rows" on public.user_data for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- The app owner (the first account created becomes the owner).
create table if not exists public.app_admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.app_admins enable row level security;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.app_admins where user_id = auth.uid()) $$;
create or replace function public.first_admin() returns trigger language plpgsql security definer set search_path = ''
  as $$ begin if not exists (select 1 from public.app_admins) then insert into public.app_admins values (new.id); end if; return new; end $$;
drop trigger if exists first_admin on auth.users;
create trigger first_admin after insert on auth.users for each row execute function public.first_admin();
-- If accounts already exist, the earliest one becomes the owner.
insert into public.app_admins select id from auth.users where not exists (select 1 from public.app_admins) order by created_at limit 1;

-- App-wide API keys: every signed-in person can read, only the owner can change.
create table if not exists public.app_config (id int primary key, v text not null, t bigint not null);
alter table public.app_config enable row level security;
drop policy if exists "read" on public.app_config;
drop policy if exists "owner writes" on public.app_config;
create policy "read" on public.app_config for select to authenticated using (true);
create policy "owner writes" on public.app_config for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Owner-only secrets (the GitHub token for background jobs).
create table if not exists public.admin_config (id int primary key, v text not null, t bigint not null);
alter table public.admin_config enable row level security;
drop policy if exists "owner only" on public.admin_config;
create policy "owner only" on public.admin_config for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.user_data, public.app_config, public.admin_config to authenticated;
grant execute on function public.is_admin() to authenticated;

-- Show the board game leaderboard on the fridge (or any screen) without signing in.
-- Same as fridge.sql.
-- Only what the app puts here can be seen: player names, wins and plays. Nobody can list the codes; you need to know one.
create table if not exists public.shared_boards (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9]{8,12}$'),
  v text not null check (length(v) < 20000),
  t bigint not null
);
alter table public.shared_boards enable row level security;
drop policy if exists "own board" on public.shared_boards;
create policy "own board" on public.shared_boards for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.shared_boards from anon;
grant select, insert, update, delete on public.shared_boards to authenticated;
create or replace function public.shared_board(c text) returns text language sql stable security definer set search_path = ''
  as $$ select v from public.shared_boards where code = c $$;
revoke all on function public.shared_board(text) from public;
grant execute on function public.shared_board(text) to anon, authenticated;
notify pgrst, 'reload schema';

-- Friends and shared games are in friends.sql: run that as well.
