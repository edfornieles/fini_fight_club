-- ── Profit-only vig ─────────────────────────────────────────────────────────
-- The house rake now comes out of the WINNINGS only, not the gross payout. Under
-- the old gross vig a heavy favourite paid < 1× even when it won (e.g. 91¢ →
-- 0.99×) — backing a winner lost money, which reads as broken. Profit-only:
--
--     payout = stake × (1 + (100/locked_pct − 1) × keep)        keep = 1 − fee/100
--
-- so your STAKE always comes back in full and the house only takes its cut of the
-- profit. At 10% fee: 91¢ favourite → 1.09×, 50¢ → 1.90×, 10¢ underdog → 9.1×.
-- house_take (pool − paid) shrinks vs gross vig but stays positive on balanced
-- books. Void path unchanged. Idempotent; same signature as 0017.

set search_path = public;

create or replace function public.resolve_battle(
  p_battle_id           text,
  p_winning_side        text,
  p_end_price_a         numeric,
  p_end_price_b         numeric,
  p_end_price_source    text,
  p_resolution_formula  text,
  p_resolution_calc     text
) returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_battle           record;
  v_predictions      record;
  v_total_pool       bigint := 0;
  v_winning_pool     bigint := 0;
  v_fee_pct          numeric := 0;
  v_keep             numeric := 1;
  v_locked           numeric;
  v_paid_out         bigint := 0;
  v_house_take       bigint := 0;
  v_payout           bigint;
  v_idem             text;
begin
  select * into v_battle from public.battle_instances where id = p_battle_id for update;
  if not found then raise exception 'battle_not_found'; end if;
  if v_battle.resolution_status = 'resolved' then
    return json_build_object('already_resolved', true);
  end if;

  select
    coalesce(sum(stake), 0),
    coalesce(sum(stake) filter (where p_winning_side is not null and side = p_winning_side), 0)
  into v_total_pool, v_winning_pool
  from public.predictions
  where battle_id = p_battle_id and status = 'open';

  -- ── Void: refund every stake (no rake on a void) ──────────────────────────
  if p_winning_side is null then
    for v_predictions in
      select id, wallet_address, stake from public.predictions
       where battle_id = p_battle_id and status = 'open'
    loop
      v_idem := 'predict:refund:' || v_predictions.id::text;
      perform public.credit_balance(
        v_predictions.wallet_address, v_predictions.stake, 'prediction_refund',
        v_idem, p_battle_id, null, null, '{}'::jsonb
      );
      update public.predictions set status = 'voided', payout = v_predictions.stake
       where id = v_predictions.id;
    end loop;
    update public.battle_instances set
      status = 'voided', resolution_status = 'voided',
      official_end_price_a = p_end_price_a, official_end_price_b = p_end_price_b,
      end_price_source = p_end_price_source, end_price_recorded_at = now(),
      resolution_formula = p_resolution_formula, resolution_calculation = p_resolution_calc,
      void_reason = 'no_winning_side'
    where id = p_battle_id;
    return json_build_object('voided', true);
  end if;

  -- ── Fixed-odds, profit-only vig: stake back in full + (1−fee) of the profit ─
  select coalesce(arena_fee_pct, 0) into v_fee_pct from public.economy_config where id = 1;
  if v_fee_pct is null or v_fee_pct < 0 then v_fee_pct := 0; end if;
  if v_fee_pct > 90 then v_fee_pct := 90; end if;  -- safety clamp
  v_keep := 1 - v_fee_pct / 100.0;

  for v_predictions in
    select id, wallet_address, stake, side, locked_pct from public.predictions
     where battle_id = p_battle_id and status = 'open'
  loop
    if v_predictions.side = p_winning_side then
      v_locked := greatest(10, least(90, coalesce(nullif(v_predictions.locked_pct, 0), 50)));
      -- stake + (1−fee) × profit, profit = stake × (100/locked − 1)
      v_payout := floor(v_predictions.stake * (1 + (100.0 / v_locked - 1) * v_keep))::bigint;
      v_paid_out := v_paid_out + v_payout;
      v_idem := 'predict:payout:' || v_predictions.id::text;
      perform public.credit_balance(
        v_predictions.wallet_address, v_payout, 'prediction_payout',
        v_idem, p_battle_id, null, null, '{}'::jsonb
      );
      update public.predictions set status = 'resolved', payout = v_payout where id = v_predictions.id;
    else
      update public.predictions set status = 'resolved', payout = 0 where id = v_predictions.id;
    end if;
  end loop;

  v_house_take := v_total_pool - v_paid_out;

  update public.battle_instances set
    status = 'resolved', resolution_status = 'resolved',
    winning_side = p_winning_side,
    house_take = v_house_take,
    official_end_price_a = p_end_price_a, official_end_price_b = p_end_price_b,
    end_price_source = p_end_price_source, end_price_recorded_at = now(),
    resolution_formula = p_resolution_formula, resolution_calculation = p_resolution_calc
  where id = p_battle_id;

  return json_build_object(
    'resolved', true, 'winning_side', p_winning_side,
    'total_pool', v_total_pool, 'winning_pool', v_winning_pool,
    'fee_pct', v_fee_pct, 'paid_out', v_paid_out, 'house_take', v_house_take
  );
end;
$$;

revoke all on function public.resolve_battle from public, authenticated, anon;
grant execute on function public.resolve_battle to service_role;
