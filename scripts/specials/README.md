# The film on a special's banner

The front page shows a banner for the special who is in packs this month (`src/components/home/HomeSpecial.tsx`). It comes and goes by the dates in the
database (`src/state/visitors.ts`), so nobody has to publish anything when the month changes. A special only gets a banner when it has a film.

To give a new special its banner:

1. Set the scene in `speech.tsx`, or a new one beside it. It has to repeat exactly after `LOOP` seconds.
2. Start vite on port 5199, then film: `node film.mjs wide <folder>/wide` and `node film.mjs tall <folder>/tall` (the phone). It needs a computer that reaches
   the model store; GitHub Actions does.
3. `cut.sh <folder> public/specials/<number>` makes `wide.mp4`, `tall.mp4` and their stills.
4. Add a line for the number to `FILMS` in `HomeSpecial.tsx`: what the film shows, for people who can't see it.
