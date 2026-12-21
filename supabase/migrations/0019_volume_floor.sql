-- ── Floor battle volume at zero ─────────────────────────────────────────────
-- sell-position decrements total_volume when a player cashes out early. The
-- decrement nets correctly (predict-place added the stake on entry), but guard
-- against any path driving the counter negative (which would render a negative
-- pool in the UI). Idempotent create-or-replace.

set search_path = public;

create or replace function public.bump_battle_volume(p_battle_id text, p_amount bigint)
returns void
language sql
security definer
set search_path = public
as $$
  update public.battle_instances
     set total_volume = greatest(0, total_volume + p_amount)
   where id = p_battle_id;
$$;
