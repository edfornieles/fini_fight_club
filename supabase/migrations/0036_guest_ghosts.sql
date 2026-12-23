-- Guests share their Dojo teams as ownerless opponents (by design, see useCupGhosts).
-- Signed-in players publish only their own teams; guests only ownerless ones. Teams must be small and sane.
create or replace function public.dojo_publish(batch jsonb)
returns void language plpgsql security definer set search_path to '' as $function$
declare me uuid := auth.uid();
begin
  if jsonb_typeof(batch) <> 'array' or jsonb_array_length(batch) > 50 then raise exception 'Batch too large'; end if;
  if exists(select from jsonb_to_recordset(batch) as g(owner_id uuid, round int, units jsonb)
            where g.owner_id is distinct from me
               or g.round not between 1 and 10
               or g.units is null or length(g.units::text) > 2000) then
    raise exception 'Wrong team';
  end if;
  insert into public.dojo_ghosts(id,owner_id,cup_tier,round,wins,units)
  select g.id,me,g.cup_tier,g.round,g.wins,g.units
  from jsonb_to_recordset(batch) as g(id uuid,owner_id uuid,cup_tier text,round int,wins int,units jsonb)
  on conflict(id) do nothing;
end $function$;
grant execute on function public.dojo_publish(jsonb) to anon, authenticated;
