-- Rally now has more than one track: keep a best time per track.
alter table public.rally_times add column track text not null default 'wood' check (track in ('wood','cove'));
alter table public.rally_times drop constraint rally_times_pkey, add primary key (player, token, track);
drop function public.rally_submit(int, real, int, int);
drop function public.rally_board();
create function public.rally_submit(course text, fini int, time_s real, raced int, won int) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  if course not in ('wood','cove') or time_s is null or time_s not between 30 and 3600 or raced < 1 or won < 0 or won > raced then
    raise exception 'Impossible time';
  end if;
  insert into public.rally_times as r (player, token, track, best, races, wins)
  values (me, fini, course, time_s, raced, won)
  on conflict (player, token, track) do update
    set best = least(r.best, excluded.best), races = greatest(r.races, excluded.races),
        wins = greatest(r.wins, excluded.wins), updated_at = now();
end $$;
revoke all on function public.rally_submit(text, int, real, int, int) from public, anon;
grant execute on function public.rally_submit(text, int, real, int, int) to authenticated;
create function public.rally_board(course text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('token', token, 'best', best, 'races', races, 'wins', wins, 'you', player = auth.uid()) order by best), '[]'::jsonb)
  from (select * from public.rally_times where track = course order by best limit 20) t
$$;
revoke all on function public.rally_board(text) from public;
grant execute on function public.rally_board(text) to anon, authenticated;
