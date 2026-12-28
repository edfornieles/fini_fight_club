# Stickers

- `moments.json`: the thirty in the WhatsApp pack. It is full.
- `events.json`: dates, everyday moments, films and news.
- `bold.json`: the outspoken ones (space communism, hyperstition, Mark Fisher, tax, rent, rights).
- `memes.json`: captions put round a sticker filmed without its words.
- `film.txt`: what to film next. `filmed/`: what came back.

## Making a new one

1. Add a line to `events.json` or `bold.json`: who (`fini`), `words` (use `\n` for two lines when it is over about 18 letters), the same in `also.es` and `also.pt`, `alt`, the move (`clip`, `from`, `secs`), `faces`, and any `props` (`widget/web/src/props.ts`) and `fx` (`widget/web/src/stickerFx.ts`). Copy the nearest existing line.
2. `npx tsc -p widget/web --noEmit`
3. Put only the new names in `film.txt`, commit and push to a `claude/` branch. GitHub films them with the real Finiboos in about five minutes and commits them to `filmed/` on the same branch. `name` means every language, `name.en` one language, `name.bare` no words.
4. Pull, and look at every one at several moments: words readable and spelt right, nothing cut off, the face not covered, the prop in its paws.
5. `python3 widget/scripts/sticker_gifs.py widget/stickers/filmed <folder> name,name.es` makes the GIFs for GIPHY and checks them against its rules. `python3 widget/scripts/memes.py <folder>` makes the memes.
