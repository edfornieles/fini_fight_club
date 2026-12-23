-- Site audit, 22 Dec 2026.

-- 1. Only signed-in players can publish Dojo ghost teams, and each team belongs to its publisher.
create or replace function public.dojo_publish(batch jsonb)
returns void language plpgsql security definer set search_path to '' as $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  if jsonb_array_length(batch)>50 then raise exception 'Batch too large'; end if;
  if exists(select from jsonb_to_recordset(batch) as g(owner_id uuid) where g.owner_id is distinct from me) then
    raise exception 'Wrong player';
  end if;
  insert into public.dojo_ghosts(id,owner_id,cup_tier,round,wins,units)
  select g.id,me,g.cup_tier,g.round,g.wins,g.units
  from jsonb_to_recordset(batch) as g(id uuid,owner_id uuid,cup_tier text,round int,wins int,units jsonb)
  on conflict(id) do nothing;
end $function$;
revoke execute on function public.dojo_publish(jsonb) from public, anon;
grant execute on function public.dojo_publish(jsonb) to authenticated;

-- 2. The automatic row-security trigger function is not an API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- 3. Starlight Loop times can be saved.
alter table public.rally_times drop constraint rally_times_track_check;
alter table public.rally_times add constraint rally_times_track_check check (track in ('wood','cove','star'));
create or replace function public.rally_submit(course text, fini integer, time_s real, raced integer, won integer)
returns void language plpgsql security definer set search_path to '' as $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  if course not in ('wood','cove','star') or time_s is null or time_s not between 30 and 3600 or raced < 1 or won < 0 or won > raced then
    raise exception 'Impossible time';
  end if;
  insert into public.rally_times as r (player, token, track, best, races, wins)
  values (me, fini, course, time_s, raced, won)
  on conflict (player, token, track) do update
    set best = least(r.best, excluded.best), races = greatest(r.races, excluded.races),
        wins = greatest(r.wins, excluded.wins), updated_at = now();
end $function$;

-- 4. Faster row checks and a missing index.
alter policy dojo_play on public.dojo_ghosts using (owner_id is null or owner_id is distinct from (select auth.uid()));
alter policy dojo_own_receipts on public.dojo_activity using (player = (select auth.uid()));
create index if not exists dojo_ghosts_owner on public.dojo_ghosts(owner_id);
