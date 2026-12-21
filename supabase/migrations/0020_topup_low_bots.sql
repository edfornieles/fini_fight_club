-- ── Auto-fund house bots that run low ───────────────────────────────────────
-- The continuous bet-drip (BattleDripper DO) means bots pay the house vig and
-- slowly drain; this tops any active bot below p_floor back up to p_target so the
-- flow never stops. A 10-minute idempotency bucket means the DO can call it every
-- tick safely — a given bot is only actually credited once per 10 min.
-- Also funds freshly-seeded bots that have no balance row yet.

set search_path = public;

create or replace function public.topup_low_bots(p_floor bigint, p_target bigint)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n int := 0;
  v_bucket text := floor(extract(epoch from now()) / 600)::text;  -- 10-min bucket
begin
  for r in
    select hb.wallet_address as w, coalesce(b.balance, 0) as bal
    from public.house_bots hb
    left join public.fini_balances b on b.wallet_address = hb.wallet_address
    where hb.active and coalesce(b.balance, 0) < p_floor
  loop
    perform public.credit_balance(
      r.w, (p_target - r.bal), 'admin_grant',
      'botfund:' || r.w || ':' || v_bucket, null, null, null,
      jsonb_build_object('kind', 'bot_autofund'));
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.topup_low_bots(bigint, bigint) from public, authenticated, anon;
grant execute on function public.topup_low_bots(bigint, bigint) to service_role;
