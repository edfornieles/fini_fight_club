/** Everyone has a weather they love and one they could do without. It shows in how often they go off and enjoy it, how they take the news, and what they say.
 *  Minding is always funny, never miserable. */
import type { Fini } from "../../../src/game/run/roster";
import { byId } from "./game";
import type { Weather } from "./sound";

type Taste = { loves: Weather; yes: string; minds: Weather; no: string };
export const TASTE: Record<string, Taste> = {
  Soldiers: { loves: "wind", yes: "My flag would look SO good in this.", minds: "rain", no: "My helmet's filling up." },
  Cooks: { loves: "frost", yes: "Soup weather. Finally. SOUP weather.", minds: "hot", no: "I'm not cooking. The pavement is." },
  Artists: { loves: "fog", yes: "Somebody's rubbed out the background. Bold.", minds: "wind", no: "It took my painting. It didn't even ask." },
  Crytelli: { loves: "frost", yes: "Everything's sparkly. Everything's like ME.", minds: "fog", no: "I polished myself for nothing." },
  Pinken: { loves: "wind", yes: "If I hold my arms out I'm basically flying.", minds: "snow", no: "Snow up my beak. Again." },
  Tulips: { loves: "sun", yes: "I can feel myself opening.", minds: "frost", no: "Nobody told my petals about this." },
  Beats: { loves: "fog", yes: "Moody. I'm going to write a song about it.", minds: "hot", no: "I'm not taking the jumper off. It's my look." },
  Richies: { loves: "sun", yes: "I ordered this specially.", minds: "wind", no: "That hat cost more than the garden!" },
  Students: { loves: "snow", yes: "No school! There's no school, right?", minds: "storm", no: "The storm ate my homework. Really." },
  "Breezy Dragons": { loves: "wind", yes: "That's my cousin! HELLO!", minds: "fog", no: "Come on, sky. Blow your nose." },
  "Flame Dragons": { loves: "hot", yes: "Ooh. Just right.", minds: "rain", no: "Tsss. That's me. I'm going tsss." },
  "Splash Dragons": { loves: "rain", yes: "The sky's doing swimming!", minds: "hot", no: "I'm evaporating. Tell my story." },
  "Rainbow Splats": { loves: "rain", yes: "Rain first, then rainbow. I know how this goes.", minds: "fog", no: "Who turned the colours down?" },
  Twinkles: { loves: "stars", yes: "Look! It's all my family!", minds: "storm", no: "The sky's shouting. I only twinkle." },
  "Candy Kids": { loves: "snow", yes: "It's ICING. The whole world's a bun!", minds: "hot", no: "Don't stand too close. I'm sticky." },
  Sarks: { loves: "storm", yes: "Now THAT'S an entrance.", minds: "sun", no: "Too cheerful. Turn it down a bit." },
  Ginza: { loves: "stars", yes: "Everything's better with the lights on.", minds: "rain", no: "My stripes are running. Are they running?" },
  Matri: { loves: "storm", yes: "I counted. That one was three sneezes away.", minds: "sun", no: "Bright. Very bright. Who drew this?" },
  Clouds: { loves: "fog", yes: "Everyone's come down to visit!", minds: "sun", no: "Nobody else came to work today." },
  Suntran: { loves: "sun", yes: "You're welcome.", minds: "fog", no: "I'm still up there. Behind all that." },
  "Inner Seers": { loves: "stars", yes: "Shh. They're about to say something.", minds: "wind", no: "I had a thought, and it blew away." },
  Sweeties: { loves: "snow", yes: "Free sprinkles!", minds: "rain", no: "I dissolve, you know. A bit." },
  Funsies: { loves: "rain", yes: "Puddle! Puddle! PUDDLE!", minds: "frost", no: "I can't feel my wiggle." },
  Choccies: { loves: "frost", yes: "Finally, I'm crunchy.", minds: "hot", no: "This is an emergency. I'm a drink." },
  Feeders: { loves: "rain", yes: "I grew a bit! Did you see? Just then!", minds: "hot", no: "I'm going to stand under my own hat." },
  "Coral Kids": { loves: "wind", yes: "It's like being back in the sea!", minds: "frost", no: "My wobbly bits have stopped wobbling." },
  "Rainbow Squad": { loves: "sun", yes: "My hat's the only shade for miles. Form a queue.", minds: "wind", no: "Hold my hat. No, hold ME. I'm all hat." },
  Leafies: { loves: "rain", yes: "Slurp. I mean, lovely day.", minds: "snow", no: "I'm more of a spring person." },
  Reedies: { loves: "fog", yes: "This is what home looks like, in the morning.", minds: "storm", no: "I bend. I don't like it, but I bend." },
  Stickies: { loves: "sun", yes: "Warm bark. You wouldn't understand.", minds: "storm", no: "I'm the tallest stick here. I'd like to sit down." },
};
/** The clans without a taste of their own take after their family. */
export const FAMILY_TASTE: Record<Fini["family"], Taste> = {
  BTC: { loves: "frost", yes: "Good hard ground. You know where you are.", minds: "storm", no: "I've locked the door. Twice. Locking it again." },
  ETH: { loves: "stars", yes: "There's a new one. I'm naming it after us.", minds: "wind", no: "I float, remember. Somebody hold a foot." },
  SOL: { loves: "storm", yes: "Free electricity. Don't tell anyone.", minds: "rain", no: "I'm not rusting. That's a tan." },
  DOGE: { loves: "wind", yes: "I can smell four dinners from here.", minds: "storm", no: "It started it. I only barked back." },
  BNB: { loves: "hot", yes: "Everyone else is melting. I've put a jumper on.", minds: "snow", no: "I keep sinking. I melt where I stand." },
  UNI: { loves: "rain", yes: "Sun plus this equals me. It's only physics.", minds: "fog", no: "I'm glowing as hard as I can. Is it helping?" },
  LINK: { loves: "stars", yes: "Some of that light is older than soup.", minds: "sun", no: "Ruins the view. There's a whole galaxy behind that." },
  AVAX: { loves: "snow", yes: "Technically, this is icing.", minds: "hot", no: "I was a different shape this morning." },
  MATIC: { loves: "fog", yes: "Damp, dim, nobody about. Ideal.", minds: "sun", no: "I do my best thinking under a log." },
  XTZ: { loves: "rain", yes: "Lunch!", minds: "frost", no: "I'll be a seed about this until spring." },
};
const tasteOf = (fini: number): Taste | undefined => { const f = byId.get(fini); return f && (TASTE[f.clan] ?? FAMILY_TASTE[f.family]); };
/** 1 when it loves this weather, -1 when it minds, otherwise 0. */
export const fondOf = (fini: number, weather: Weather | null): -1 | 0 | 1 => { const t = tasteOf(fini); return !t || !weather ? 0 : t.loves === weather ? 1 : t.minds === weather ? -1 : 0; };
/** What it has to say about this weather in particular, if it cares either way. */
export const remark = (fini: number, weather: Weather | null) => { const t = tasteOf(fini), f = fondOf(fini, weather); return t && f ? (f > 0 ? t.yes : t.no) : ""; };
