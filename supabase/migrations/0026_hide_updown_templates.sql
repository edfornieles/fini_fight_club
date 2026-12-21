-- 0026_hide_updown_templates.sql
-- Product decision (2026-07-03): the Crypto Arena shows ONLY coin-vs-coin
-- (outperform) battles for now. Deactivate the coin-vs-itself "Up or Down"
-- templates so the battle-factory stops spawning new instances of them.
--
-- Reversible: `update battle_templates set active = true where battle_type = 'updown';`
-- The client also filters battle_type='updown' out of the grid (HIDDEN_TYPES in
-- CryptoArenaPage), so already-open updown instances vanish from the arena too.

update public.battle_templates
set active = false
where battle_type = 'updown';
