-- ── Disk IO rescue: index the hot-path scans ────────────────────────────────
-- The bet-drip Durable Object wakes every ~5s and runs
--   SELECT battle_id, side, stake FROM predictions WHERE status = 'open'
-- plus  SELECT ... FROM house_bots WHERE active = true.
-- Neither `predictions.status` nor `house_bots.active` was indexed, so each tick
-- did a SEQUENTIAL SCAN of the whole table. Settlement never deletes prediction
-- rows (it flips them to 'resolved'), so `predictions` grows ~240k rows/day and
-- the 5s seq-scan reads ever more disk over time — the exact "Disk IO budget
-- depleting and rising" symptom.
--
-- PARTIAL indexes keep the indexed set tiny: only currently-open rows are
-- indexed (everything resolved/voided is excluded), so the drip read becomes a
-- small index scan regardless of how large the table grows.
--
-- NOTE: a plain CREATE INDEX briefly locks writes while it builds. On a live,
-- constantly-written table prefer running these as CREATE INDEX CONCURRENTLY
-- from the SQL editor (CONCURRENTLY cannot run inside the migration's
-- transaction). Build time on a few hundred-k rows is seconds either way.

create index if not exists predictions_open_idx
  on public.predictions (battle_id)
  where status = 'open';

create index if not exists house_bots_active_idx
  on public.house_bots (wallet_address)
  where active;
