#!/usr/bin/env bash
# Phase 0 deploy — bring the backend fully live.
#
# Reflects the ACTUAL live state probed on 2026-06-13 (project cxgkbgtmczrgpgafwdox):
#   applied:    migrations 0001-0009; functions siwe-verify, predict-place,
#               resolve-battle, battle-factory, record-battle, credit-balance,
#               debit-balance; cron worker (20 bots). Humans CAN authenticate.
#   MISSING:    migrations 0010-0015 (admin/economy_config, rescue_reason, +30 bots,
#               fixed_odds, beta_gate, sweep_lockdown); functions claim-grant, admin-ops.
#   REDEPLOY:   siwe-verify, predict-place, record-battle pick up 0013/0014 code
#               (beta-gate enforcement, fixed-odds return, fight-club fields).
#
# Prereqs (do these first — they need YOU, interactively):
#   1) supabase login            # opens a browser; this script can't do it for you
#   2) export ADMIN_WALLETS=0xyourwallet              # lowercase, comma-separated
#   3) export SIWE_DOMAIN=fini-fight-club.pages.dev   # must match the live frontend domain
# Then: bash scripts/deploy_phase0.sh
set -euo pipefail

: "${ADMIN_WALLETS:?set ADMIN_WALLETS=0xyourwallet (lowercased, comma-sep) before running}"
: "${SIWE_DOMAIN:?set SIWE_DOMAIN=fini-fight-club.pages.dev before running}"

cd "$(dirname "$0")/.."
SB="npx supabase"   # CLI isn't on PATH; npx resolves it

echo "==> 1/5  Link (idempotent) + apply migrations 0010-0015"
$SB link --project-ref cxgkbgtmczrgpgafwdox || true
$SB db push                     # applies admin, rescue_reason, +30 bots, fixed_odds, beta_gate, sweep_lockdown

echo "==> 2/5  Function secrets"
$SB secrets set ADMIN_WALLETS="$ADMIN_WALLETS" SIWE_DOMAIN="$SIWE_DOMAIN"

echo "==> 3/5  Deploy the MISSING functions (+ redeploy the two changed by this batch)"
$SB functions deploy siwe-verify claim-grant admin-ops predict-place record-battle

echo "==> 4/5  Redeploy the cron worker (two-sided market-maker + the +30 bots from 0012)"
( cd workers/battle-cron && npx wrangler deploy )

echo "==> 5/5  Smoke check — these should now be reachable (HTTP 401 = deployed+gated, NOT 404)"
URL=$(grep VITE_SUPABASE_URL .env.production | cut -d= -f2- | tr -d '"')
KEY=$(grep VITE_SUPABASE_ANON_KEY .env.production | cut -d= -f2- | tr -d '"')
for fn in claim-grant admin-ops; do
  code=$(curl -s -o /dev/null -w "%{http_code}" -X POST -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
    -H "content-type: application/json" -d '{}' "$URL/functions/v1/$fn")
  echo "   $fn -> HTTP $code  $([ "$code" = "404" ] && echo 'STILL DOWN ✗' || echo 'live ✓')"
done

echo ""
echo "DONE. Next: set VITE_ADMIN_WALLETS=$ADMIN_WALLETS in .env.production, push the branch"
echo "(Cloudflare Pages rebuilds the frontend), then smoke-test a real wallet:"
echo "  connect -> SIWE sign -> /claim -> place a prediction -> watch it settle -> /admin/bots."
