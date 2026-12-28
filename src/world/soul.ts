/** What linking feels like from the inside. On its page, straight after it happens, a Finiboo says how that felt, then something true about
 *  today, then what the truth is doing to it. Short, and in that order. `card` goes on a shared picture, so it never names a place. */
import type { MoodReading } from "../lib/moodSources";
import type { WeatherKind } from "../lib/weather";

type Felt = { felt: string; /** After the fact. */ after: string; card: string };
type Read = Pick<MoodReading, "mood" | "headline" | "subject" | "kind" | "pose" | "weather" | "moon" | "now" | "game">;

const SKY = (k: WeatherKind | undefined): [string, string] => {
  switch (k) {
    case "clear": case "partly": return ["I've gone warm from the inside. Like toast.", "It's sunny in here."];
    case "clear-night": return ["My middle has stars in it. I counted nine.", "I have stars in my middle."];
    case "drizzle": case "rain": case "downpour": return ["I can hear it on my own roof. It's lovely.", "It's raining inside me. It's lovely."];
    case "snow": case "heavy-snow": return ["Everything in me has gone quiet and white.", "It's snowing inside me."];
    case "storm": case "hail": return ["There's thunder in my tummy. Stay close, for my sake.", "There's thunder in my tummy."];
    case "ice": case "frost": return ["My ears have gone crunchy.", "My ears have gone crunchy."];
    case "wind": return ["I keep leaning to one side and nobody's pushing.", "I'm leaning and nobody's pushing."];
    case "hot": return ["I am mostly soup.", "I am mostly soup."];
    case "fog": return ["I can feel my feet but I can't find them.", "I've lost my own feet."];
    default: return ["I feel soft and grey, in a good way. Like a blanket.", "I feel like a grey blanket."];
  }
};

export function feltOf(sourceId: string, r: Read): Felt {
  const it = r.subject ?? "It";
  switch (sourceId) {
    case "weather": { const [after, card] = SKY(r.weather); return { felt: "Oh. That felt like swallowing the sky.", after, card }; }
    case "sports": {
      if (r.game?.kind === "playing") return { felt: "Oh. They're PLAYING. Right now. My feet are running and I'm not.", after: / winning /.test(r.headline) ? "I daren't breathe. We're winning." : / losing /.test(r.headline) ? "There's still time. There's always still time." : "Anything could happen. I might be sick.",
        card: `${it} are on right now. Shh.` };
      const beat = / beat /i.test(r.headline), lost = / lost to /i.test(r.headline);
      return { felt: `Oh. ${/basketball|hockey/.test(r.game?.sport ?? "") ? "Twenty" : "Forty"} thousand people just shouted, and it was all in my chest.`, after: beat ? "So that's what winning is. I need to run somewhere." : lost ? "So that's what losing is. I'd like a snack and no questions." : "I can't sit still until the next one.",
        card: beat ? `${it} won. I haven't sat down since.` : lost ? `${it} lost. Please send snacks.` : `I'm with ${it} now. Scarf on.` };
    }
    case "company": case "coin": {
      const coin = sourceId === "coin", up = /up|rebound/.test(r.pose ?? ""), down = /down/.test(r.pose ?? "");
      return { felt: coin ? "Whoa. It's like standing up in a rowing boat." : "Oh. Thousands of people, all having a Monday, in my tummy.",
        after: up ? "I feel tall. Am I taller? Check." : down ? "I've gone a bit droopy. It isn't you." : r.pose === "shut" ? "They've all gone home. It's very quiet in here." : r.pose === "swing" ? "Up, down, up, down. I might hold on to your sleeve." : "Steady. I can work with steady.",
        card: up ? "It went up, so I'm taller now." : down ? "It went down. So did my ears." : "I feel every wobble now." };
    }
    case "moon": {
      const after = r.kind === "full" ? "I'm completely full of light. Turn the lamp off and look." : r.kind === "new" ? "I'm dark and secret today. I quite like it." : r.moon?.growing ? "I can feel it getting bigger. My ears go first." : "I'm getting a little smaller. It's fine. I come back.";
      return { felt: "It went very quiet, and then something huge said hello.", after, card: r.kind === "full" ? "Full moon. I'm glowing. Look." : "The Moon and I are linked now. Mind the tides." };
    }
    case "lights": return { felt: "It fizzed. All the way up, in green.", after: r.kind === "storm" ? "I can't hold still. Every hair is a ribbon." : r.kind === "lively" ? "My fur is standing up and I've stopped arguing with it." : "Only a hum for now. When the Sun wakes up, you'll know.", card: r.kind === "storm" ? "There's a storm on the Sun and I can feel it." : "The northern lights live in me now." };
    case "sea": return { felt: "Something picked me up and put me down again. Then it did it again.", after: r.kind === "huge" ? "That's too big for me. We're watching from the wall." : r.kind === "big" ? "I'm sloshing. Hold my shoulders." : r.kind === "flat" ? "Hardly a ripple. I could nap on it." : "In. Out. In. I breathe like that now.", card: "I breathe with the sea now. In. Out." };
    // Nothing funny on a day when people were hurt.
    case "ground": return r.kind === "grave" ? { felt: "I can feel the whole Earth.", after: "Can we just sit together for a bit?", card: "I can feel the whole Earth." }
      : { felt: "There's a very, very low note. I think it's the Earth.", after: r.kind === "restless" ? "It's turning over in its sleep. My toes know before the news does." : r.kind === "still" ? "It's so still today. Listen." : "It's always doing this. I had no idea.", card: "I can feel the Earth turn over in its sleep." };
    case "station": return { felt: "My feet left the ground and forgot to tell me.", after: r.kind === "day" ? "The Sun is enormous from here. No clouds, ever." : "It's dark, and all the cities are lit up like crumbs.", card: "I get sixteen sunrises a day now." };
    case "wonder": return { felt: `Everybody who's thinking about ${it} just walked through my head.`, after: r.kind === "roaring" ? "It's packed in here. I love it." : r.kind === "hushed" ? "It's quiet today. More room for us two." : "They all wiped their feet. Lovely people.", card: `I can feel it when the world thinks about ${it}.` };
    case "bigday": return { felt: "Something in me started ticking. A nice tick.", after: r.kind === "today" ? "It's TODAY. Why are we standing here?" : r.kind === "soon" ? "I'm not going to sleep properly until then, and neither are you." : r.kind === "over" ? "I miss it already." : "I'll count. You just be ready.", card: r.kind === "today" ? "It's today. It's TODAY." : "I'm counting the days. All of them." };
    default: return { felt: "Oh. That's us. All of it, every battle, in one go.", after: r.mood === "happy" ? "We're quite good, aren't we? I've started walking differently." : r.mood === "sad" ? "We've had better weeks. I'm not going anywhere." : "I have a plan. It's mostly running at them.", card: "I remember every one of our battles." };
  }
}

/** Everything it says when it comes home. */
export function homecoming(sourceId: string, r: Read): string {
  const f = feltOf(sourceId, r);
  return [f.felt, r.now, f.after].filter(Boolean).join(" ");
}
/** What goes in the diary, for a Finiboo that has been given something to care about. */
export const inkOf = (sourceId: string, r: Read) => `Today something moved into me: ${sourceId === "game" ? "all our battles" : (r.subject ?? "something big").replace(/^The /, "the ")}. ${feltOf(sourceId, r).felt} I've made room.`;
