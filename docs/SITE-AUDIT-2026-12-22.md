# fini.boo audit — 22 Dec 2026

What was checked: the live site from outside (pages, headers, the shipped code bundle), plus Supabase's own security and performance checks.
Not checked: page-by-page clicking in a browser. A pop-up in the browser pane blocked navigation, so console errors and accessibility still need a pass.

## Fix first

1. **Anyone can add Dojo ghost teams without signing in.**
   - `dojo_publish` can be called by visitors who aren't signed in (`anon`).
   - Its "wrong player" check compares `owner_id` with `auth.uid()` using `is distinct from`. With no sign-in, both are null, so the check passes.
   - `dojo_ghosts.owner_id` allows null, so the insert succeeds. That is up to 50 ownerless teams per call; 3 are already in the table.
   - Fix: revoke `EXECUTE` from `anon`, require `auth.uid() is not null`, make `owner_id` not null, and remove the 3 ownerless rows (ask first).
2. **The live site still ships crypto code**, against the crypto-free direction. The bundle includes:
   - Ethereum RPC endpoints, Binance, Coinbase and CoinGecko price feeds, IPFS/Arweave gateways, and wallet code.
   - The routes `/crypto`, `/crypto/:asset`, `/p/:wallet`, `/strategies`, `/claim`, `/trade`.
3. **Unfinished internal pages are public:** `/admin/bots`, `/anim-lab`, `/fini-3d-test`. Hide them behind dev builds or remove them.

## Should fix

4. **The main script is 2.1 MB (640 KB compressed)** before any game loads, which is slow on phones.
   - Split the 3D games, crypto and admin pages into chunks that load only when needed.
   - Self-host the 4 Google Fonts families, or cut them to 2.
5. **Every unknown address returns the homepage with status 200,** including `/api/daily`, `/robots.txt` and `/sitemap.xml`.
   - There's no real 404 page.
   - The new `api/` functions aren't deployed yet; they are still uncommitted locally.
6. **No `robots.txt` or `sitemap.xml`,** and the homepage has no description or Open Graph tags, so shared links show no preview.
7. **Security headers:** HTTPS is enforced (HSTS), but these are missing:
   - Content-Security-Policy;
   - `X-Content-Type-Options`;
   - `Referrer-Policy`;
   - frame protection (`frame-ancestors`).

   `Access-Control-Allow-Origin: *` is set on the HTML; it's harmless there, but tidy it.
8. **Supabase extras:**
   - Leaked-password protection is off. It's one switch in Auth settings.
   - Two policies re-check `auth.uid()` on every row (`dojo_ghosts.dojo_play`, `dojo_activity.dojo_own_receipts`). Wrap them in `(select auth.uid())`.
   - `dojo_ghosts.owner_id` has no index.
   - Two indexes are unused: `rally_times_best` and `dojo_league_player`.
   - `rally_submit` accepts only `wood` and `cove`, so Starlight Loop times can't be saved yet.

## Good

- No secret keys in the shipped code. Only the public Supabase address is there.
- No analytics or ad trackers found.
- An under-13 / "ask a grown-up" notice exists.
- The tables without policies (`dojo_club`, `dojo_credits`, `dojo_league`, `dojo_offers`, `rally_times`) are locked to everyone and reached only through checked functions. This is intended.

## Kids and app-store readiness

- Remove the crypto pages and price feeds before any family or kids listing.
- The Discord link and any public leaderboards with free-text names need a parent gate and moderation.

## Fixes made (22 Dec 2026)

- **Database (live now):** migration `0035_audit_fixes.sql`.
  - `dojo_publish` requires sign-in, and visitors who aren't signed in can't call it.
  - `rls_auto_enable` can't be called by anyone.
  - Starlight Loop (`star`) times are allowed.
  - Two policies are faster, and `dojo_ghosts.owner_id` has an index.
  - The 3 ownerless ghost rows were left alone; they may be intended house teams.
- **Code (not deployed yet):**
  - Pages are loaded only when visited. The main script went from 2.1 MB to 460 KB (140 KB compressed).
  - Price feeds and battle timers load only in the crypto build (`CryptoRuntime`).
  - `/admin/bots`, `/anim-lab` and `/fini-3d-test` exist only in local development.
  - There's a "page not found" screen. Vercel still answers with status 200, because the site is a single-page app.
  - Added `robots.txt`, `sitemap.xml`, nosniff, a referrer policy, a permissions policy, and frame protection everywhere except `/widget/`. Hashed files are cached long-term.
- **Left for you:**
  - Turn on leaked-password protection: Supabase dashboard, Auth, Passwords.
  - A full content-security policy needs a browser test first.
  - Removing the crypto code entirely is a product decision.
