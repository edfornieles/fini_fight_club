# Making a new Finiboo

A new Finiboo is a real one with its clothes off, plus pieces taken from others, plus a few new parts in "clay".
The skeleton, face and built-in move are copied unchanged from the base, so every move and face works.

| File | What it does |
| --- | --- |
| `pieces.py` | Takes Finiboos apart and draws every piece with its number. Start here: is the part already there? |
| `base.py` | The body, and the clay shapes: `ball`, `rope` (locks of hair, chains), `melt`, `cut`, `grow` |
| `recipes/*.py` | One file for each special: which base, which pieces to reuse, new colours, new parts |
| `build.py` | Recipe in, one `.glb` out, in about 20 seconds. `GRID=0.013` is quicker and rougher |
| `look.html` | Draws them with the website's own code: several side by side, or one doing many moves |

```
pip install numpy scipy scikit-image pillow fast-simplification
python pieces.py <characters> <out> 1083
python build.py recipes/marx.py dog <characters> marx-dog.glb
```

The characters come from github.com/edfornieles/finiboo-pack (`characters/`).
To look: serve a folder holding `characters/*.glb` and `animations/all_animations-opt.glb` (any one move will do), start vite with
`VITE_FINI_ASSETS_ORIGIN` pointing at it, and open `/scripts/new-fini/look.html?who=marx-dog&turn=0,60,180`.

## What went wrong, so it doesn't again

- **Hair swallowed the ears.** Grow hair from the plain round head (`SKULL`), not from the dog's own outline.
- **A raised paw vanished in the hair.** Keep hair at the sides within about 5 cm of the head. Check `fin_happy_jumpwave`.
- **The beard hid the smile and cheeks.** Moods redraw the mouth, so nothing may sit above y 0.86 in the middle or y 0.80 under the cheeks.
- **White hair looked flat.** The site's light is bright: start whites at a light grey and make the creases much darker.
- **Dark specks on reused pieces.** Their picture has black gaps. Plain cloth is painted new (`plain`); patterned pieces get their gaps filled.
- **Most moves showed as standing still.** FiniModel only loads moves in its own list. Hand it the others as the main animation file.

## From a model to a card, a voice and a month

1. **Who they are:** a row in `src/game/run/newSpecials.ts` (number above 9,999, family, rarity, name). Not in `roster`, so nothing on the site deals or shows it yet.
2. **Card:** the line in `src/world/cards.ts` (under 84 characters), and `CHANGED_ROUND` there if the numbers are wrong for who it is (Marx came out with the lowest wits of all). Picture: copy the model to the local model folder as `<number>.glb`, take it with `scripts/cards/bake.html?id=<number>&clip=fin_neutral_wave`, save as `public/cards/<number>.webp`. Look at the finished card at `scripts/new-fini/card.html?id=<number>`.
3. **Voice:** a mind, a hope and, only if everything it says should come from one idea, a view in `src/world/minds.ts`; three thinkers in `src/world/thinkers.ts`.
4. **Month:** `one-month.sql` (prepared, not applied), tried by `node scripts/new-fini/checkOneMonth.mjs`. It needs `@electric-sql/pglite`, which isn't in package.json.
5. **Still by hand, and only after a yes:** the model into the model store, the link-preview picture, the name in `api/_lib/genOne.js`, the page that shows who is visiting, the dates and price, the release.
