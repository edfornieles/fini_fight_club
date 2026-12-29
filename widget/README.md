# The Finiboo widget app

![The app and the widget on an emulated Pixel 4](pictures.jpg)

An Android app: rip a pack, pick a favourite, and it lives on your home screen, reacting to something you care about. The website doesn't use anything in this folder.

- `web/`: the app's screens, in 3D. They reuse the meadow, faces and voices in `../src`, and take their look from `../src/styles/finiboo.css`.
- `android/`: the app around them, the home screen widget, and the code that looks things up (`Sources.java`).
- `scripts/`: gathering the Finis, painting the widget's backgrounds, and the phone test.

## Working on it

```
npm run widget:prepare     # fetches the 30 Finis once (about 50 MB)
npm run widget:dev         # http://localhost:5199, with made-up readings
npm run widget:test
npm run widget:build       # then: gradle -p widget/android assembleDebug
npm run widget:laptop      # a whole phone in one web page: home screen, widget and app
```

`?desk` shows the phone and its home screen (`Desk.tsx`, a copy of what `FiniWidget.java` draws: change both together). `Trips` is worked out twice as well, in Java and in TypeScript, and the tests hold them to the same answers. The widget only ever shows your own Finiboo; others drop in now and then inside the app (`visits.ts`).

In the browser, `?sky=rain`, `?mood=sad` and `?panel=chat` show other states. The widget's backgrounds are photographs of the app's own scenes with nobody in them. After changing how a scene looks, run `node widget/scripts/worlds.mjs` (or with a name, such as `rain`) to take them again. Football has nine kinds of day (`src/components/three/football/days.ts`), and `Sources.java` says which one it is; the crowd on the terrace is `web/public/crowd.webp`, photographed from the real Finiboos by `node widget/scripts/crowd.mjs`.

`scripts/film.mjs` films the home scene one frame at a time, so weather can be judged as a video or on all thirty Finis at once. The rain's moves come from `scripts/anim/make_clips.py`; their beats (landing, stomps, the caught drip) are repeated in `web/src/clips.ts`, where splashes, faces and sounds are timed to them. Add `hand=head`, `tummy`, `paw` or `tap` to see it touched, `season=autumn` for the time of year and `special=newyear`, `lights` or `halloween` for a special day (`web/src/seasons.ts` has the dates).

GitHub builds the app on every push (`.github/workflows/fini-widget.yml`), then uses it on an emulated Pixel 4 with real taps (`scripts/phone.mjs`).

## iPhone

`iphone/` is the same app for iPhone. Nothing about it is in the App Store or signed yet. On a Mac with Xcode:

```
npm run widget:prepare && npm run widget:iphone
cd widget/iphone && xcodegen     # makes Finiboo.xcodeproj from project.yml
../scripts/iphone.sh             # builds it, uses it on a simulated iPhone, and keeps pictures in shots-iphone
```

- It shows the same page as Android (`App/Room.swift` answers what `native.ts` asks). Only the frame around it is Swift.
- The rules the widget needs are the page's own TypeScript, made into one file by `scripts/iphone-bundle.mjs` and run without a page: `web/src/iphone/core.ts`. `sources.ts`, `norway.ts`, `care.ts`, `paint.ts` and `count.ts` there are copies of `Sources.java`, `Norway.java` with `Forecasts.java`, `Care.java`, `World.java` and `Totals.java`, and `Shared/Towns.swift` is `Towns.java`, so change both together.
- An iPhone decides when a widget may look at the world: about every 15 to 60 minutes, less at night. `plan.ts` hands it the next eight hours in one go, so light, bedtime and adventures still happen on time.
- Widgets can't play films. `Widget/Moving.swift` shows pictures in turn using clocks and two fonts of solid squares (`scripts/tick-fonts.py`). Apple allows the parts but doesn't promise the result: where the clocks stand still, the Finiboo does too.
- An app can't add its own widget, so the page tells people how.
- A widget can't tell whether anyone is looking, and Norway asks phones not to fetch while nobody is. So the widget uses a forecast for at least three hours; the app fetches as soon as there is a new one.
- Signing in with Apple stands beside Google, because the App Store asks for a way that keeps the email address private. It needs the Apple provider switched on in Supabase, with `boo.fini.widget` as its client ID.
- Only a copy from the App Store counts in the totals, never TestFlight or a simulator. Build the store's version with `STORE=1 npm run widget:iphone`, as on Android.

GitHub does all this on a Mac (`.github/workflows/fini-iphone.yml`). It never signs in.

The App Store's pictures: `../scripts/iphone.sh store` takes them from the simulated iPhone, with real Finiboos on made-up days, and `node widget/scripts/iphone-cards.mjs widget/shots-iphone` puts them on their coloured cards in both of Apple's sizes, in `store/iphone`.

## Where the readings come from

| Link | From | Before selling the app |
| --- | --- | --- |
| Weather warnings, US only | National Weather Service (api.weather.gov) | Free for any use |
| Weather | MET Norway (api.met.no), which looks nine days ahead | Free for any use, with credit (CC BY 4.0) |
| Towns | GeoNames, as a list inside the app (`scripts/towns.mjs`) | Free for any use, with credit (CC BY 4.0) |
| My team (football, basketball) | SportScore | Free while we are small, with a "Data by SportScore" link wherever its scores show |
| A company, Investments | Yahoo Finance's unofficial feed | Has no terms for this: needs a licensed price feed |
| A coin | CoinLore, through our own `fini.boo/api/coin`, eight of them | Free for any use, with "Data provided by CoinLore" linked wherever its prices show |
| Steam | Public profile pages | The profile has to be public. Check Steam's terms |
| Chess | Chess.com's public API | Check their terms |
| Countdown, Battery, Day and night | The phone | Nothing |

