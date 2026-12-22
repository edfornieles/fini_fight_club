# Cozy Dojo at /run

The live page is DojoPage. Its resolver and shop are in src/game/dojo. The older wild recruitment prototype below is separate.

## Cup rules

Three active Finis fight front to back. Five wins earn the Cup. Three losses end the tournament. A draw costs no heart. Round counts attempts, while the trophy counter tracks wins. Opponent strength advances with wins. The shop unlocks offers by round. Each new round grants six coins plus unspent coins and up to two comeback coins.

Each Fini checks its family condition once on entry. Its role determines the effect. Signatures, defensive moves and opening damage resolve in that order. Both leads earn their normal hits simultaneously, even though playback shows each shot in sequence. The same applies to counters earned by two survivors.

A held item is spent when it triggers. Unused gear stays equipped. Snack boosts and moves last the Cup. Changing gear or moves refunds one coin. Matching move scrolls increase a move up to three stars. Pinning preserves an offer through shop changes.

## Saves and social play

The journal in fini.dojo.v2.<account> is local to this browser. Legacy unscoped career data is read for guests. Switching trios parks an unfinished Cup. Reloading a battle replays the recorded frames. Continue awards the result. Every Cup battle earns one friendship point per teammate. The cosmetic orbit changes at 2, 5 and 12 battles. The room shows trophies and souvenirs.

Friends & weekly opens a challenge menu. A friend link contains a team snapshot in the URL fragment, with no nicknames or account details. Friends can paste the fragment or full link into their own copy of the game. The local friend list keeps snapshots until removed or replaced. These are unverified exhibitions with no Cup or career rewards. The weekly puzzle uses a common trio, shop seed and opponent with four coins. High scores stay on this device. Weeks begin Monday at 00:00 UTC.

## Simulation

Run `npx vite-node scripts/simulateDojo.ts`. Across the same 500 starting seeds each, skipping the shop won 0 Cups, buying in display order won 190, prioritising upgrades won 265 and also choosing a lead by matchup won 293. These are automated policies. Human results may differ.

---

# Earlier recruitment prototype

## Playtest decisions

- Scout the generated team before spending gold. Refreshing the shop leaves it unchanged. Tanks counter strikers, strikers counter healers, and healers counter tanks. Only normal attacks use the 30% role adjustment. Summons trade at face value.
- Pick one plan each turn. Rally gives everyone one extra attack point. Guard protects the first unprotected fighter. Flank reverses the opposing line before opening abilities resolve. The selected plan stays selected until changed.
- Treats cost 3 gold. Honey and Acorn renew each fight. Gumdrop lasts for one fight on the active board. A free level reward stays available across rolls and turns so a full board can still use it. At tier 6 rewards stay at tier 6.
- The 30 representatives use real model IDs. Each family has one clan per role. Inner Seers is the explicit Skylings healer. The ability list is in `src/game/run/roster.ts`.
- Each starter gains 20 XP per battle, even from the bench. An owned MVP gets 10 more. Every 100 XP earns a career level. Titles change at levels 3, 5 and 10. A new run keeps the original starters and XP while resetting stats, gear and merges. There is no account sync, catch or trade flow.

## Balance check

Run `npx vite-node scripts/simulateRun.ts`. The harness plays the same 500 starting seeds for each policy. The shopping policy fills empty slots, prioritizes merges and shields, and buys treats. The scouting policy uses the same shopping rules and estimates the first damage trade for each lead and plan. It cannot inspect future battle frames.

| Policy | Runs won | Mean trophies |
| --- | ---: | ---: |
| Skip shopping | 0 | 0.77 |
| Shop and always Rally | 133 | 6.70 |
| Shop and always Guard | 98 | 6.31 |
| Shop and always Flank | 49 | 4.90 |
| Shop and scout | 219 | 7.77 |

These are regression baselines for the prototype. Human playtests still need to establish how often players discover counters, whether they can follow late-game triggers, and how long a run takes.

## Arena

The run arena shows the front pair and one smaller waiting teammate per side. The remaining slots stay in the battle queue. The plain clearing uses wind-blown grass adapted from the shared companion project. Pause, Back and Step inspect snapshots of the same battle. The hit log records role adjustments, shields and HP changes before any summons replace a fighter. Shop portraits share one WebGL context. Models come through the same-origin asset proxy.
