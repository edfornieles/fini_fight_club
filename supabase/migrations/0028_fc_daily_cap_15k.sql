-- 0028_fc_daily_cap_15k.sql
-- Raise the Fight Club per-wallet daily winnings cap from 5,000 → 15,000 CUTE$.
-- Bounds treasury outflow per wallet per day; record-battle enforces it.
update public.economy_config set fc_daily_cap = 15000 where id = 1;
