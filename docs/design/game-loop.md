# Fini Fight Club (cute mode) — Game Loop Design

Status: **draft for review** · Branch: `cute-mode` · Inspired by Super Auto Pets (runs) and Pokémon (ownership).

## 1. The one-line pitch
Three Finis that are **yours forever** — you name them, feed them, connect them to the things you love — lead short, clever **auto-battler runs** where you draft wild Finis around them. Win runs, catch new friends, and watch your Finis grow.

## 2. Why the current rules don't work
- Battles are still shaped by **market signals** (`battleEngine.ts` → `MarketSignalMap`, `strongestFamily`). In cute mode that signal is gone.
- A match is: pick 3 → pay entry → watch. **No decisions between fights, no run, no arc.**
- Progress (XP/levels) exists but nothing you *do* changes much. Players need to feel *in control* and *getting somewhere*.

## 3. Two layers

| | Collection (permanent) | Run (15–20 min) |
|---|---|---|
| Finis | Yours forever — named, cared for, linked to data, tradeable | Your 3 owned Finis + **wild** run-only Finis from the shop |
| Progress | XP, friendship, unlocks, more Finis | Gold, merges, tiers, trophies |
| Feeling | Attachment ("my Fini") | Cleverness ("my build") |

### Fairness rule
Permanent progress unlocks **options, not power**: an alternate ability, cosmetics, titles, a bigger shop choice. A new player's run is never decided by a veteran's grind.

## 4. Onboarding
1. **Log in** — email magic link (Supabase auth, no password).
2. **The reveal** — three eggs wobble and hatch: 3 random Finis, one per role (tank / striker / healer) so every starter team is playable. Yours to keep.
3. **Name them** → (optional) connect one to something you love → **Start your first run**.
4. First run is a guided tutorial (fixed shop, gentle opponents).

## 5. A run

### Structure
- **5 lives**, run ends at **10 trophies** (win) or 0 lives.
- Lose a battle → lose 1 life (2 lives from turn 5 onward). Draws cost nothing.
- Opponents: **ghost snapshots** of real players' teams **at the same turn** (async, fair, no waiting). Fallback to generated teams when the pool is thin. `ghostOpponents.ts` already exists to build on.

### Board
- **5 slots**, fought front-to-back. Your 3 owned Finis start on the board; 2 slots free.
- Drag to reorder anytime in the shop phase. **Position matters** (front tanks, back healers).

### Shop phase (each turn)
- **10 gold** per turn, unspent gold is lost (keeps turns snappy).
- Shop shows **3 wild Finis** (+1 at turn 5, +1 at turn 9) and **1–2 treats** (items).
- Buy Fini **3g** · Refresh **1g** · Sell **+1g per level** · Freeze a shop slot (free) to keep it next turn.
- **Tiers** unlock every 2 turns: T1 turn 1, T2 turn 3 … T6 turn 11.

### Merging (the core joy)
- Drop a wild Fini of the **same clan** onto one of yours → +1/+1 and XP toward its next level.
- Levels: L1 → **L2 at 2 merges** → **L3 at 5 merges** (SAP-style).
- Levelling up grants a **free bonus Fini from the next tier**.
- Owned Finis can merge with wild ones — this is how *your* Fini becomes the star of the run.

### Treats (items)
Tier-gated, e.g. 🍓 Strawberry +1/+1 · 🍪 Cookie +2 HP · 🍯 Honey "summon a Bee on faint" · 🛡 Acorn shield (blocks one hit) · 🍬 Gumdrop "+3 attack this battle".

### Battle
- Fully automatic, deterministic (seeded RNG — `rng.ts`), ~20–40s, skippable.
- Front Fini vs front Fini trade blows simultaneously; fainted Finis are replaced from behind.
- Abilities fire on triggers.

## 6. Abilities (v1: family × role = 30)
Each Fini's ability comes from its **family** (flavor) and **clan role** (tank/striker/healer, already defined in `familyRoles.ts`). Triggers: *Start of battle · Before attack · Hurt · Faint · Buy · Sell · End of turn · Friend ahead fainted*.

Examples:
| Family | Tank | Striker | Healer |
|---|---|---|---|
| 🏰 Keeplings | Start: shield the Fini behind | Faint: give +2 atk to front friend | End turn: +1 HP to all |
| 🚀 Starpuffs | Hurt: deal 1 dmg to a random enemy | Start: 2 dmg to the enemy at the back | Faint: summon a 1/1 Star |
| 🐶 Woofers | Friend faints: +2/+2 | Buy: +1 atk to a random friend | Sell: +1 HP to all |
| 🐲 Drakelings | Start: give a friend a shield | Before attack: +1 atk for each dragon | Faint: heal the friend behind fully |
| 🦄 Sparklehorns | End turn: grow +1 HP | Hurt: +2 atk | End turn: +1/+1 to the Fini in front |

