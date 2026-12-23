-- Additive. Weekly league groups of 16 made of real signed-in players.
-- Other players see a seat number, points and three Finis: never a name or an account id.
create table public.dojo_league (
  week date not null check(extract(isodow from week)=1),
  player uuid not null references auth.users on delete cascade,
  spot int not null,
  points int not null default 0,
  battles int not null default 0 check(battles between 0 and 30),
  finis int[] not null check(cardinality(finis)=3 and array_position(finis,null) is null),
  primary key(week,player),
  unique(week,spot)
);
create index dojo_league_player on public.dojo_league(player);
alter table public.dojo_league enable row level security;
revoke all on public.dojo_league from public,anon,authenticated;

-- Reports your week so far and returns your group. Scores come from the player's device, so
-- they are capped at what the rules allow; do not attach anything of value to a place.
create function public.dojo_league_sync(season date, score int, fought int, trio int[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); mine int;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if fought is null or score is null or fought not between 0 and 30
     or score not between 0 and fought*9+(fought/5)*15 then raise exception 'Impossible score'; end if;
  -- Weeks start at local midnight, so allow for every time zone.
  if (now() at time zone 'utc') between season - interval '14 hours' and season + interval '7 days 14 hours' then
    if fought>0 then
      perform pg_advisory_xact_lock(hashtext('dojo_league'),season-date '2026-01-01');
      insert into public.dojo_league as l(week,player,spot,points,battles,finis)
      values(season,me,(select coalesce(max(x.spot)+1,0) from public.dojo_league x where x.week=season),score,fought,trio)
      on conflict(week,player) do update
        set points=greatest(l.points,excluded.points),battles=greatest(l.battles,excluded.battles),finis=excluded.finis;
    end if;
  end if;
  select l.spot into mine from public.dojo_league l where l.week=season and l.player=me;
  if mine is null then return null; end if;
  return jsonb_build_object('seat',mine%16,'rivals',coalesce((
    select jsonb_agg(jsonb_build_object('seat',l.spot%16,'points',l.points,'finis',l.finis) order by l.spot)
    from public.dojo_league l where l.week=season and l.spot/16=mine/16 and l.player<>me),'[]'::jsonb));
end $$;
revoke all on function public.dojo_league_sync(date,int,int,int[]) from public,anon;
grant execute on function public.dojo_league_sync(date,int,int,int[]) to authenticated;
