-- Additive. Best Fini Rally times for signed-in players, shared on the leaderboard.
-- Others see the Fini, its time, wins and races: never a name or account id.
create table public.rally_times (
  player uuid not null references auth.users on delete cascade,
  token int not null check (token > 0),
  best real not null check (best between 30 and 3600),
  races int not null check (races between 1 and 100000),
  wins int not null check (wins between 0 and races),
  updated_at timestamptz not null default now(),
  primary key (player, token)
);
create index rally_times_best on public.rally_times (best);
alter table public.rally_times enable row level security;
revoke all on public.rally_times from public, anon, authenticated;

-- Times come from the player's device, so only sanity checks apply: nothing of value hangs on a place.
create function public.rally_submit(fini int, time_s real, raced int, won int) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  if time_s is null or time_s not between 30 and 3600 or raced < 1 or won < 0 or won > raced then
    raise exception 'Impossible time';
  end if;
  insert into public.rally_times as r (player, token, best, races, wins)
  values (me, fini, time_s, raced, won)
  on conflict (player, token) do update
    set best = least(r.best, excluded.best), races = greatest(r.races, excluded.races),
        wins = greatest(r.wins, excluded.wins), updated_at = now();
end $$;
revoke all on function public.rally_submit(int, real, int, int) from public, anon;
grant execute on function public.rally_submit(int, real, int, int) to authenticated;

create function public.rally_board() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('token', token, 'best', best, 'races', races, 'wins', wins, 'you', player = auth.uid()) order by best), '[]'::jsonb)
  from (select * from public.rally_times order by best limit 20) t
$$;
revoke all on function public.rally_board() from public;
grant execute on function public.rally_board() to anon, authenticated;
