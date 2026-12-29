# The Finiboo pack

**1,038 Finiboos in 3D**, 85 things for them to eat, drive, wear and find, more than a hundred moves, their faces, their pictures and what's on their cards. Make a game with them.

[![Every Finiboo in the pack, in 3D](everyone.jpg)](#find-the-one-you-want)

| Get | What you get | Size |
| --- | --- | --- |
| **[The pack](https://github.com/edfornieles/finiboo-pack/archive/refs/heads/main.zip)** | Start here. The guide, an example game, all the moves, all the things, and any Finiboo by name | 80 MB |
| **[All 1,038 for Unity, Godot, Unreal and Blender](https://github.com/edfornieles/finiboo-pack/archive/refs/heads/everyone.zip)** | Everybody in 3D, as ordinary GLB files | 1.1 GB |
| **[All 1,038 for the web](https://github.com/edfornieles/finiboo-pack/archive/refs/heads/everyone-small.zip)** | Everybody in 3D, in small files for three.js | 470 MB |

It's free for free games. The [rules](LICENSE.md) take a minute to read.

## Play the example

![Snack Rain, the example game, with Twix](snack-rain.jpg)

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
| `characters/` | 28 Finiboos in 3D, as GLB files for other programs. [The other thousand](#find-the-one-you-want) |
| `characters-small/` | The same 28, packed down to about 0.4 MB each for the web. `finiboo.js` uses these |
| `moves/` | Animations. Every move works on every Finiboo |
| `pictures/` | 1,039 Finiboos as cut-out pictures, for 2D games |
| `faces/` | Eyes, mouths and brows to swap |
| `things/` | 85 things in 3D, as GLB files, with a picture of each. `things.json` lists them |
| `treats/` | Food, drinks and things to wear, as pictures |
| `finiboos.json` | What's on all 1,039 cards: name, clan, elements, five stats, power, words |
| `rig/` | The Blender file for making your own moves, and how to use it |
| `credit/` | The logo and the typeface |
| `lib/` | three.js, so the example works without installing anything |

## Find the one you want

Start the web server as above and open http://localhost:3000/everyone.html. Search by name, clan or element, turn anyone round, watch them move, and save the one you like.

`loadFiniboo` takes any name or number in `finiboos.json`. The pack itself holds 28 models, so it's quick to download, and the rest arrive from this page on GitHub the first time you ask for them.

**Before you put a game online,** save the ones it uses into `characters-small/`. Then your game doesn't depend on this page.

To save one by hand, use its number. Whistle is 1059:

- for the web: https://github.com/edfornieles/finiboo-pack/raw/everyone-small/characters-small/1059.glb
- for other programs: https://github.com/edfornieles/finiboo-pack/raw/everyone/characters/1059.glb

One Finiboo has a picture and no model: Bongo.

## Things

[![85 things in 3D, from strawberries to race cars](things.jpg)](things)

Food, race cars, stars that scream, a chestnut that rolls, trees, boats, lanterns, balls and prizes. They're the same ones as in our own games. Look through them on the same page, under Things, or at http://localhost:3000/everyone.html#things.

```js
import { loadThing } from "./finiboo.js";

const car = await loadThing("Race car");
scene.add(car);
car.getObjectByName("wheel_front_left").rotation.x += 0.1;
```

They're ordinary GLB files in `things/`, so they open in Unity, Godot, Unreal and Blender too. Each one stands on the floor, at a size that suits a Finiboo about 1.5 units tall. `things.json` has their names, their sizes, who made them, and which parts turn.

## Unity, Godot, Unreal and Blender

Use the files in `characters/`, or [the download with everybody](https://github.com/edfornieles/finiboo-pack/archive/refs/heads/everyone.zip). Every Finiboo has the same skeleton, and a few have extra bones for ears or tails, so a move made for one works on all of them. Load a character and a move, then play the move on the character.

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
