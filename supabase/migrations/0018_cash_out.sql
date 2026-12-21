-- ── Early cash-out / sell position (Polymarket-style exit) ──────────────────
-- Players can now SELL an open prediction before the battle resolves, at its
-- current mark-to-market value, instead of being locked in until settlement.
-- The sell is handled by the `sell-position` edge function (mark-to-market +
-- credit + status flip); this migration just adds the two enum values it needs.
-- Both are idempotent (add value if not exists) and were applied live via the
-- Management API on 2026-06-14.

set search_path = public;

-- A prediction that was cashed out early (excluded from settlement; already paid).
alter type public.prediction_status add value if not exists 'sold';

-- Ledger reason for the cash-out credit (keeps it distinct from win payouts).
alter type public.ledger_reason add value if not exists 'prediction_sold';