A coin is only ever a price to feel: no buying, no wallets, no advice. It is switched off in the store version (`IN_STORE` in `web/src/sources.ts`) until the first release is out. Company and Investments still leave coin funds out.

Norway's rules (https://docs.api.met.no/doc/TermsOfService) shape `Forecasts.java`: it asks at most once an hour for a town, never while the screen is off, sends back `If-Modified-Since`, and says which app it is (`SAYS` in `build.gradle`). Norway only looks ahead, so "day 6 of rain" comes from a diary the phone keeps itself, and starts after about two weeks. American football, baseball and ice hockey still have their grounds, but no scores until there is a feed we may use. The page for a computer still asks Open-Meteo, which is only free while nothing is sold.

## Stars, treats and accounts

The rules are the website's: `../src/world/home.ts` says what a treat, a cuddle, the daily gift and the daily jobs do, and a pack costs 250 stars. `web/src/care.ts` keeps this phone's copy. The widget can't run those rules while the app is shut, so the app leaves it a note of what's in the cupboard, `Care.java` feeds from that, and the app counts it all when it next opens.

Signing in is optional (`web/src/member.ts`). Signed out, everything stays on the phone. Signed in, the cards, stars, favourite, names and treats are the ones on the fini.boo account. Links and what people tell a Finiboo stay on the phone either way. The address and the public key are in `web/src/server.json`, and Supabase has to allow `finiboo://signed-in` as a redirect address. That is the live server, with real players: automatic tests stay signed out. `scripts/accounts.mjs` checks what can be checked without signing in. The page for a computer has no sign-in, because the browser can't come back to it.

## Chat

Only the Finiboo's reply is shown, in a bubble over its head.

A Finiboo linked to the weather answers questions about it from the real forecast: `web/src/forecast.ts` fetches it hour by hour, `weatherTalk.ts` works out what was asked, when and where, and `weatherFacts.ts` explains how weather works. Only where the town is goes to Norway, never what was typed. It goes back to yesterday and 8 days ahead, and says so past that. It never says anyone is safe: those questions, and bad weather, get a link to the official warnings for that country. Keep it that way.

Everything else is written by hand and picked on the phone (`chat.ts`), so it costs nothing and nothing is sent anywhere. Anything that sounds like someone may be in danger is caught first and shows a helpline instead of a joke. Keep it that way, whatever answers the rest.

`Chat.java` can ask an AI instead. It needs a server that checks the anonymous pass, limits each phone, and repeats the helpline check. That server isn't built yet, and it must not be the website's open `/api/bud-chat`. Build with `FINI_CHAT_URL`, `FINI_SUPABASE_URL` and `FINI_SUPABASE_ANON_KEY` to use it.

## Places

A Finiboo that watches the weather can go to six towns (`web/src/places.ts`, `Places.java`). The app has them in a row under the news. The widget has a pin that goes to the next one, and two widgets can look at two towns. The weather, the light and whether it's asleep are all the town's own. Adventures keep this phone's time.

## Finiboos that aren't in the app

Thirty are packed in it. Any other is fetched from fini.boo the first time it's needed (`Fetched.java`), checked to be a whole file, and kept in the app's cache, which Android may clear. Only its number is sent. Until it's here, `web/src/coming.ts` keeps trying and says so in the Finiboo's bubble. On the widget, it joins the menu once it has been photographed. Only the one on screen, the favourite and those already on the phone are photographed, so owning hundreds doesn't download hundreds.

## Fonts

Familjen Grotesk, under the SIL Open Font License 1.1 (https://openfontlicense.org).

## Cards and the binder

The website's own: `../src/components/cards/` (the card, the binder, a card out of its pocket), `../src/world/cards.ts` (stats) and `../src/components/home/RipPack.tsx` (the pack). Change them there. Only `web/src/CardAlive.tsx` is the app's: it stands in for the website's (see `web/vite.config.ts`), so the moving Finiboo on a card is drawn by the game's one renderer.

## Stickers for WhatsApp

Thirty moments, which is as many as WhatsApp allows in one pack, listed in `stickers/moments.json` (who, what they do, the words). To change one:

1. `node widget/scripts/stickers.mjs <id>` films it, with `npm run widget:dev` running and the real models prepared.
2. `python3 widget/scripts/pack_stickers.py` makes the pack in `stickers/app/`, and GIFs in `stickers/out/`.

For WeChat, `node widget/scripts/stickers.mjs 0/1 plain` then `python3 widget/scripts/pack_wechat.py` make a pack of 24 without words, listed in `stickers/wechat.json`, into `stickers/out/wechat/`. Its Chinese is a draft.

`Stickers.java` hands the pack over when the person presses "Add Finiboo stickers to WhatsApp" under the binder, which only shows on phones with WhatsApp. WhatsApp then asks them itself. It turns the whole pack away if one sticker breaks its rules, so `web/src/stickers.test.ts` checks them all. If you change a sticker people already have, raise `image_data_version` in the pack script, or WhatsApp keeps showing the old one.

## For Google Play

Every build also makes the release version, offering only what we may use in a store: weather, teams, countdown, battery and day and night (`OFFERED` in `web/src/sources.ts`). The full phone test uses that page. The release file itself is then used on an emulated Android 16 with no internet, so the test is never counted as a person (`scripts/release.sh`).

Google keeps the key that signs the app people install. We sign what we send to Google with an upload key, which Google can replace if it is lost. One repository secret, set by the owner and never written down here:

- `FINI_UPLOAD_KEY`: the password, a colon, and the PKCS12 file in base64, with the alias `upload`. With it the build has a signed bundle called `finiboo-for-google-play`.
