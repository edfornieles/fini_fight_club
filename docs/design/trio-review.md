# Fini Fight Club · Three friends in a clearing

Design review and playtest proposal. The live prototype still uses five slots.

## The decision

Test three active Finis per side, one reserve in the shop, and one pair exchanging hits at a time. Let all three participate in the story of each win. A player should be able to point at the friend who made the winning hit possible.

In a desktop playthrough with five Finis, the arena showed two and a count of five. After Wags knocked out Scout, the heading read “Wags vs Wags” while the recap still described Scout. Three teammates were invisible and the new opponent appeared to have taken the old one's damage. Portrait mode shows only the leads. More screen space alone cannot solve either issue.

## What to build first

Produce one polished, repeatable fight on the existing deterministic resolver. Use Pip in front, Twix second and Pixel at the back. Pixel sends three HP to Pip. Pip gives Twix a shield. When Pip steps aside, Twix catches the next hit in that shield. This teaches two positional abilities without a tutorial. Choose a rival fixture that actually reaches the block. Then let the player swap Twix and Pixel and see the shield change hands.

1. **Arrival.** The shop folds away. The same three models take their places. The lead checks back, a teammate waves, and the opponents answer. Let the player skip the entrance. Start the clock once the actors are ready.
2. **Opening.** Pixel lights up, three green motes arc to Pip, and Pip's health rises. A gold shell moves from Pip to Twix. Use one short caption per effect. Group identical team buffs.
3. **Contact.** Try 180 ms of anticipation, 180 ms of travel, 60 ms of hit stop and 300 ms of recoil and recovery. Both normal attacks land together. Keep the camera steady through contact. Let the HP bars drain on the same beat as the sound. Hold the result long enough to see whose HP changed.
4. **Handoff.** Pip hops to the sideline, Twix passes Pip with a little nod, and the position marker moves with Twix. On the next hit the shell cracks with a bright chime. Keep “Pip protected Twix” visible through the block. Only then update the matchup. A summoned Bee or Star inherits its summoner's spot.
5. **Finish.** Bring all three back for a team pose, including rested friends. Credit the assist as well as the biggest hit. On a loss, show the deciding exchange and a concrete alternative where supported by the replay. Return to the same clearing for shopping.

## Stage and art direction

Aim for a sunlit woodland club built by tiny creatures. Preserve the open grass that makes the faces readable. Put the craftsmanship around its edges.

- Frame the upper corners with two cropped tree trunks and translucent leaves. Use a cool, misty treeline behind a warm patch of sun. Give the scene one memorable landmark, a hollow oak with a little club pennant. Keep its detail away from the HP bars.
- Replace the perfectly flat lime disc with a broken edge of clover, a soft worn path and a subtle grass colour gradient. Ground each Fini with a soft contact shadow that tightens on landing. Add a few wind-driven leaves and a shifting canopy shadow near the perimeter. Avoid continuous sparkle showers.
- Use the existing 3D rigs with a shallow side view. On a wide screen test friendly foot positions at 12%, 25%, 39% across and 64%, 49%, 66% down, mirrored on the right. Keep each face clear of the next silhouette. Give the leads the largest scale and full HP/attack labels. Waiting friends get a small HP indicator and any held item. Use a shared team emblem on the ground so identical characters remain distinguishable.
- For portrait, try two staggered teammates behind each lead. If labels collide, keep the duel large and show animated teammate portraits on the appropriate side. Always show order, readiness and whose effect fired. Test duplicate models, tall ears, large hats and names at 390×840, 844×390 and 1280×720.
- Let the arena breathe. Replace the persistent two-panel calculation display with a compact event caption. Pause or tap an exchange to see the exact multiplier, block and HP arithmetic. Keep playback controls available. Preserve sound preferences and offer reduced motion.

## Animation and audio

The current run disables the walk-in and gives both leads much the same spring motion. The generic centre burst doesn't tell you who helped. Audition the local happy walk, jump-wave, neutral wave and happy dance sequence clips against all three rigs before commissioning more animation.

Give each role a recognisable movement. Tanks plant their feet and brace. Strikers crouch, then spring in a low arc. Healers gather light between their hands and pass it to a specific friend when healing. Tie each effect to a real trigger. Vary the timing of blinks and idle poses. Waiting Finis track the action and react briefly to saves. Pair a soft footfall, padded impact, shield chime and rising heal tone with their respective events. Leave gaps in the birdsong.

In src/game/run/battle.ts, record ordered, typed events with side and stable actor identity for each source and target, including summons. Ordinary hits already carry numbers, while many support effects are text notes. Avoid parsing those strings. In RunPage and FightClubArena3D, play events against the pre-hit lineup until the handoff finishes. Keep snapshots for Back, Step, Skip and replay. Never resolve a second fight or award XP during playback.

## Why three can still have depth

Three permanent starters already fill the field. Allow a new recruit to go to the reserve or swap directly with an active Fini when the reserve is empty. A full reserve requires a visible choice to merge, sell a wild recruit or leave the offer frozen. Keep owned Finis safe. The reserve never joins mid-battle. This limits the player to rotating out one starter at a time, a deliberate constraint to test.

Make the shop a campsite. Drag the team itself into order. Show the rival trio across the clearing and sell treats and recruits from a small tray. Preview exactly who receives a shield or buff before accepting a swap. Show the likely first exchange with its assumptions, leaving the rest of the fight to discover.

Fix starter skills before judging the format. Owned Scout cannot be sold, so the displayed sell bonus is unreachable. Owned Wags begins in the lineup without a purchase trigger. Test a separate starter talent for each while retaining wild shop abilities. Audit per-friend bonuses, team buffs, splash, summons, bonus recruits and Flank in the smaller formation. Keep career XP cosmetic and distinguish it from merge strength.

## Simulation check

500 matching starting seeds per policy and configuration. Temporary copies of scripts/simulateRun.ts and src/game/run/index.ts limited the active slice, guard target, shopping and scouting loops and generated team to three. The growth column is the number of extra stat points allocated across the entire rival team per turn before rounding and random variation. Percentages are completed runs won.

| Active | Rival growth | Always Rally | Always Guard | Scout and adapt | Mean clashes with scouting |
| --- | ---: | ---: | ---: | ---: | ---: |
| 5 | 5.4 | 26.6% | 19.6% | 43.8% | 9.27 |
| 3 | 5.4 | 78.0% | 76.2% | 91.8% | 5.77 |
| 3 | 6.2 | 46.0% | 46.2% | 76.6% | 6.05 |
| 3 | 7.0 | 18.6% | 16.6% | 46.6% | 6.24 |

Start testing at 7.0. The scouting bot chooses both plan and lead. All shopping bots prioritise filling empty slots, then upgrades. With three starters, the trio bot only buys merges and treats. It never rotates recruits or uses the bench. These results measure that strategy and cannot predict human wins or isolate the effect of team size. Retest once recruit swaps and revised talents exist. Fewer clashes do not guarantee a shorter fight because playback timing varies.

## Playtest gate

Before adding more arenas, let five first-time players watch the fixture with sound off. Ask who goes next, who protected Twix and what would change if they moved Pixel. Aim for four out of five correct answers to each without opening the log. Then have them buy a wild recruit, use the reserve and explain why they changed their order. Record confusion, skips, time to first meaningful choice and time to finish a run. Check that the 15–20 minute target survives the change.
