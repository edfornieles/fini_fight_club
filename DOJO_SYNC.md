# Dojo & Trade Sync Note

## Supabase Migration Status
- **Project:** `vaxcapbdhnbuxwgvhkki`
- **Migration name:** `dojo_ghosts_and_trade_mat`
- **Status:** **Timed out** (`MCP tool call to server "supabase_mcp" timed out after 3m0s: context deadline exceeded`) while awaiting user review/approval.
- **Confirmed applied:** No. Please verify in Supabase Dashboard (`supabase_migrations`) before assuming these tables exist.

## Codex handoff

Antigravity confirmed it stopped editing this workstream. The original draft SQL is superseded. Use only [0029_dojo_cups_and_mat.sql](supabase/migrations/0029_dojo_cups_and_mat.sql). The local CLI link is for a different project. Do not push that linked migration history to the app.

The application project returned PGRST205 for the proposed tables during preflight. No hosted migration was applied by Codex. The additive migration needs a clean namespace for dojo_ghosts, dojo_club, dojo_credits, dojo_offers and dojo_activity. Verify the project and existing objects before applying it.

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
- The database locks both rosters, checks the exact requested pair, updates ownership, removes conflicting offers and records private receipts in one transaction. Realtime receipts trigger a refresh on the room and trade screens. Offers refresh every eight seconds.
- This is an unranked prototype. Initial collections, earned Stars and ghost outcomes come from the client. Before opening ranked play, verify Cup actions and rewards on the server and rate limit publication. Never put privileged credentials in Vite.
