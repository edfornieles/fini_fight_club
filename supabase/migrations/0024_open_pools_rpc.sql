-- ── Disk IO: aggregate the drip's pool read server-side ─────────────────────
-- dripOnce() (runs every drip tick) only needs the CURRENT stake total per
-- battle/side. It used to pull up to 8,000 raw open-prediction rows over the
-- wire every tick and sum them in JS. This RPC does the SUM in Postgres —
-- reading only OPEN rows via the predictions_open_idx partial index (0023) and
-- returning ~2 rows per open battle (~160 total) instead of thousands.
--
-- Pair with 0023 (the partial index) — that's what keeps this aggregate cheap.

create or replace function public.open_battle_pools()
returns table (battle_id text, side text, total bigint)
language sql
stable
security definer
set search_path = public
as $$
  select p.battle_id, p.side, sum(p.stake)::bigint as total
  from public.predictions p
  where p.status = 'open'
  group by p.battle_id, p.side
$$;

-- The bet-drip worker calls this with the service-role key.
grant execute on function public.open_battle_pools() to service_role;
