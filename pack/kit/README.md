# The Finiboo pack

Real Finiboos in 3D, more than a hundred moves, their faces, their pictures and what's on their cards. Make a game with them.

It's free for free games. The [rules](LICENSE.md) take a minute to read.

![Snack Rain, the example game, with Twix](snack-rain.jpg)

## Play the example

The example is a small game called Snack Rain. A browser won't open it by double-clicking, so start a tiny web server in this folder:

```
npx serve
```

or, if you have Python:

```
python3 -m http.server 3000
```

Then open http://localhost:3000. There's nothing to install or build.

To put it online, upload this folder to [itch.io](https://itch.io) as an HTML game, or drop it on [Netlify Drop](https://app.netlify.com/drop).

## Make it yours

`game.js` is the whole game, in about 250 lines. `finiboo.js` does the hard parts:

```js
import { loadFiniboo, rate } from "./finiboo.js";

const twix = await loadFiniboo("Twix");
scene.add(twix.body);

await twix.play("custom_walk");                  // round and round
await twix.play("custom_eat", { once: true });   // once, then back to walking
twix.face({ eyes: "hearts", mouth: "grin" });    // its own face comes back with twix.face()

twix.card.stats.speed;                           // 58
rate(twix.card, { speed: 3, luck: 1 });          // how good it is at your game, 0 to 1

// once a frame
twix.update(seconds);
```

**Using an AI to build it?** Give it this page, `finiboo.js`, `game.js` and the first few lines of `finiboos.json`, then describe your game. That's enough for it to work with.

## What's here

| Folder or file | What it is |
| --- | --- |
| `characters/` | 28 Finiboos in 3D, as GLB files that open anywhere. [Get everyone](#get-every-finiboo-in-3d) |
| `characters-small/` | The same 28, packed down to about 0.4 MB each for the web. `finiboo.js` uses these |
| `moves/` | Animations. Every move works on every Finiboo |
| `pictures/` | 1,039 Finiboos as cut-out pictures, for 2D games |
| `faces/` | Eyes, mouths and brows to swap |
| `treats/` | Food, drinks and things to wear, as pictures |
| `finiboos.json` | What's on all 1,039 cards: name, clan, elements, five stats, power, words |
| `rig/` | The Blender file for making your own moves, and how to use it |
| `credit/` | The logo and the typeface |
| `lib/` | three.js, so the example works without installing anything |

## Get every Finiboo in 3D

The pack starts with 28 so it stays quick to download. The other thousand or so come in two bigger downloads. You only need one.

| Download | For | Size |
| --- | --- | --- |
| [everyone-small.zip](https://github.com/edfornieles/finiboo-pack/archive/refs/heads/everyone-small.zip) | Web games, with `finiboo.js` | About 550 MB |
| [everyone.zip](https://github.com/edfornieles/finiboo-pack/archive/refs/heads/everyone.zip) | Unity, Godot, Unreal and Blender | About 1.8 GB |

For a web game, put the `characters-small` folder from the download over the one in this folder. Then change `EVERYONE` to `true` near the top of `finiboo.js`, and `loadFiniboo` works with any name in `finiboos.json`.

Only put the ones you use online with your game. Files are named by number, so `characters/1004.glb` is Twix, and `finiboos.json` says who's who.

One Finiboo has a picture and no model: Bongo.

## Unity, Godot, Unreal and Blender

Use the files in `characters/`. Every Finiboo has the same skeleton, and a few have extra bones for ears or tails, so a move made for one works on all of them. Load a character and a move, then play the move on the character.

In Unity, add the glTFast package first.

The faces are pictures. The material called `faceMesh` holds a 512 by 512 face, and `faces/expressions.json` says where the eyes, mouth and brows go on it. Each sheet in `faces/` is a column of them, in the order listed there. `finiboo.js` shows how, in the part called `paint`.

## Elements and stats

Use the stats as they are. A Finiboo that's quick in one game should be quick in all of them. `elements` at the top of `finiboos.json` says which element beats which.

## Get your game into Finiboo

Games that fit can get their own button in Finiboo, next to Battle and Race. [Show us yours](https://fini.boo/make/submit). It should:

- be free, and run well on an ordinary phone
- be right for players of 14
- keep the Finiboos as they are: same characters, same stats
- not ask players for personal details, or let strangers chat

Finiboos can be tired or sad. They don't get hurt for fun.

Stars and feeding are shared by all the games inside Finiboo. We connect those with you once a game is chosen, so leave them out for now.

## New versions

New things get added as we make them, and [WHATS-NEW.md](WHATS-NEW.md) lists them. We don't rename or remove files, so you can put a new version straight over an old one.
