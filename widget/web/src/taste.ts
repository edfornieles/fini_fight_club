/** Everyone has a weather they love and one they could do without. It shows in how often they go off and enjoy it, how they take the news, and what they say.
 *  Minding is always funny, never miserable. */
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
const tasteOf = (fini: number): Taste | undefined => TASTE[byId.get(fini)?.clan ?? ""];
/** 1 when it loves this weather, -1 when it minds, otherwise 0. */
export const fondOf = (fini: number, weather: Weather | null): -1 | 0 | 1 => { const t = tasteOf(fini); return !t || !weather ? 0 : t.loves === weather ? 1 : t.minds === weather ? -1 : 0; };
/** What it has to say about this weather in particular, if it cares either way. */
export const remark = (fini: number, weather: Weather | null) => { const t = tasteOf(fini), f = fondOf(fini, weather); return t && f ? (f > 0 ? t.yes : t.no) : ""; };