(Full table to be authored; numbers tuned by simulation — `battleDeterminism.test.ts` gives us a harness.)

## 7. Permanent progression
- **Run XP → owned Fini XP.** Every Fini that started the run earns XP; MVP gets a bonus.
- **Owned level milestones** unlock: L3 alt ability · L5 a cosmetic (hat/aura colour) · L10 an **evolution look** (bigger, glow) · L15 title.
- **Friendship** rises from caring (feed/pet/play), battling together, and checking on it. High friendship: cosmetic flourishes, a "loyal" emote at run start, and +1 shop refresh per run (option, not power).
- **Trophies** per run → account **rank** (seasonal ladder, cosmetic rewards).

## 8. Getting more Finis
1. **Catch** — at the end of a run, keep **one wild Fini** you drafted. Choice size scales with trophies (1 option at 3+, 2 at 6+, 3 at 10).
2. **Befriend an opponent's Fini** — a flawless win (no Finis lost) has a ~15% chance to offer a copy of one of the opponent's Finis. **They keep theirs** — no one loses anything.
3. **Daily wild Fini** on the landing page — battle it, win to befriend.
4. **Trading** (below).

Collection cap: 30 Finis (can release one back to the wild for a treat).

## 9. Trading (kid-safe)
- Trade only with **friends** added via **friend code**.
- Both players see both Finis (3D), both must confirm; 10-second "are you sure" hold.
- A traded Fini **keeps its name, level and diary**; friendship resets gently ("getting to know you").
- No currency trading; no public marketplace in v1.

## 10. Economy (in-game only)
- **CUTE$**: earned from runs/daily/care streaks; spent on cosmetics, treats for care, extra eggs. **No cash value, no real-money purchases** in the kid build.

## 11. What exists vs what's new
Reusable: `rng.ts`, `ghostOpponents.ts`, `familyRoles.ts`, `passiveAbilities.ts` (trigger framework), `items.ts`, `shop.ts`, `finiRecords.ts` (XP/levels), the 3D arena + VFX, the companion/data layer, care.
New: auth + collection store (Supabase), reveal flow, **run state machine** (shop ↔ battle), merge rules, ability table, ghost snapshot upload, catch/befriend, friends + trades.

## 12. Build order (proposal)
1. **Run prototype** (local, generated ghosts): shop, gold, merge, positions, 30 abilities, lives/trophies. Tune by playing.
2. **Login + reveal + collection** (Supabase): 3 random Finis owned.
3. **Permanent progression + catch** at run end.
4. **Ghost snapshots** online (real players).
5. **Friends + trading**.
6. Battle VFX polish throughout.

## Decisions (previously open questions)
- **Board size: 5.** Tight boards make every buy and every position matter; 6 dilutes tension and slows battles. Revisit only if late-game feels cramped.
- **Owned Finis: never sold, can be benched.** 1 bench slot. Your Fini is never thrown away for gold (protects attachment), but benching keeps the build decision real. A benched owned Fini still earns XP from the run, so benching never feels like punishment.
- **Data moods in runs: cosmetic only, never stats.** A linked Fini makes a mood **entrance** at battle start (rain cloud, hearts, sunbeams) and a mood-flavoured victory dance — so the thing you love shows up in your fights, without making real-world events decide who wins.

## Excitement & retention principles (apply everywhere)
1. **Every turn ends on a cliffhanger** — the shop preview shows one *locked* next-tier Fini ("unlocks next turn"), so you always want one more turn.
2. **Battles are short and readable** — 20–40s, big hit numbers, impact VFX, slow-mo on the final faint, a clear "who won the exchange" beat each clash.
3. **Comebacks are earned, not given** — a losing streak raises your gold by +1 per consecutive loss (max +3), so you can fight back by playing well; no rubber-banding inside battles.
4. **Near-misses are visible** — after a loss, show "you were 2 HP away" and which Fini almost turned it.
5. **The run always pays something** — even a 0-trophy run grants owned-Fini XP and a care treat; 3+ trophies means a catch.
6. **Daily reasons to return** — daily wild Fini, a daily "challenge board" (fixed shop seed everyone plays, leaderboard), care streaks, and your linked Fini's diary updating with real-world events.
7. **Your Fini is the hero** — owned Finis get a name banner and a signature entrance in battle; MVP of each battle is announced with a slow-mo replay of its best hit.
8. **Show progress constantly** — XP bars fill on screen after every battle, level-ups interrupt with a celebration, evolution looks are previewed ahead ("3 levels to evolve").
