-- ── Fixed-odds settlement (Polymarket-style) ───────────────────────────────
-- Previously resolve_battle paid PARIMUTUEL (winners split the pool), but
-- predict-place locks each bet's odds and the UI shows a fixed "to win @ entry ¢"
-- figure — so players were paid ~half what the screen promised. This makes
-- settlement honour the locked odds:
--
--     payout = floor(stake × 100 / locked_pct × (1 - fee/100))
--
-- i.e. you lock your price when you bet and win exactly that, minus the house
-- rake (arena_fee_pct). locked_pct is clamped 10..90 (predict-place already does
-- this) so the max multiplier is 10×. The house now carries per-battle
-- directional risk (it's the bookmaker); house_take = pool − total paid, and can
-- go negative on a battle the book got wrong. The 30% margin makes that rare.
-- Void path unchanged (full refund, no rake). Idempotent; same signature as 0016.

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

  -- ── Fixed-odds payout: each winner gets their LOCKED price, minus the rake ──
  select coalesce(arena_fee_pct, 0) into v_fee_pct from public.economy_config where id = 1;
  if v_fee_pct is null or v_fee_pct < 0 then v_fee_pct := 0; end if;
  if v_fee_pct > 90 then v_fee_pct := 90; end if;  -- safety clamp
  v_keep := 1 - v_fee_pct / 100.0;

  for v_predictions in
    select id, wallet_address, stake, side, locked_pct from public.predictions
     where battle_id = p_battle_id and status = 'open'
  loop
    if v_predictions.side = p_winning_side then
      -- Clamp locked_pct defensively to the 10..90 band (predict-place enforces
      -- this, but guard old / bot rows so the multiplier can't blow up or /0).
      v_locked := greatest(10, least(90, coalesce(nullif(v_predictions.locked_pct, 0), 50)));
      v_payout := floor(v_predictions.stake * 100.0 / v_locked * v_keep)::bigint;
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

  -- House take = whole pool minus what winners were paid. Negative = the book
  -- paid out more than it took in on this battle (the bookmaker's downside).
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
