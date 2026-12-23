-- Show the board game leaderboard on the fridge (or any screen) without signing in.
-- Run once in Supabase > SQL Editor > New query > Run. Safe to run again. It doesn't touch any existing lists.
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
