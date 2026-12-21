-- ── Withdrawable vs internal balance (ERC20-readiness, step 1) ──────────────
-- For a future on-chain CUTE$ token, only REAL player winnings should ever be
-- cashable out — not the free play chips (daily grants, seeds, rescue, holder
-- claims) and definitely not the house bot float. This adds parallel accounting:
--
--   fini_balances.withdrawable_balance  ≤ balance, starts at 0 for everyone.
--
-- It accrues ONLY from net battle winnings of real (non-bot) players, and is
-- clamped down whenever balance drops (you can't cash out chips you've since
-- bet). Bots never accrue it. This does NOT change gameplay — nothing can be
-- withdrawn yet (the cashier bridge is a later track); it just makes the real
-- token liability visible + bounded before we ever mint a backed token.

set search_path = public;

alter table public.fini_balances
  add column if not exists withdrawable_balance bigint not null default 0;

-- Add `amount` of net winnings to a wallet's withdrawable balance. No-op for
-- house bots (their CUTE$ is internal float) and clamped to the total balance.
create or replace function public.credit_withdrawable(p_wallet wallet_address, p_amount bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_amount is null or p_amount <= 0 then return; end if;
  if exists (select 1 from public.house_bots where wallet_address = p_wallet) then return; end if;
  update public.fini_balances
     set withdrawable_balance = least(balance, withdrawable_balance + p_amount)
   where wallet_address = p_wallet;
end $$;
revoke all on function public.credit_withdrawable(wallet_address, bigint) from public, authenticated, anon;
grant execute on function public.credit_withdrawable(wallet_address, bigint) to service_role;

-- debit_balance: keep withdrawable_balance ≤ balance after any spend (staking or
-- losing chips can't leave you with more "withdrawable" than you hold).
create or replace function public.debit_balance(p_wallet wallet_address, p_amount bigint, p_reason ledger_reason, p_idempotency_key text, p_battle_id text DEFAULT NULL::text, p_trade_id text DEFAULT NULL::text, p_claim_id text DEFAULT NULL::text, p_metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS TABLE(new_balance bigint, ledger_id bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_existing_id bigint;
  v_balance     bigint;
  v_new_balance bigint;
  v_ledger_id   bigint;
begin
  if p_amount <= 0 then
    raise exception 'debit amount must be positive (got %)', p_amount;
  end if;

  if p_idempotency_key is not null then
    select id into v_existing_id from public.fini_coin_ledger where idempotency_key = p_idempotency_key;
    if found then
      select balance into v_new_balance from public.fini_balances where wallet_address = p_wallet;
      return query select coalesce(v_new_balance, 0::bigint), v_existing_id;
      return;
    end if;
  end if;

  select balance into v_balance from public.fini_balances where wallet_address = p_wallet for update;
  if v_balance is null then
    raise exception 'insufficient_funds (wallet has no balance)';
  end if;
  if v_balance < p_amount then
    raise exception 'insufficient_funds (have %, need %)', v_balance, p_amount;
  end if;

  update public.fini_balances
     set balance               = balance - p_amount,
         withdrawable_balance  = least(withdrawable_balance, balance - p_amount),
         lifetime_spent        = lifetime_spent + p_amount,
         updated_at            = now()
   where wallet_address = p_wallet
  returning balance into v_new_balance;

  insert into public.fini_coin_ledger
    (wallet_address, amount, reason, related_battle_id, related_trade_id, related_claim_id, idempotency_key, metadata)
  values
    (p_wallet, -p_amount, p_reason, p_battle_id, p_trade_id, p_claim_id, p_idempotency_key, p_metadata)
  returning id into v_ledger_id;

  return query select v_new_balance, v_ledger_id;
end;
$function$;

-- resolve_battle: same as 0021 (profit-only vig) + credit each non-bot winner's
-- NET profit (payout − stake) to their withdrawable balance.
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

  select coalesce(arena_fee_pct, 0) into v_fee_pct from public.economy_config where id = 1;
  if v_fee_pct is null or v_fee_pct < 0 then v_fee_pct := 0; end if;
  if v_fee_pct > 90 then v_fee_pct := 90; end if;
  v_keep := 1 - v_fee_pct / 100.0;

  for v_predictions in
    select id, wallet_address, stake, side, locked_pct from public.predictions
     where battle_id = p_battle_id and status = 'open'
  loop
    if v_predictions.side = p_winning_side then
      v_locked := greatest(10, least(90, coalesce(nullif(v_predictions.locked_pct, 0), 50)));
      v_payout := floor(v_predictions.stake * (1 + (100.0 / v_locked - 1) * v_keep))::bigint;
      v_paid_out := v_paid_out + v_payout;
      v_idem := 'predict:payout:' || v_predictions.id::text;
      perform public.credit_balance(
        v_predictions.wallet_address, v_payout, 'prediction_payout',
        v_idem, p_battle_id, null, null, '{}'::jsonb
      );
      -- Only the NET winnings (payout − stake) of real players become cashable.
      perform public.credit_withdrawable(v_predictions.wallet_address, v_payout - v_predictions.stake);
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
