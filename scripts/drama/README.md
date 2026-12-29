# Crumbs

Films a one-minute episode with the real Finiboos. Nothing here ships with the website.

1. `episode.ts` holds the cast, the lines and every shot. Change the story there.
2. `npx vite --port 5199`, then `CHROME=<path to Chrome> node scripts/drama/film.mjs <folder> all` draws every picture at 1080 by 1920.
   A machine that can't reach the character files can check a scene with `STAND_IN=1` (Marxboo in every part). Never show those pictures to anyone.
   For a quick look, use `SIZE=0.4` and draw every 12th picture: `film.mjs <folder> 5,15 12`.
3. Turn each shot into `NN.mp4`, 25 pictures a second: `ffmpeg -framerate 25 -i 00-%04d.jpg -c:v libx264 -crf 17 -pix_fmt yuv420p 00.mp4`.
4. `node scripts/drama/sound.mjs sound.wav` makes the sound and `sound.json`, which says when each word is spoken. No recordings and no paid voices.
5. `python3 scripts/drama/cut.py <folder of mp4s> sound.wav sound.json <fredoka.ttf> <out.mp4>` adds the words, the title, the sound and the last card. Needs numpy and Pillow.

## Rough scenes

`season/` holds plain 3D scenes for trying out a story before anything is painted: `shots.ts` is who stands where and what the camera does, `film.tsx` draws it. Same steps, with `FOLDER=season/`. The words are kept out of this repository on purpose and are put on afterwards.

## The cartoon look

`cartoon/` draws a short clip like an old television cartoon: solid crooked places, uneven ink lines, brushed shadows and paint streaks, twelve pictures a second. Draw it with `FOLDER=cartoon/`. A paw can really hold a thing (`hold`), or the whole body can hang from it (`pin`); both are in `cartoon/shots.ts`.
