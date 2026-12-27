# Dojo & Trade Sync Note

## Supabase Migration Status
- **Project:** `vaxcapbdhnbuxwgvhkki`
- **Migration name:** `dojo_ghosts_and_trade_mat`
- **0029 (`dojo_cups_and_mat`):** applied. Checked read-only on 2026-12-22: it is in the hosted migration history as `20261222113707`, and the live `dojo_mat` and `dojo_publish` bodies match the file exactly.
- **0030 (`friends_only_trades`):** applied. Checked read-only on 2026-12-22: it is in the hosted migration history as `20261222133017`, and the live `dojo_mat` body matches the file exactly. Players can no longer fetch strangers' offers. Do not apply it again.
- **0038 (`club_room_for_60`):** **not applied** (checked read-only on 2026-12-27). Until it is, an account with more than 9 cards can't connect to swapping for the first time, and a signed-in player can't open a pack that takes them past 9.
- The earlier `dojo_ghosts_and_trade_mat` attempt timed out and was superseded by 0029.

## Codex handoff

Antigravity confirmed it stopped editing this workstream. The original draft SQL is superseded. Use only [0029_dojo_cups_and_mat.sql](supabase/migrations/0029_dojo_cups_and_mat.sql). The local CLI link is for a different project. Do not push that linked migration history to the app.

At the time of that handoff the application project returned PGRST205 for the proposed tables and Codex had applied nothing; 0029 has been applied since (see above). The additive migration needs a clean namespace for dojo_ghosts, dojo_club, dojo_credits, dojo_offers and dojo_activity. Verify the project and existing objects before applying it.

### Local verification

Run these commands from the repository root. The database check runs in a disposable PostgreSQL instance with three synthetic users.

```sh
npx tsc --noEmit
npx vitest run
scratch=$(mktemp -d)
npm install --prefix "$scratch" @electric-sql/pglite@0.6.4
cp scripts/checkDojoDatabase.mjs "$scratch/"
node "$scratch/checkDojoDatabase.mjs"
```

### Rules and limits

- Each completed Cup queues one anonymous build per fight. Retries reuse the same IDs. The matching pool uses tier, wins before the fight and attempt number. The UI falls back to generated rivals on timeout.
- Signed-in accounts import the existing lineup, bench and Stars once. The first device to connect establishes the shared collection. Local career badges stay with the player on this device. Earlier Cup wins count toward Meadow. The old save did not record which trio won each Cup.
- Trading is friends-only by private link. `view` returns the player's own offers, plus one offer when its random id is passed as `listing`. The link is `/trade#offer=<id>`. Anyone holding it can see and accept that offer once, so a forwarded or publicly posted link works for whoever opens it first. No names, search or messages are involved.
- The database locks both rosters, checks the exact requested pair, updates ownership, removes conflicting offers and records private receipts in one transaction. Realtime receipts trigger a refresh on the room and trade screens. Offers refresh every eight seconds.
- This is an unranked prototype. Initial collections, earned Stars and ghost outcomes come from the client. Before opening ranked play, verify Cup actions and rewards on the server and rate limit publication. Never put privileged credentials in Vite.
