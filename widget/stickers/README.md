# Stickers

- `moments.json`: the thirty in the WhatsApp pack. It is full.
- `events.json`: dates, everyday moments, films and news.
- `bold.json`: the outspoken ones (space communism, hyperstition, Mark Fisher, tax, rent, rights).
- `memes.json`: captions put round a sticker filmed without its words.
- `cast.json`: Finiboos filmed without words, to act in scene memes.
- `film.txt`: what to film next. `filmed/`: what came back.

## Making a new one

1. Add a line to `events.json` or `bold.json`: who (`fini`), `words` (use `\n` for two lines when it is over about 18 letters), the same in `also.es` and `also.pt`, `alt`, the move (`clip`, `from`, `secs`), `faces`, and any `props` (`widget/web/src/props.ts`) and `fx` (`widget/web/src/stickerFx.ts`). Copy the nearest existing line.
2. `npx tsc -p widget/web --noEmit`
3. Put only the new names in `film.txt`, commit and push to a `claude/` branch. GitHub films them with the real Finiboos in about five minutes and commits them to `filmed/` on the same branch. `name` means every language, `name.en` one language, `name.bare` no words.
4. Pull, and look at every one at several moments: words readable and spelt right, nothing cut off, the face not covered, the prop in its paws.
5. `python3 widget/scripts/sticker_gifs.py widget/stickers/filmed <folder> name,name.es` makes the GIFs for GIPHY and checks them against its rules. `python3 widget/scripts/memes.py <folder>` makes the memes.

## The headline machine

One run a day. `headlines.json` keeps every run, so nothing is used twice.

1. Read today's news, odd stories and memes in English, Spanish and Portuguese. Free search only.
2. Pass on anything with victims, private people, grief, or a joke that needs someone to be ill, poor or foreign. Pass on anything two reliable sources don't both report. No words put in a real person's mouth.
3. Write at least five lines for each headline that is left. Keep a line only if it is funny with the headline taken away, because people send it for years. Two short lines at most.
4. Keep the best three to five. Write the Spanish and Portuguese as their own jokes, not translations. In Brazil "comer os ricos" is sexual.
5. Add them to `bold.json` and `tags.json`, log the run in `headlines.json` (kept, dropped lines, what was passed on and why), film, look at every one.
6. Show ed each sticker with its headline and sources. Only what ed says yes to is uploaded.

## Scene memes

A joke in three or four shots: real filmed Finiboos in front of a place that an AI painted. Free.

1. Places: describe each one in `scenes/scenes.json` (an EMPTY place, "nobody is there", with free floor in front), name it in `scenes/paint.txt`, push. GitHub paints it with FLUX.2 klein 4B in five to nine minutes and commits `scenes/<id>.jpg`.
2. The AI never paints a Finiboo. Tried with a real picture to follow (`try-gilbert`): it changed the hat and the colours.
3. Actors: `cast.json`, names that start with `c-`. They are filmed with no words and no white edge.
4. The joke: `scene-memes.json`. Each shot has a place, who stands where, a camera start and end, the light, and words in three languages (`says` for a bubble, `top` or `bottom` for a caption). Setup, turn, punchline, and hold on a face.
5. `python3 widget/scripts/scene_memes.py <folder> [id] [en]` makes the GIF and a strip of stills. Look at every shot: hats clear of the words, feet on the floor.

A Finiboo that isn't in the model store yet can be filmed in a container: copy `web/public`, draco, `public/face`, `public/anim` and its model (`characters/<id>.glb`) into `widget/.public`, run Vite with `web/vite.config.ts`, then `stickers.mjs <names>` with `CHROMIUM=/opt/pw-browsers/chromium`. About 13 seconds a sticker.
