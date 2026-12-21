-- 0027_claimed_tokens_public_read.sql
-- The Claim page lets anyone look up whether a Fini's one-time CUTE$ grant has
-- been redeemed (attached to the token, survives sale). That requires a public
-- read of (campaign_id, token_id) from claimed_token_ids. This is non-sensitive
-- — it reveals only that a token has claimed, never who owns it or any balance.
-- Writes remain service-role-only (claim-fini edge function).

alter table if exists public.claimed_token_ids enable row level security;

drop policy if exists claimed_tokens_public_read on public.claimed_token_ids;
create policy claimed_tokens_public_read
  on public.claimed_token_ids
  for select
  using ( true );
