/**
 * Answers questions about the weather from the real forecast. It runs on the phone and costs nothing.
 *
 * It only says what the forecast says. When it doesn't know, it says so; and it never tells anyone they are safe,
 * because the forecast can't see that. Those questions go to the official service for the place.
 */
import { BIG, DAYS, type Forecast, forecastFor, likely, type Look, type Town } from "./forecast";
import { meant } from "./typing";
import { FACTS } from "./weatherFacts";

export type Topic = "danger" | "unseen" | "rain" | "snow" | "ice" | "storm" | "fog" | "temp" | "wind" | "sunrise" | "sunset" | "daylight" | "sun" | "cloud" | "stars" | "rainbow" | "humid" | "uv" | "umbrella" | "wear" | "washing" | "outside" | "most" | "all";
type When = { from: number; to: number; label: string; now?: boolean; /** Chosen for them, because they didn't say. */ guess?: boolean };
/** What was asked last, so "and tomorrow?" makes sense. */
export type Before = { topic: Topic; words: string; town?: Town; /** The words that said when. */ when?: string; /** How many days ahead that was. */ day?: number; /** The clock when it was asked. */ at?: number };
export type Said = { text: string; before?: Before; /** Where to check for real warnings. */ link?: { label: string; url: string } };
export type Asked = { town: Town | null; now: number; look: Look; before?: Before; /** The simulated phone's chosen weather. */ change?: (f: Forecast) => Forecast };
/** A real sky question, for a Finiboo that watches something else. */
export const aboutSky = (text: string) => NOUNS.test(plain(text).toLowerCase()) && isWeather(text);

// -------------------------------------------------------------- what was asked

const QUESTION = /\?\s*$|^(and |so |ok |hey |hi |please |but )*(what|when|where|why|who|how|which|is|isn'?t|are|am|will|won'?t|would|could|can|do|does|did|should|shall|was|were|has|any|tell me|give me|show me|need)\b/;
const NOUNS = /\b(weather|forecast|rain\w*|umbrella|brolly|drizzl\w*|shower|showers|pouring|downpour|snow\w*|sleet|blizzard|hail\w*|hailstones?|thunder\w*|lightning|storm\w*|fogg?y?|mist|misty|wind|winds|windy|breez[ey]\w*|gusts?|gale\w*|gusty|temperature|degrees|celsius|fahrenheit|sunny|sunshine|sunrise|sunset|cloud\w*|overcast|humid\w*|dew point|icy|frost\w*|uv|sun ?cream|sunscreen|sunblock|sunburn|rainbows?|tornado\w*|twister|hurricane\w*|typhoon|cyclone|flood\w*|heat ?waves?|monsoon|jet stream|el ni[nñ]o|la ni[nñ]a|northern lights|aurora|pollen|air quality|climate|petrichor|snowflakes?|drought|wildfires?|evacuat\w*|daylight|sun (come|comes|coming) out|brighten\w*|white christmas|surf\w*|high tide|low tide|waves|air pressure|barometer|meteors?|meteor showers?|shooting stars?|heatwaves?|global warming|(red|amber|yellow) warnings?|shortest day|longest day|solstice|days? (get|getting|start getting) (longer|shorter|lighter))\b/;
const SOFT = /\b(hot|hotter|hottest|cold|colder|coldest|warm|warmer|warmest|cool|cooler|chilly|freezing|boiling|mild|wet|wetter|wettest|dry|dryer|drier|driest|dark|light|bright|sky|sun|ice|coat|jacket|jumper|gloves|scarf|hat|shorts|t-?shirt|wellies|boots|sandals|wear|outside|outdoors|stars|moon|stargaz\w*|tides?|season|seasons|pressure|visibility|seasick|dangerous|safe|nice out|nice day|raincoat|sunglasses|washing|laundry|picnic|bbq|barbecue|how long is the day|feels like|pack|windscreen|my plants|the plants|muggy|sticky|frizz\w*|heating|window open|windows open|fan on|better than|frozen)\b/;
const OUT = /\b(washing|laundry|picnic|bbq|barbecue|beach|walk|hike|hiking|run|jog|cycle|cycling|bike|swim|swimming|camp|camping|garden|gardening|football|tennis|cricket|golf|park|kite|sail|sailing|surf|surfing|ski|skiing|barbie|drone|sunbathe|sunbathing|mow|mowing|the lawn|the fence|the shed|the (house|walls) outside|(wash|clean) (the|my) (car|windows)|dog|go out|going out|match|cricket|drive|driving|travel|fly|outside|outdoors)\b/;

const TOPICS: [Topic, RegExp][] = [
  ["danger", /\b(safe|safely|unsafe|dangerous|danger|warnings?|alerts?|evacuat\w*|tornado\w*|twister|hurricane\w*|typhoon|cyclone|flood\w*|wildfires?|tsunami|avalanche|emergency)\b/],
  ["all", /\bwhat'?s it (like|doing) (out|outside)\b|\bis it (really |a bit |still )?(shit|crap|rubbish|horrible|grim|miserable|gorgeous|lovely|nice|bad|awful|minging) out(side)?\b/],
  ["ice", /\b(bring|take|cover|protect)\b.*\b(plants?|car|windscreen)\b|\bscrap(e|ing)\b|\bde-?ice\b/],
  ["outside", /\b(best|good) time (to|for)\b|\bdrone\b|\bkite\b/],
  ["snow", /\bwhite christmas\b/],
  ["unseen", /\b(pollen|hay ?fever|air quality|pollution|smog|tides?|waves|sea temperature|water temperature|sea warm|moon|eclipse|meteors?|meteor showers?|shooting stars?|surf|surfing|air pressure|barometer|earthquakes?|northern lights|aurora|drought)\b/],
  ["umbrella", /\b(umbrella|brolly|raincoat|mac|waterproofs?)\b/],
  ["washing", /\b(washing|laundry|clothes (out|dry))\b/],
  ["wear", /\b(wear|coat|jacket|jumper|gloves|scarf|hat|shorts|t-?shirt|wellies|boots|sandals|dress|pack)\b/],
  ["uv", /\b(uv|sun ?cream|sunscreen|sunblock|sunburn\w*|burn|sunglasses)\b/],
  ["most", /\b(hottest|coldest|warmest|wettest|driest|windiest|sunniest|best|nicest|worst)\b/],
  ["rainbow", /\brainbows?\b/],
  ["sunrise", /\b(sunrise|sun ?up|sun (come|comes|coming|rise|rises|rising)\b(?! out)( up)?|get(s|ting)? light|dawn)\b/],
  ["sunset", /\b(sunset|sun ?down|sun (go|goes|going|set|sets|setting) ?(down)?|(get|gets|getting|be) dark|is it (still |already )?(dark|light)|dusk)\b/],
  ["daylight", /\b(daylight|how long is the day|day length|hours of light)\b/],
  ["storm", /\b(storm\w*|thunder\w*|lightning|hail\w*)\b/],
  ["snow", /\b(snow\w*|sleet|blizzard|sledg\w*)\b/],
  ["rain", /\b(rain\w*|drizzl\w*|shower|showers|pouring|downpour|wet|dry|wetter|drier|puddles?)\b/],
  ["ice", /\b(icy|ice|frost\w*|slippery)\b/],
  ["fog", /\b(fogg?y?|mist|misty|visibility)\b/],
  ["wind", /\b(wind|winds|windy|breez[ey]\w*|gusts?|gusty|gale\w*|blowing)\b/],
  ["humid", /\b(humid\w*|muggy|sticky|frizz\w*|dew point)\b/],
  ["stars", /\b(stars|stargaz\w*|clear night)\b/],
  ["temp", /\b(heating|windows? open|fan on|low|high|hot|hotter|cold|colder|warm|warmer|cool|cooler|chilly|freezing|boiling|mild|temperature|degrees|celsius|fahrenheit|feels? like|heat ?wave)\b/],
  ["outside", OUT],
  ["cloud", /\b(cloud\w*|overcast|grey|gray)\b/],
  ["sun", /\b(brighten\w*|sun|sunny|sunshine|bright|clear)\b/],
];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, couple: 2 };
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
/** Words that end a place name: "in Paris tomorrow". */
const AFTER = /\s+\b(right now|now|today|tonight|tomorrow|tmrw|yesterday|this|next|on|at|in|over|later|please|like|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thurs|fri|sat|sun|weekend|is|be|going|and|or|currently|week|all|for|during|because|if|when|until|after|before|today's|christmas|than|vs|too|yet|still|already|again|instead|between|sunny|rainy|cold|hot|snowing|raining|warm|windy|what|will|should|do|does|can)\b.*$/i;
const NOT_PLACES = /^(the|a|an|my|your|our|this|that|these|those|it|its|here|there|home|school|work|general|total|case|bed|celsius|fahrenheit|centigrade|degrees|summer|winter|spring|autumn|fall|half|about|\d.*|one|two|three|four|five|six|seven|eight|nine|ten|\w+day|weekend|christmas|night|noon|midday|midnight|lunch\w*|dawn|dusk|sunset|sunrise|me|us|you|walks?|walking|football|lunch|dinner|breakfast|tea|now|today|tonight|tomorrow|later|next|sure|all|any|some|and|space|shorts|spring|rain|snow|sun|wind|fog|clouds?|air|water|charge|jan\w*|feb\w*|march|april|may|june|july|august|sept\w*|oct\w*|nov\w*|dec\w*|new year.*|boxing.*|easter|least|most|once|time|what|how|running|swimming|cycling|driving|flying|going)$/i;

const plain = (s: string) => s.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
/** The place in "will it rain in Paris tomorrow?", or nothing. */
export function placeIn(text: string): string | undefined {
  const s = plain(text).replace(/[?!.]+$/, "");
  const tidy = (p: string) => {
    let name = p;
    for (let cut = ""; cut !== name; ) { cut = name; name = name.replace(AFTER, "").replace(/[,.\s-]+$/, ""); }
    name = name.replace(/^(the city of)\s+/i, "").replace(/['"]/g, (c) => (c === "'" ? c : ""));
    const first = name.split(" ")[0];
    return name.length > 1 && name.split(" ").length <= 4 && !NOT_PLACES.test(name) && (!NOT_PLACES.test(first) || /^(new|the hague|los|las|san|la)\b/i.test(name)) ? name : undefined;
  };
  for (const m of s.matchAll(/\b(?:in|over|near|around|at|for|to)\s+(?=([\p{L}][\p{L}'., -]+))/giu)) {
    const p = tidy(m[1]);
    // "for a walk", "to rain": only "in" is sure to be followed by a place, so the others need a capital letter.
    if (p && (/^in/i.test(m[0]) || /^\p{Lu}/u.test(p))) return p;
  }
  // "I'm off to edinburgh tomorrow": no capital needed when they say they're going there.
  const trip = s.match(/(?:^|\b(?:i'?m|we'?re|i am|we are|am i|are we|and|but|so)\s+)(?:going|off|travell?ing|flying|heading|driving|moving) to\s+(?!(?:be|go|get|take|have|do|wear|walk|run|play|see|bring|need|use|work|bed|make|eat|try|sleep|stay|start|call|buy|the)\b)([\p{L}][\p{L}'., -]+)/iu)?.[1];
  const plans = trip ?? s.match(/\b(?:trip|holiday|flight|journey) to\s+([\p{L}][\p{L}'., -]+)/iu)?.[1];
  if (plans) { const p = tidy(plans); if (p) return p; }
  // "The Lake District" and the like, which keep their "the".
  const vast = s.toLowerCase().match(/\b(?:in|over|across|for|to|around) the ([a-z ]+?)(?= (?:today|tonight|tomorrow|this|next|on|at|like|right now|now)\b|$)/)?.[1];
  if (vast && BIG.test(vast)) return vast;
  const front = s.match(/^(?:what'?s |what is |how'?s |how is )?(?:the )?([\p{L}][\p{L}' -]+?)(?:'s)? (?:weather|forecast)\b/iu)?.[1] ?? s.match(/^(?:(?:and )?(?:what|how) about|and) (.+)$/i)?.[1] ?? s.match(/^(?:weather|forecast) (.+)$/i)?.[1];
  if (!front) return;
  const p = tidy(front);
  return p && !/^(on|at|in|for|next|this|during|over|to)\b/i.test(p) && !topicOf(p.toLowerCase()) && !/\b(what|how|is|the|like|good|bad|nice|weather|outside|are|there|any|will|do|does|did|can|could|should|has|have|need|tell|show|give|check|which|who|when|where|nicer|your?|my|love|hate|this|today'?s?|tomorrow'?s?|tonight'?s?|current|local|weekend'?s?|week'?s?|hour|hours|minutes|days?|about)\b/i.test(p) ? p : undefined;
}
const topicOf = (s: string): Topic | undefined => TOPICS.find(([, r]) => r.test(s))?.[0];

/** Is this about the weather at all? "I'm cold" is a chat. "Is it cold?" is a question. */
export function isWeather(text: string, before?: Before): boolean {
  const s = plain(text).toLowerCase(), asks = QUESTION.test(s) || /\b(what|how|when|which)\b.*\b(weather|forecast)\b|\bi?\s?(think|bet|hope|reckon) (it|it'?s)\b/.test(s) || /\bbest time (to|for)\b/.test(s) || /\b(ever|on earth|in the world|on record)\b/.test(s) || /\b(wonder|want to know|need to know)\b/.test(s) || /\b(will|is|does|do|can|should|could) (it|there|i|we)\b/.test(s);
  if (URGENT.some(([r]) => r.test(s)) || (before && /^(and |so |but )?(the )?day after( that)?\W*$/.test(s))) return true;
  if (/\b(cover|scrape|de-?ice) (the|my) (car|windscreen)\b/.test(s)) return true;
  if (/\bjoke\b|^(ugh|argh|urgh|yay|woo\w*|look at)\b|\bnice weather (we'?re|we are|for ducks)\b/.test(s)) return false;
  if (/\b(do|have|are|did|can) (you|u) (ever |really )?(get|go|seen|scared|afraid|been|sleep|know what (rain|snow|wind|sun|thunder|fog|ice) is)\b/.test(s)) return false;
  if (CONVERT.test(s) || SPACE.test(s) && NOUNS.test(s) || /^(the )?(overnight |today'?s |tonight'?s )?(low|high)( today| tonight| tomorrow)?\W*$/.test(s) || /\b(weather|random|cloud|rain|snow) facts?\b|\btell me (something|a fact) about\b.*\b(weather|clouds?|rain|snow|wind|thunder|lightning|storms?|fog)\b/.test(s)) return true;
  if (/\bcompare\b.*\b(today|tomorrow|\w+day)\b/.test(s)) return true;
  if (before && (MORE.test(s) || /^((and|or|but|so) )*(what about |how about )?(here|there)\W*$/.test(s))) return true;
  if (MOAN.test(s) && !/\?/.test(s)) return false;
  if (/\bwill (i|we) (get )?(burn|burnt|sunburnt)\b/.test(s) || LOOKING.test(s)) return true;
  if (!asks && /^(i|i'm|im|i've|my|we|you|you're|he|she|they)\b/.test(s)) return false; // telling, not asking
  if (/\b(are|do|did|can|have|would) (you|u)\b/.test(s) && !NOUNS.test(s)) return false;
  if (/\b(you|your)\b.*\b(favou?rite|like|love|hate|scared|afraid|feel)\b/.test(s)) return false;
  if (/\b(in|out) the (dark|cold) about\b|\bcool (name|hat|one|story|thanks)\b|\b(brain|train)storm|under the weather/.test(s)) return false;
  if (NOUNS.test(s)) return asks || s.split(" ").length <= 5 || /\b(weather|forecast)\b/.test(s);
  if (asks && SOFT.test(s) && !/\b(i|we) (was|were|am|feel)\b/.test(s)) return true;
  if (asks && OUT.test(s) && /\b(good|nice|ok|okay|fine|should (i|we)|can (i|we)|best time|is it (still )?on|be (on|off|cancelled|rained off|called off))\b/.test(s)) return true;
  if (/\b(which|what) day (is|will be|looks) (the )?(best|nicest|worst)\b/.test(s)) return true;
  if (/\bwhat (will|is) it (be )?like\b|\bwhat'?s it like (out|outside|today|tomorrow|there)\b/.test(s)) return true;
  if (asks && TIMES.test(s) && /\b(nice|lovely|looking)\b/.test(s)) return true;
  if (/^(it'?s|it is) (still |so |really |very )*(cold|hot|warm|freezing|boiling|chilly|wet)\b/.test(s)) return true;
  if (SOFT.test(s) && TIMES.test(s) && !/\b(i|i'm|you|me|my)\b/.test(s)) return true;
  return follows(s) && (!!before || !/^\W*(good )?(morning|afternoon|evening|night|night night|now|later|today)\W*$/.test(s));
}
const TIMES = new RegExp(`\\b(now|today|tonight|tomorrow|tmrw|yesterday|later|morning|afternoon|evening|night|weekend|week|overnight|lunchtime|midnight|midday|noon|${WEEKDAYS.join("|")}|\\d{1,2} ?(am|pm)|\\d{1,2}:\\d{2}|christmas|new year)\\b`);
/** "What's tomorrow like", "how's Friday looking". */
const LOOKING = new RegExp(`^(and |so |ok )?(what|how)('s| is| does)? (the )?(rest of )?(the |this |next )?(today|tonight|tomorrow|weekend|week|morning|afternoon|evening|${WEEKDAYS.join("|")})( \\w+)? ?(look|looks|looking|like|look like|looking like|shaping up)\\W*$`);
/** "When?" and "how much?", about the thing just said. */
const MORE = /^(and |so |but )*(when|what time|how much|how long|how long for|until when)\W*$/;
const CONVERT = /(-?\d{1,3}) ?(?:°|degrees|deg)? ?(c|celsius|centigrade|f|fahrenheit)? (?:in|to|into) (c|celsius|centigrade|f|fahrenheit)\b/;
const SPACE = /\b(mars|venus|mercury|jupiter|saturn|uranus|neptune|pluto|on the moon|in space)\b/;
/** Said to someone, not asked about somewhere. */
const NOT_ALONE = /^(thanks|thank|cheers|ok|okay|cool|nice|great|good|really|why|when|how|what|who|where|yes|yeah|yep|no|nope|nah|hello|hi|hey|bye|wow|omg|lol|haha|sure|sorry|same|work|school|exam|exams|busy|party|please|maybe|right|fine|sweet|perfect|brilliant|love|hate|sad|happy|bored|tired|hungry|pizza|football|help|stop|joke|story|play|ball|food|sleep|bed|home|here|there|me|you|and|true|sick|ill|sunny|again|night|morning|friend|friends|mum|dad|cat|dog)\b/i;
/** Grumbling about the weather, or loving it, isn't asking for the forecast. */
export const MOAN = /\b(weather|rain|cold|heat|snow|wind)\b.*\b(depress\w*|sad|down|miserable|rubbish|awful|horrible|crap|shit|sucks|annoying|gorgeous|lovely|beautiful)\b|\b(hate|love|sick of|fed up (of|with)) (this|the) (weather|rain|cold|heat|snow|wind)\b/;
/** They are in it now. What to do first, then who to listen to. */
const URGENT: [RegExp, string][] = [
  [/\b(there'?s|there is|we have|we'?ve got|i can see|i see|here comes) (a |the )?(tornado|twister)\b|^(?!is |are |will |could |might |any )(.* )?(tornado|twister)( is|'s)? (coming|here|outside|near)\b(?!.*\?)/, "Get inside now, to a basement or a small inside room on the lowest floor, away from windows. If you're in danger, call your emergency number."],
  [/\b(house|home|street|road|garden|kitchen|car|river) (is|'s) (flooding|flooded|under water)\b|\bwater('s| is) (coming in|getting in|rising)\b|\bthere'?s a flood\b|\b(stuck|trapped) in (a |the )?flood\b/, "Get somewhere high, and don't walk or drive through the water. If you're in danger, call your emergency number now."],
  [/\b(stuck|trapped|lost) in (a |the |this )?(snow|blizzard|storm|fog)\b/, "Stay put if you're somewhere sheltered, keep warm, and tell someone exactly where you are. If you're in danger, call your emergency number now."],
  [/\b(frozen|icy|iced over)\b.*\b(lake|pond|river|canal|sea|reservoir)\b|\b(walk|walking|skate|skating|go|step|stand) on (the )?ice\b|\bice\b.*\b(walk on|skate on|hold me|thick enough)\b/, "Stay off it. Ice on a pond, lake or river can look solid and still break. If someone falls in, call your emergency number and don't go in after them."],
  [/\b(there'?s|there is|i can hear|i can see|i hear|we have|we'?ve got) (loads of |lots of |some )?(thunder|lightning|a thunderstorm)\b|\b(bath|shower|swim\w*)\b.*\b(thunder\w*|lightning)\b|\b(thunder\w*|lightning)\b.*\b(bath|shower|swim\w*)\b/, "If you can hear thunder, get indoors and away from windows. Stay out of baths, showers and pools until half an hour after the last rumble."],
];
/** Nothing but a time: "tonight?", "on Saturday", "the next 3 days". */
const BARE = new RegExp(`^(on |at |in |for |over |the |this |next |all |tomorrow |${WEEKDAYS.join(" |")} |\\d+ |few |three |two )*(now|today|tonight|tomorrow|yesterday|later|morning|afternoon|evening|night|weekend|week|days|hours|hour|overnight|lunchtime|midnight|midday|noon|${WEEKDAYS.join("|")}|\\d{1,2} ?(am|pm)|\\d{1,2}:\\d{2}|christmas|new year)\\W*$`);
const follows = (s: string) => /^((and|or|but|ok|okay|so) )*((what|how) about|and|then)\b/.test(s) ? TIMES.test(s) || /\bday after\b/.test(s) || !!placeIn(s) : BARE.test(s) || /^(the )?day after( that)?\W*$/.test(s);

// ------------------------------------------------------------- when they mean

type Clock = { /** Which day in the lists is today. */ day: number; hour: number; date: string; /** Now, as a place in the hourly lists. */ at: number };
function clockIn(f: Forecast, now: number): Clock {
  const iso = new Date(now + f.utc_offset_seconds * 1000).toISOString(), date = iso.slice(0, 10), day = f.daily.time.indexOf(date), hour = Number(iso.slice(11, 13));
  if (day < 0) throw new Error("old forecast");
  return { day, hour, date, at: day * 24 + hour };
}
const weekday = (date: string) => new Date(`${date}T12:00Z`).getUTCDay();
const Day = (date: string) => { const d = WEEKDAYS[weekday(date)]; return d[0].toUpperCase() + d.slice(1); };
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const oclock = (h: number) => { const k = ((h % 24) + 24) % 24; return k === 0 ? "midnight" : k === 12 ? "midday" : `${k % 12}${k < 12 ? "am" : "pm"}`; };

/** "far" when it is past the end of the forecast; "old" when it is before the start. */
export function whenIn(text: string, c: Clock): When | "far" | "old" {
  const s = plain(text).toLowerCase(), t = c.day * 24, date = c.date;
  let day: number | undefined, name = "";
  const on = (n: number, called?: string) => { day = n; name = called ?? (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : `on ${Day(addDays(date, n))}`); };
  const byDate = (month: number, d: number) => {
    const year = Number(date.slice(0, 4)), at = (y: number) => Math.round((Date.UTC(y, month, d, 12) - Date.parse(`${date}T12:00Z`)) / 86_400_000);
    on(at(year) < -1 ? at(year + 1) : at(year));
  };
  const soon = s.match(/\bin (?:the next )?(?:about )?(a couple of|an?|one|two|three|four|five|six|seven|eight|nine|ten|\d{1,3}) (minute|min|hour|hr|day|week|month|year)s?\b/) ?? s.match(/\b(\d{1,2}) (day|week)s? (?:time|from now|away)\b/);
  const next = s.match(/\bnext (few|couple of|\d{1,2}|two|three|four|five|six|seven|ten) (hour|day|week)s?\b/);
  const n1 = s.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}\\b`)), n2 = s.match(new RegExp(`\\b${MONTH} (\\d{1,2})(?:st|nd|rd|th)?\\b`)), nth = s.match(/\bthe (\d{1,2})(?:st|nd|rd|th)\b/);
  const wd = WEEKDAYS.findIndex((d) => new RegExp(`\\b${d}(?:'?s)?\\b|\\b${d.slice(0, 3)}\\b`).test(d === "sunday" ? s.replace(/\bsun\b/g, "") : d === "saturday" ? s.replace(/\bsat (?!urday)(on|in|out|down)\b/g, "") : s));

  const pair = s.match(new RegExp(`\\b(today|tomorrow|${WEEKDAYS.join("|")})\\b.{0,8}?\\b(and|or|to|until|till|than|then|through|with)\\b (?:on )?(today|tomorrow|${WEEKDAYS.join("|")})\\b`));
  if (pair) {
    const n = (d: string) => (d === "today" ? 0 : d === "tomorrow" ? 1 : (WEEKDAYS.indexOf(d) - weekday(date) + 7) % 7 || 7), a = Math.min(n(pair[1]), n(pair[3])), b = Math.max(n(pair[1]), n(pair[3])), called = (k: number) => (k === 0 ? "today" : k === 1 ? "tomorrow" : Day(addDays(date, k)));
    if (b > a) return { from: a ? t + a * 24 : c.at, to: t + (b + 1) * 24, label: b === a + 1 || !/^(to|until|till|through)$/.test(pair[2]) ? `${a > 1 ? "on " : ""}${called(a)} and ${called(b)}` : `from ${called(a)} to ${called(b)}` };
  }
  const year = s.match(/\b(?:in|of) ((?:19|20)\d\d)\b/);
  if (year && Number(year[1]) !== Number(date.slice(0, 4))) return Number(year[1]) < Number(date.slice(0, 4)) ? "old" : "far";
  if (/\bright now\b|\bat the moment\b|\bcurrently\b/.test(s)) return { from: c.at, to: c.at + 1, label: "right now", now: true };
  if (/\bnext (year|month|summer|winter|spring|autumn)\b|\bin (summer|winter|spring|autumn)\b|\bnext christmas\b|\b\d+ (months|years)\b/.test(s)) return "far";
  if (/\blast (week|month|year|summer|winter|night|christmas|\w+day)\b|\b\d+ (days|weeks|years) ago\b/.test(s)) return /\blast night\b/.test(s) ? { from: t - 6, to: t + 6, label: "last night" } : "old";
  if (/\bnext hour\b/.test(s)) return { from: c.at, to: c.at + 2, label: "in the next hour" };
  if (next) {
    const n = NUMBERS[next[1]] ?? (Number(next[1]) || 3);
    if (next[2] === "hour") return { from: c.at, to: c.at + n, label: `in the next ${n} hours` };
    const days = next[2] === "week" ? n * 7 : n;
    return days > DAYS ? "far" : { from: c.at, to: t + days * 24, label: `over the next ${days} days` };
  }
  if (soon) {
    const n = NUMBERS[soon[1].replace(/^a couple of$/, "couple")] ?? Number(soon[1]), u = soon[2];
    if (u.startsWith("min")) return { from: c.at, to: c.at + Math.max(1, Math.ceil(n / 60) + 1), label: `in ${n} minutes` };
    if (u.startsWith("h")) { const h = c.at + n; return h >= t + DAYS * 24 ? "far" : { from: h, to: h + 1, label: `at ${oclock(h)}${h >= t + 24 ? h >= t + 48 ? ` on ${Day(addDays(date, Math.floor(h / 24) - c.day))}` : " tomorrow" : ""}` }; }
    if (u === "month" || u === "year") return "far";
    on(u === "week" ? n * 7 : n);
  } else if (/\bday after tomorrow\b/.test(s)) on(2);
  else if (/\b(tomorrow|tmrw|tomoz)\b/.test(s)) on(1);
  else if (/\bday before yesterday\b/.test(s)) return "old";
  else if (/\byesterday\b/.test(s)) on(-1);
  else if (/\bchristmas eve\b/.test(s)) byDate(11, 24);
  else if (/\bchristmas\b/.test(s)) byDate(11, 25);
  else if (/\bboxing day\b/.test(s)) byDate(11, 26);
  else if (/\bnew year'?s? eve\b/.test(s)) byDate(11, 31);
  else if (/\bnew year/.test(s)) byDate(0, 1);
  else if (/\bhalloween\b/.test(s)) byDate(9, 31);
  else if (n1) byDate(MONTHS.indexOf(n1[2].slice(0, 3)), Number(n1[1]));
  else if (n2) byDate(MONTHS.indexOf(n2[1].slice(0, 3)), Number(n2[2]));
  else if (nth) { const d = Number(nth[1]), m = Number(date.slice(5, 7)) - 1; byDate(d >= Number(date.slice(8)) ? m : (m + 1) % 12, d); }
  else if (/\bweekend\b/.test(s)) {
    const today = weekday(date), sat = today === 0 ? -1 : 6 - today, k = /\bnext weekend\b/.test(s) ? sat + 7 : sat;
    return { from: Math.max(c.at, t + k * 24), to: t + (k + 2) * 24, label: k > sat ? "next weekend" : "this weekend" };
  } else if (/\bnext week\b/.test(s) && wd < 0) { const mon = (8 - weekday(date)) % 7 || 7; return { from: t + mon * 24, to: t + (mon + 7) * 24, label: "next week" }; }
  else if (wd >= 0) { let n = (wd - weekday(date) + 7) % 7; if (/\bnext \w+day\b|\bnext week\b/.test(s) && n < 7 - ((weekday(date) + 6) % 7)) n += 7; on(n || (/\btoday\b/.test(s) ? 0 : 7)); }
  else if (new RegExp(`\\bin ${MONTH}\\b`).test(s)) return "far";
  else if (/\b(fortnight|two weeks)\b/.test(s)) return { from: c.at, to: t + DAYS * 24, label: "over the next nine days, which is as far as I can see" };
  else if (/\b(this|the|all|coming|rest of the) week\b|\bweek ahead\b|\bnext 7 days\b/.test(s)) return { from: c.at, to: t + 7 * 24, label: "this week" };

  const named = day !== undefined, k = day ?? 0;
  if (k < -1) return "old";
  if (k >= DAYS) return "far";
  const base = t + k * 24, part = (a: number, b: number, today: string, other: string): When => ({ from: base + a, to: base + b, label: k === 0 ? today : `${name} ${other}`.replace(/^on (\w+) /, "on $1 ") });
  const clock = s.match(/\b(?:at |around |by |about )?(\d{1,2})(?::(\d{2}))? ?(am|pm|a\.m|p\.m)\b/) ?? s.match(/\b(?:at|around|by) (\d{1,2})(?::(\d{2}))?(?! ?(degrees|percent|%|°|\d))\b/) ?? s.match(/\b(\d{1,2}):(\d{2})\b/);
  if (clock) {
    let h = Number(clock[1]);
    const half = clock[3]?.[0];
    if (h <= 24) {
      if (half) h = (h % 12) + (half === "p" ? 12 : 0);
      else if (h < 8 && !clock[2]?.startsWith("0") && h > 0 && !/^0/.test(clock[1])) h += 12; // "at 3" is the afternoon
      else if (!named && h <= 12 && h < c.hour && h + 12 > c.hour && !clock[2]) h += 12;
      let at = base + (h % 24), called = name;
      if (!named && at < c.at) { at += 24; called = "tomorrow"; }
      return { from: at, to: at + 1, label: `at ${oclock(h)}${called && called !== "today" ? ` ${called}` : ""}` };
    }
  }
  if (/\btonight\b/.test(s)) return { from: Math.max(c.hour < 5 ? c.at : t + 18, c.at), to: c.hour < 5 ? t + 7 : t + 30, label: "tonight" };
  if (/\b(overnight|in the night|at night)\b|\bnight\b/.test(s) && !/\b(good|every) night\b|\bclear night\b/.test(s)) return { from: Math.max(base + 20, named ? 0 : c.at), to: base + 30, label: named ? `${name} night`.replace("today night", "tonight") : "tonight" };
  if (/\bmorning\b/.test(s) && !/\bgood morning\b/.test(s)) return named || c.hour < 12 || /\bthis morning\b/.test(s) ? part(6, 12, "this morning", "morning") : { from: t + 30, to: t + 36, label: "tomorrow morning" };
  if (/\bafternoon\b/.test(s) && !/\bgood afternoon\b/.test(s)) return named || c.hour < 18 || /\bthis afternoon\b/.test(s) ? part(12, 18, "this afternoon", "afternoon") : { from: t + 36, to: t + 42, label: "tomorrow afternoon" };
  if (/\bevening\b/.test(s) && !/\bgood evening\b/.test(s)) return part(18, 24, "this evening", "evening");
  if (/\b(lunch\w*|midday|noon)\b/.test(s)) return part(12, 14, c.hour < 14 ? "at lunchtime" : "at lunchtime today", "lunchtime");
  if (/\bmidnight\b/.test(s)) return { from: base + 24, to: base + 25, label: named && k ? `at midnight ${name}` : "at midnight" };
  if (named) return { from: k === 0 ? c.at : base, to: base + 24, label: name };
  if (/\blater\b/.test(s)) return { from: Math.min(c.at + 1, t + 23), to: t + 24, label: "later" };
  if (/\btoday\b|\ball day\b/.test(s)) return { from: c.at, to: t + 24, label: "today" };
  if (/\bnow\b/.test(s) || /\bis(n'?t)? (it|there) (still |really |currently |actually )?(raining|snowing|sunny|foggy|misty|cloudy|windy|pouring|drizzling|hailing|wet|dry)\b/.test(s)) return { from: c.at, to: c.at + 1, label: "right now", now: true };
  return { from: c.at, to: Math.max(t + 24, c.at + 6), label: c.hour >= 18 ? "tonight" : "today", guess: true };
}

// --------------------------------------------------------------- what to say

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const deg = (v: number) => `${Math.round(v) || 0}°C`;
const an = (n: number) => `${/^(8|11$|18$)/.test(String(n)) ? "an" : "a"} ${n}`;
const wet = (code: number) => (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95, snowy = (code: number) => (code >= 71 && code <= 77) || code === 85 || code === 86, thundery = (code: number) => code >= 95;
function skyWord(code: number, dark = false): string {
  if (code === 96 || code === 99) return "thunder and hail";
  if (thundery(code)) return "thunderstorms";
  if (code === 75 || code === 86) return "heavy snow";
  if (snowy(code)) return "snow";
  if ([56, 57, 66, 67].includes(code)) return "freezing rain";
  if (code === 65 || code === 82) return "heavy rain";
  if (code >= 80) return "showers";
  if (code >= 61) return "rain";
  if (code >= 51) return "drizzle";
  if (code >= 45) return "fog";
  if (code === 3) return "cloud";
  if (code === 2) return dark ? "some cloud" : "sun and cloud";
  return dark ? "clear skies" : "sunshine";
}
const list = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);

const OFFICIAL = {
  uk: { label: "Met Office warnings", url: "https://www.metoffice.gov.uk/weather/warnings-and-advice/uk-warnings", name: "the Met Office" },
  ie: { label: "Met Éireann warnings", url: "https://www.met.ie/warnings", name: "Met Éireann" },
  us: { label: "National Weather Service alerts", url: "https://www.weather.gov/alerts", name: "the National Weather Service" },
  ca: { label: "Weather alerts for Canada", url: "https://weather.gc.ca/warnings/index_e.html", name: "Environment Canada" },
  au: { label: "Warnings for Australia", url: "https://www.bom.gov.au/australia/warnings/", name: "the Bureau of Meteorology" },
  eu: { label: "Meteoalarm warnings", url: "https://www.meteoalarm.org/", name: "Meteoalarm" },
  any: { label: "Official weather warnings", url: "https://severeweather.wmo.int/", name: "your country's official weather service" },
};
const EU = /^(AT|BE|BA|BG|HR|CY|CZ|DK|EE|FI|FR|DE|GR|HU|IS|IL|IT|LV|LT|LU|MT|MD|ME|NL|MK|NO|PL|PT|RO|RS|SK|SI|ES|SE|CH|UA)$/;
export function official(zone: string, country = "") {
  if (country) return country === "GB" ? OFFICIAL.uk : country === "IE" ? OFFICIAL.ie : country === "US" ? OFFICIAL.us : country === "CA" ? OFFICIAL.ca : country === "AU" ? OFFICIAL.au : EU.test(country) ? OFFICIAL.eu : OFFICIAL.any;
  if (/^Europe\/(London|Belfast|Jersey|Guernsey|Isle_of_Man)$/.test(zone)) return OFFICIAL.uk;
  if (zone === "Europe/Dublin") return OFFICIAL.ie;
  if (/^Australia\//.test(zone)) return OFFICIAL.au;
  if (/^Europe\/(?!Moscow|Minsk|Samara|Volgograd|Saratov|Istanbul|Kaliningrad)/.test(zone)) return OFFICIAL.eu;
  if (/^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Anchorage|Boise|Juneau|Indiana\/.*|Kentucky\/.*|North_Dakota\/.*)|Pacific\/Honolulu)$/.test(zone)) return OFFICIAL.us;
  if (/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns|Moncton|Whitehorse|Yellowknife|Iqaluit)$/.test(zone)) return OFFICIAL.ca;
  return OFFICIAL.any;
}

const FAR = `That's further than anyone can see. Ask me again a week before.`;
const LOST = "I tried to look, but I can't reach the forecast just now. I'd rather not guess.";

/** Reads the lists for a stretch of time. */
class Stretch {
  constructor(readonly f: Forecast, readonly c: Clock, readonly w: When) {}
  get gone() { return this.w.to <= this.c.at; }
  get one() { return this.w.to - this.w.from <= 1; }
  get is() { return this.gone ? "was" : this.w.now ? "is" : "will be"; }
  list(k: Exclude<keyof Forecast["hourly"], "time">): number[] { return this.f.hourly[k].slice(this.w.from, this.w.to).filter((v): v is number => v !== null); }
  max(k: Exclude<keyof Forecast["hourly"], "time">) { return Math.max(...this.list(k)); }
  min(k: Exclude<keyof Forecast["hourly"], "time">) { return Math.min(...this.list(k)); }
  sum(k: Exclude<keyof Forecast["hourly"], "time">) { return this.list(k).reduce((a, b) => a + b, 0); }
  avg(k: Exclude<keyof Forecast["hourly"], "time">) { return this.sum(k) / Math.max(1, this.list(k).length); }
  at(k: Exclude<keyof Forecast["hourly"], "time">, i: number) { return this.f.hourly[k][i] ?? 0; }
  dark(i: number) { const d = Math.floor(i / 24), h = i % 24; return h < Number(this.f.daily.sunrise[d]?.slice(11, 13)) || h > Number(this.f.daily.sunset[d]?.slice(11, 13)); }
  /** The first run of hours where this is true, as "around 3pm" or "from 3pm to 6pm". */
  spell(test: (i: number) => boolean, from = this.w.from, to = this.w.to): { a: number; b: number } | null {
    for (let a = from; a < to; a++) if (test(a)) { let b = a + 1; while (b < to && test(b)) b++; return { a, b }; }
    return null;
  }
  hour(i: number) { const n = Math.floor(i / 24) - this.c.day; const h = oclock(i); return n === 0 || (this.w.to - this.w.from <= 24 && this.w.label !== "today" && i >= this.w.from && i < this.w.to) ? h : n === 1 ? `${h} tomorrow` : `${h} on ${Day(this.f.daily.time[this.c.day + n] ?? addDays(this.c.date, n))}`; }
  /** Only the hours people are up and about, when it is a whole day. */
  awake() { const d = Math.floor((this.w.to - 1) / 24) * 24, from = Math.max(this.w.from, d + 8), to = Math.min(this.w.to, d + 21); return this.w.to - this.w.from <= 24 && to - from >= 2 ? new Stretch(this.f, this.c, { ...this.w, from, to }) : this; }
  days() { const out = []; for (let d = Math.floor(this.w.from / 24); d < Math.ceil(this.w.to / 24) && d < this.f.daily.time.length; d++) out.push(d); return out; }
  name(d: number) { const n = d - this.c.day; return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : Day(this.f.daily.time[d]); }
  daily(k: "temperature_2m_max" | "temperature_2m_min" | "precipitation_sum" | "precipitation_probability_max" | "sunshine_duration" | "wind_gusts_10m_max" | "wind_speed_10m_max" | "weather_code" | "snowfall_sum" | "uv_index_max", d: number) { return this.f.daily[k][d] ?? 0; }
  /** The most telling thing in the stretch: falling weather beats dry. */
  code() { const codes = this.list("weather_code"); return this.one ? codes[0] ?? 0 : worst(codes); }
}
/** Rain for one hour in twenty isn't a rainy day, but thunder is always worth saying. */
function worst(codes: number[]): number {
  const n = (t: (c: number) => boolean) => codes.filter(t).length, need = Math.max(1, codes.length / 8), most = (t: (c: number) => boolean) => Math.max(...codes.filter(t));
  if (n(thundery)) return most(thundery);
  if (n(snowy)) return most(snowy);
  if (n(wet) >= need) return most(wet);
  if (n((c) => c === 45 || c === 48) >= codes.length / 3) return 45;
  const s = [...codes].filter((c) => c <= 3).sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 3;
}

/** Winds in the units people there use. */
const windIn = (f: Forecast, country?: string) => {
  const o = official(f.timezone, country), mph = o === OFFICIAL.uk || o === OFFICIAL.us;
  return (kmh: number) => (mph ? `${Math.round(kmh / 1.609)}mph` : `${Math.round(kmh)}km/h`);
};
const windWord = (kmh: number) => (kmh < 6 ? "calm" : kmh < 20 ? "a bit breezy" : kmh < 39 ? "breezy" : kmh < 62 ? "windy" : kmh < 89 ? "very windy, a gale" : "a severe storm wind");
const FROM = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

const RAINY = 50;
const rains = (x: Stretch) => (i: number) => (x.f.hourly.precipitation_probability[i] ?? (x.at("precipitation", i) > 0 ? 100 : 0)) >= RAINY && x.at("precipitation", i) >= 0.1;

/** Weather that can hurt people, in the stretch they asked about. */
function nasty(x: Stretch): string | null {
  if (x.gone) return null;
  const codes = x.list("weather_code");
  if (codes.some(thundery)) return "thunderstorms";
  if (x.max("wind_gusts_10m") >= 80) return "very strong gusts";
  if (codes.some((c) => [56, 57, 66, 67].includes(c))) return "freezing rain";
  if (x.max("apparent_temperature") >= 38) return "dangerous heat";
  if (x.min("apparent_temperature") <= -20) return "dangerous cold";
  if (x.sum("snowfall") >= 15) return "a lot of snow";
  if (x.sum("precipitation") >= 50 && x.w.to - x.w.from <= 48) return "a lot of rain";
  return null;
}

function answer(topic: Topic, words: string, x: Stretch, town: Town): string {
  const { f, c, w } = x, s = words, L = w.label, L1 = cap(L), It = /^(at|in|over) /.test(L) ? `${L1} it` : cap(L.replace(/^on /, "")), wind = windIn(f, town.country), now = f.current, cold = x.min("apparent_temperature");
  const awake = x.awake(), chilly = awake.min("apparent_temperature"), toasty = awake.max("apparent_temperature");
  const chance = x.list("precipitation_probability").length ? x.max("precipitation_probability") : x.sum("precipitation") > 0 ? 80 : 0, raining = wet(now.weather_code ?? 0) || ((now.precipitation ?? 0) > 0 && !snowy(now.weather_code ?? 0)), snowing = snowy(now.weather_code ?? 0);
  const today = w.now || w.guess || L === "today", end = f.hourly.time.length, long = x.days().length > 2, fah = /\bfahrenheit\b|°f\b|\bin f\b/.test(s);
  const T = (v: number) => (fah ? `${Math.round(v * 1.8 + 32)}°F` : deg(v)), span = (a: number, b: number) => (Math.round(a) === Math.round(b) ? T(a) : `${T(a)} to ${T(b)}`);
  const usual = (d: number) => `${skyWord(worst(f.hourly.weather_code.slice(Math.max(d * 24 + 7, d === c.day ? Math.min(c.at, d * 24 + 22) : 0), d * 24 + 22).filter((v): v is number => v !== null)))}, ${T(x.daily("temperature_2m_min", d))} to ${T(x.daily("temperature_2m_max", d))}`;

  switch (topic) {
    case "rain": case "umbrella": {
      const brolly = topic === "umbrella", wantsDry = /\b(dry|drier)\b/.test(s) && !/\b(rain|wet)\b/.test(s);
      if (/\b(stop|end|ease|clear up|finish|dry up)\w*/.test(s) && !x.gone) {
        if (!raining && w.guess) return `It isn't raining in ${town.name} right now.`;
        const dry = x.spell((i) => !rains(x)(i) && !rains(x)(i + 1), c.at + 1, end - 1);
        return dry ? `It should ease off around ${x.hour(dry.a)}.` : "Not for as far as I can see. Sorry.";
      }
      if (/\b(when|next|(what|which) day)\b/.test(s) && w.guess) {
        if (wantsDry) { const d = x.spell((i) => [0, 1, 2].every((k) => !rains(x)(i + k)), c.at, end - 3); return d ? (d.a <= c.at ? "It looks dry right now." : `The next dry spell looks like ${x.hour(d.a)}.`) : "I can't see a dry spell yet."; }
        if (raining) { const dry = x.spell((i) => !rains(x)(i) && !rains(x)(i + 1), c.at + 1, end - 1); return `Now! It's raining already${dry ? `. It should ease off around ${x.hour(dry.a)}` : ""}.`; }
        const next = x.spell(rains(x), c.at + 1, end);
        return next ? `The next proper rain looks like ${x.hour(next.a)}. ${x.at("precipitation_probability", next.a)}% chance.` : `None that I can see for the next ${Math.floor((end - c.at) / 24)} days.`;
      }
      const mm = x.sum("precipitation");
      if (x.gone) return mm >= 0.2 ? `${/\bhow much\b/.test(s) ? "It" : "Yes, it"} rained ${L}: about ${mm < 1 ? "a millimetre or less" : `${Math.round(mm)}mm`}.` : `No, it stayed dry ${L}.`;
      if (/\bhow much\b/.test(s)) return mm < 0.2 ? `Hardly any ${L}, if it rains at all.` : `About ${mm < 1 ? "1mm" : `${Math.round(mm)}mm`} ${L}${mm >= 20 ? ". That's a lot" : mm < 3 ? ". Not much" : ""}.`;
      if (/\bhow long\b/.test(s) && !raining) { const run = x.spell(rains(x)); return run ? `From ${x.hour(run.a)} to ${oclock(run.b)}${w.guess ? "" : ` ${L}`}, by the look of it.` : `I can't see any proper rain ${L}.`; }
      if (raining && today) {
        const dry = x.spell((i) => !rains(x)(i) && !rains(x)(i + 1), c.at + 1, end - 1);
        return `${brolly ? "Yes, take it. It's" : wantsDry ? "No, it's" : "Yes, it's"} raining in ${town.name} right now${dry ? `. It should ease off around ${x.hour(dry.a)}` : ""}.`;
      }
      if (snowing && today) return `${brolly ? "It's snowing, so a hood might beat an umbrella." : `It's snowing in ${town.name}, not raining.`}`;
      if (w.now) return `${wantsDry ? "Yes, it's dry" : "No, it's dry"} in ${town.name} right now.`;
      if (long && !brolly) {
        const days = x.days().filter((d) => x.daily("precipitation_probability_max", d) >= RAINY && x.daily("precipitation_sum", d) >= 0.5);
        return !days.length ? `${L1} looks mostly dry.` : days.length === x.days().length ? `Rain is likely every day ${L}.` : `Rain is likely ${days.length > 4 ? `on ${days.length} of the ${x.days().length} days ${L}` : list(days.map((d) => (d - c.day < 2 ? x.name(d) : `on ${x.name(d)}`)))}.`;
      }
      const run = x.spell(rains(x)), peak = x.f.hourly.precipitation_probability.slice(w.from, w.to).indexOf(chance) + w.from;
      const likely = run && !x.one ? `most likely ${run.b - run.a > 1 ? (run.a === w.from && run.b === w.to ? "all the way through" : `from ${x.hour(run.a)} to ${oclock(run.b)}`) : `around ${x.hour(run.a)}`}` : "";
      if (snowy(x.code())) return `It looks more like snow than rain ${L}. ${chance}% chance.`;
      if (chance >= RAINY) return `${wantsDry ? "Probably not. Rain is" : brolly ? "Yes, take one. Rain is" : "Yes, rain is"} ${likely || "likely"}${likely && w.guess ? "" : ` ${L}`}. ${chance}% chance.`;
      if (chance >= 20) return `${brolly ? "A small one, to be safe." : "Maybe."} There's ${an(chance)}% chance ${L}${x.one ? "" : `, highest around ${x.hour(peak)}`}.`;
      return `${wantsDry ? "Yes, it looks dry" : brolly ? "No, leave it at home. It looks dry" : "No, it looks dry"} ${L}. ${chance ? `Only ${an(chance)}% chance of rain.` : "No rain in the forecast at all."}`;
    }
    case "snow": {
      const snow = x.sum("snowfall");
      if (x.gone) return snow >= 0.1 ? `Yes, about ${snow < 1 ? "a dusting" : `${Math.round(snow)}cm`} ${L}.` : `No snow ${L}.`;
      if (snowing && (today || w.now)) return `Yes! It's snowing in ${town.name} right now, and it's ${T(now.temperature_2m ?? 0)}.`;
      if (w.now) return `No snow in ${town.name} right now. It's ${T(now.temperature_2m ?? 0)}.`;
      const t = now.temperature_2m ?? 0;
      if (/\b(melt|thaw)\w*/.test(s)) { const warm = x.spell((i) => x.at("temperature_2m", i) >= 2, c.at, end); return t >= 2 ? `It's ${T(t)} in ${town.name}, so any snow should be melting now.` : warm ? `It should start around ${x.hour(warm.a)}, when it gets above freezing.` : "Not for as far as I can see. It stays too cold."; }
      if (/\bcold enough\b/.test(s)) return `${t <= 2 ? "Yes, just about" : "Not right now"}. It's ${T(t)}, and snow usually needs about 2°C or less.`;
      if (/\b(settle|stick|lie)\b/.test(s)) { const i = x.spell((k) => x.at("snowfall", k) >= 0.1, c.at, end)?.a; if (i !== undefined) return x.at("temperature_2m", i) <= 1 ? `It might. The next snow is ${x.hour(i)}, at ${T(x.at("temperature_2m", i))}.` : `Probably not. The next snow is ${x.hour(i)}, but it's ${T(x.at("temperature_2m", i))}.`; }
      if (/\bhow (much|deep)\b/.test(s) && snow >= 0.1) return `${snow < 1 ? "Just a dusting" : `About ${Math.round(snow)}cm`} ${L}.`;
      if (snow >= 0.1) { const run = x.spell((i) => x.at("snowfall", i) > 0); return `Yes, snow's in the forecast ${L}: ${snow < 1 ? "just a dusting" : `about ${Math.round(snow)}cm`}${run && !x.one ? `, starting around ${x.hour(run.a)}` : ""}.`; }
      const next = x.spell((i) => x.at("snowfall", i) >= 0.1, c.at, end);
      if (w.guess) return next ? `Not ${L}. The next snow I can see is ${x.hour(next.a)}.` : `No snow that I can see for the next ${Math.floor((end - c.at) / 24)} days. I've got boots ready anyway.`;
      return `No snow in the forecast ${L}. The coldest it gets is ${T(x.min("temperature_2m"))}.`;
    }
    case "ice": {
      const low = w.now ? now.temperature_2m ?? 0 : x.min("temperature_2m"), icy = x.list("weather_code").some((k) => [56, 57, 66, 67].includes(k));
      const range: When = w.guess ? { ...w, to: Math.max(w.to, (c.day + 1) * 24 + 9), label: "overnight" } : w, coldest = w.guess ? Math.min(...f.hourly.temperature_2m.slice(range.from, range.to).filter((v): v is number => v !== null)) : low;
      if (icy) return `Yes, there's freezing rain in the forecast ${L}. Paths and roads could be very slippery.`;
      if (coldest <= 0) return `It could be. It gets down to ${T(coldest)} ${range.label}, so watch for ice on paths and roads.`;
      if (coldest <= 3) return `There could be a touch of frost ${range.label}. It gets down to ${T(coldest)}, and the ground can be colder.`;
      return `It doesn't look like it. The lowest is ${T(coldest)} ${range.label}.`;
    }
    case "storm": {
      const hail = /\bhail/.test(s), run = x.spell((i) => (hail ? [96, 99].includes(x.at("weather_code", i)) : thundery(x.at("weather_code", i)))), gust = x.max("wind_gusts_10m");
      if (x.gone) return run ? `Yes, there was thunder about ${L}.` : `No thunder ${L}.`;
      if (run) return `Yes, ${hail ? "hail" : "thunder"} is possible ${w.now ? "right now" : x.one ? L : `around ${x.hour(run.a)}`}. If you hear thunder, go indoors.`;
      if (!hail && gust >= 70 && !/\bthunder|lightning/.test(s)) return `No thunder in the forecast ${L}, but it's very windy. Gusts of ${wind(gust)}.`;
      const next = w.guess && !hail ? x.spell((i) => thundery(x.at("weather_code", i)) || x.at("wind_gusts_10m", i) >= 80, c.at, end) : null;
      if (next) return `Not ${L}. There could be ${thundery(x.at("weather_code", next.a)) ? "thunder" : "very strong wind"} around ${x.hour(next.a)}.`;
      return `No ${hail ? "hail" : "thunder"} in the forecast ${L}.${hail ? " It's hard to forecast, though." : ""}`;
    }
    case "fog": {
      const run = x.spell((i) => [45, 48].includes(x.at("weather_code", i)) || (f.hourly.visibility[i] ?? 99999) < 1000);
      if (x.gone) return run ? `Yes, it was foggy ${L}.` : `No fog ${L}.`;
      if (/\bvisibility|how far can\b/.test(s) && !run) { const v = x.min("visibility"); return Number.isFinite(v) ? `You should be able to see about ${v >= 1000 ? `${Math.round(v / 1000)}km` : `${Math.round(v / 50) * 50}m`} ${L}.` : `No fog in the forecast ${L}.`; }
      return run ? `Yes, fog is in the forecast ${x.one || w.now ? L : `${L}, around ${x.hour(run.a)}`}.` : `No fog in the forecast ${L}.`;
    }
    case "temp": {
      if (/\binside\b/.test(s)) return `I can't feel what it's like inside. Outside it's ${T(now.temperature_2m ?? 0)}.`;
      if (/\bheat ?wave/.test(s)) { const ds = Array.from({ length: 10 }, (_, i) => c.day + i), hot = ds.filter((d) => x.daily("temperature_2m_max", d) >= 27), top = ds.reduce((a, b) => (x.daily("temperature_2m_max", b) > x.daily("temperature_2m_max", a) ? b : a)); return `${hot.length >= 3 ? "It could be" : "Not that I can see"}. The warmest it gets in the next ten days is ${T(x.daily("temperature_2m_max", top))} ${dayAt(x, top)}.`; }
      if (/^(the )?(overnight |today'?s |tonight'?s )?(low|high)\b/.test(s)) { const low = /\blow\b/.test(s); return `The ${low ? "lowest" : "highest"} is ${T(low ? x.min("temperature_2m") : x.max("temperature_2m"))} ${/overnight/.test(s) ? "overnight" : L}.`; }
      if (/\b(than|compared|warmer|colder|hotter|cooler)\b/.test(s)) {
        const other = /\bthan yesterday\b|\byesterday\b/.test(s) ? -1 : 0, mine = Math.floor(w.from / 24) - c.day, a = mine === other ? (other === 0 ? 1 : 0) : mine, d = x.daily("temperature_2m_max", c.day + a) - x.daily("temperature_2m_max", c.day + other), who = [x.name(c.day + a), x.name(c.day + other)];
        const verb = a < 0 ? "was" : a > 0 ? "will be" : "is";
        return Math.abs(d) < 1 ? `About the same. ${cap(who[0])} ${verb} ${T(x.daily("temperature_2m_max", c.day + a))} at its warmest, and so ${other < 0 ? "was" : "is"} ${who[1]}.` : `${cap(who[0])} ${verb} ${d > 0 ? "warmer" : "colder"} than ${who[1]}: ${T(x.daily("temperature_2m_max", c.day + a))} instead of ${T(x.daily("temperature_2m_max", c.day + other))}.`;
      }
      if (w.now || (w.guess && !/\bwill|going to|gonna|get\b/.test(s))) {
        const t = now.temperature_2m ?? 0, feels = now.apparent_temperature ?? t, yes = /\b(hot|boiling)\b/.test(s) ? feels >= 25 : /\bwarm\b/.test(s) ? feels >= 17 : /\b(cold|chilly)\b/.test(s) ? feels <= 9 : /\bfreezing\b/.test(s) ? t <= 0 : /\bcool\b/.test(s) ? feels <= 16 : null;
        return `${yes === null || /\bhow\b/.test(s) ? "" : yes ? "Yes. " : "Not really. "}It's ${T(t)} in ${town.name}${Math.abs(feels - t) >= 2 ? `, and feels like ${T(feels)}` : ""}.`;
      }
      if (long) { const ds = x.days(), hi = ds.reduce((a, b) => (x.daily("temperature_2m_max", b) > x.daily("temperature_2m_max", a) ? b : a)), lo = ds.reduce((a, b) => (x.daily("temperature_2m_min", b) < x.daily("temperature_2m_min", a) ? b : a)); return `Between ${T(x.daily("temperature_2m_min", lo))} and ${T(x.daily("temperature_2m_max", hi))} ${L}. Warmest ${dayAt(x, hi)}, coldest ${dayAt(x, lo)}.`; }
      const feels = x.one ? x.at("apparent_temperature", w.from) : null, t = x.one ? x.at("temperature_2m", w.from) : 0;
      return x.one ? `${It} ${x.gone ? "was" : "should be"} ${T(t)}${feels !== null && Math.abs(feels - t) >= 2 ? `, feeling like ${T(feels)}` : ""}.` : `${It} ${x.is} ${span(x.min("temperature_2m"), x.max("temperature_2m"))}${cold < x.min("temperature_2m") - 3 ? `, and it could feel like ${T(cold)}` : ""}.`;
    }
    case "wind": {
      const speed = w.now || w.guess ? now.wind_speed_10m ?? 0 : x.max("wind_speed_10m"), gust = w.now ? now.wind_gusts_10m ?? speed : x.max("wind_gusts_10m"), from = FROM[Math.round((w.now || w.guess ? now.wind_direction_10m ?? 0 : x.at("wind_direction_10m", Math.floor((w.from + w.to) / 2))) / 45) % 8];
      if (/\b(direction|which way|where.*from)\b/.test(s)) return `It ${x.gone ? "came" : "comes"} from the ${from} ${L}, at about ${wind(speed)}.`;
      if (w.guess || w.now) return `It's ${windWord(speed)} in ${town.name}: ${wind(speed)} from the ${from}${gust > speed + 15 ? `. Gusts ${w.now ? "are" : "reach"} ${wind(gust)}${w.now ? "" : ` ${L}`}` : ""}.`;
      return `${It} ${x.is} ${windWord(speed)}: up to ${wind(speed)}${gust > speed + 10 ? `, with gusts of ${wind(gust)}` : ""}.`;
    }
    case "sunrise": case "sunset": case "daylight": {
      const at = (k: "sunrise" | "sunset", d: number) => f.daily[k][d] ?? "", t = (iso: string) => { const h = Number(iso.slice(11, 13)), m = iso.slice(14, 16); return `${h % 12 || 12}:${m}${h < 12 ? "am" : "pm"}`; };
      let d = Math.floor(w.from / 24);
      const up = at("sunrise", d), down = at("sunset", d), light = (Date.parse(`${down}Z`) - Date.parse(`${up}Z`)) / 60_000;
      if (!up || !down || !(light > 0) || light >= 1439) return `The sun does something odd that far north or south. It might not rise or set at all ${L}.`;
      if (topic === "daylight") return `${cap(x.name(d))} has ${Math.floor(light / 60)} hours and ${Math.round(light % 60)} minutes of daylight.`;
      if (/\bis it (still |already )?(dark|light)\b/.test(s) && today) { const dark = x.dark(c.at); return `${dark === /dark/.test(s) ? "Yes" : "No"}, it's ${dark ? "dark" : "light"} in ${town.name}. The sun ${dark ? "comes up" : "goes down"} at ${t(dark ? at("sunrise", c.hour > 12 ? d + 1 : d) : down)}.`; }
      const k = topic, gone = new Date(Date.parse(`${at(k, d)}Z`)).getUTCHours() * 60 + Number(at(k, d).slice(14, 16)) < c.hour * 60 && d === c.day;
      if (gone && w.guess) { d++; return `The sun ${k === "sunrise" ? "came up" : "went down"} at ${t(at(k, d - 1))} today. Tomorrow it's ${t(at(k, d))}.`; }
      return `The sun ${k === "sunrise" ? (gone || x.gone ? "came up" : "comes up") : gone || x.gone ? "went down" : "goes down"} at ${t(at(k, d))} ${x.name(d) === Day(f.daily.time[d]) ? `on ${x.name(d)}` : x.name(d)}.${k === "sunset" && !gone && !x.gone ? " It's properly dark about half an hour later." : ""}`;
    }
    case "sun": case "cloud": {
      if (w.now || (w.guess && !/\bwill|going to|when\b/.test(s))) {
        const dark = x.dark(c.at), cover = now.cloud_cover ?? 0;
        if (dark) return `The sun's gone down in ${town.name}. The sky is ${cover < 30 ? "clear" : cover < 70 ? "partly cloudy" : "cloudy"}.`;
        return `${topic === "sun" ? (cover < 40 ? "Yes. " : "Not much. ") : cover >= 60 ? "Yes. " : "Not much. "}About ${Math.round(cover / 10) * 10}% of the sky is cloud in ${town.name}, and it's ${T(now.temperature_2m ?? 0)}.`;
      }
      if (x.w.guess && /\bwhen|(what|which) day\b/.test(s)) { const run = x.spell((i) => x.at("cloud_cover", i) < 40 && !x.dark(i) && x.at("weather_code", i) <= 3, c.at, end); return run ? `The next proper sun looks like ${x.hour(run.a)}.` : "I can't see any proper sun coming yet. I'll keep looking."; }
      const ds = x.days(), h = (d: number) => Math.round(x.daily("sunshine_duration", d) / 3600);
      if (ds.length > 1 && w.to - w.from > 24) return `Hours of sun: ${list(ds.slice(0, 5).map((d) => `${x.name(d)} ${h(d)}`))}.`;
      if (w.to - w.from >= 24) return h(ds[0]) < 1 ? `Hardly any sun ${L}. Mostly cloud.` : `About ${h(ds[0])} hour${h(ds[0]) === 1 ? "" : "s"} of sun ${L}.`;
      const cover = x.avg("cloud_cover");
      return `${L1}, the sky ${x.is} ${cover < 30 ? "mostly clear" : cover < 70 ? "partly cloudy" : "mostly cloudy"}.`;
    }
    case "stars": {
      const day = w.guess || w.now ? c.day : Math.floor(w.from / 24), from = w.guess && c.hour < 5 ? c.at : Math.max(day * 24 + 20, c.at), night = new Stretch(f, c, { from, to: Math.max(from + 1, w.guess && c.hour < 5 ? c.day * 24 + 6 : day * 24 + 29), label: L }), cover = night.avg("cloud_cover"), run = night.spell((i) => x.at("cloud_cover", i) < 30), n = day === c.day ? "tonight" : `${x.name(day)} night`;
      return cover < 30 ? `Yes, it looks clear ${n}. Wrap up, it gets down to ${T(night.min("temperature_2m"))}.` : run ? `Maybe. The best gap in the clouds ${n} is around ${oclock(run.a)}.` : `Probably not. It looks cloudy ${n}.`;
    }
    case "rainbow": {
      const run = x.spell((i) => !x.dark(i) && x.at("precipitation", i) > 0 && x.at("cloud_cover", i) < 85);
      return run ? `There's a chance around ${x.hour(run.a)}. You need rain and sun together, so stand with the sun behind you.` : `Not likely ${L}. You need rain and sun at the same time.`;
    }
    case "humid": {
      const h = Math.round(w.now || w.guess ? now.relative_humidity_2m ?? 0 : x.avg("relative_humidity_2m")), sticky = (w.now || w.guess ? now.temperature_2m ?? 0 : x.max("temperature_2m")) >= 22 && h >= 65;
      return `The humidity ${x.gone ? "was" : "is"} ${h}% ${w.guess ? `in ${town.name}` : L}${sticky ? ", so it feels sticky" : ""}.`;
    }
    case "uv": {
      const d = Math.floor(w.from / 24), uv = Math.round(x.w.to - x.w.from >= 20 ? x.daily("uv_index_max", d) : x.max("uv_index"));
      return uv < 1 ? `The UV is 0 ${L}, so no sun cream needed.` : `The UV reaches ${uv} ${L}. ${uv < 3 ? "That's low, so you don't need sun cream for it." : uv < 6 ? "Wear sun cream." : uv < 8 ? "That's high. Sun cream, a hat, and shade around midday." : "That's very high. Sun cream, cover up, and stay out of the midday sun."}`;
    }
    case "wear": {
      const need = chance >= 40 && !snowy(x.code()), feels = w.now ? now.apparent_temperature ?? cold : chilly, day = w.now ? feels : toasty;
      const asked = s.match(/\b(coat|jacket|jumper|gloves|scarf|hat|shorts|t-?shirt|wellies|boots|sandals)\b/)?.[1], top = feels <= 0 ? "a big coat, a hat and gloves" : feels <= 8 ? "a warm coat" : feels <= 14 ? "a jumper and a light coat" : feels <= 19 ? "a light jumper" : "something light";
      const yes = !asked ? "" : /coat|jacket/.test(asked) ? (feels <= 14 || need ? "Yes. " : "No need. ") : asked === "jumper" ? (feels <= 19 ? "Yes. " : "No need. ") : /gloves|scarf|hat/.test(asked) ? (feels <= 4 ? "Yes. " : "You'd manage without. ") : /wellies|boots/.test(asked) ? (need || snowy(x.code()) ? "Yes. " : "No need. ") : day >= 20 ? "Yes. " : "I wouldn't. ";
      return `${yes}It ${x.gone ? "felt" : "feels"} like ${span(feels, day)} ${L}${need ? `, with ${an(chance)}% chance of rain` : ""}.${asked ? "" : ` I'd wear ${top}${need ? ", and something waterproof" : ""}.`}`;
    }
    case "washing": {
      const good = (i: number) => !x.dark(i) && (f.hourly.precipitation_probability[i] ?? 0) < 25 && x.at("relative_humidity_2m", i) < 88, from = w.guess ? c.at : w.from, to = w.guess ? (c.day + 2) * 24 : w.to;
      let best: { a: number; b: number } | null = null;
      for (let at = from; at < to; ) { const run = x.spell(good, at, to); if (!run) break; if (!best || run.b - run.a > best.b - best.a) best = run; at = run.b; }
      return best && best.b - best.a >= 3 ? `The best time looks like ${x.hour(best.a)} to ${oclock(best.b)}. It should stay dry.` : `I'd dry it indoors. I can't see a good dry spell ${w.guess ? "today or tomorrow" : L}.`;
    }
    case "outside": {
      const why = [...(chance >= RAINY ? [`${an(chance)}% chance of rain`] : []), ...(x.max("wind_gusts_10m") >= 50 ? [`gusts of ${wind(x.max("wind_gusts_10m"))}`] : []), ...(toasty <= 1 ? [`it only feels like ${T(toasty)}`] : []), ...(toasty >= 30 ? [`it feels like ${T(toasty)}`] : [])];
      if (/\bwater(ing)? (the|my)\b/.test(s)) return chance >= RAINY ? `No need. Rain is likely ${L}, ${chance}% chance.` : `Yes, if it looks thirsty. ${chance ? `Only ${an(chance)}% chance of` : "No"} rain ${L}.`;
      const fixture = /\b(match|game|football|cricket|tennis|golf)\b.*\b(on|off|cancelled|postponed)\b/.test(s) ? "I can't see fixtures, only the weather. " : "", gust = x.max("wind_gusts_10m");
      if (/\bdrone\b/.test(s)) return `Gusts reach ${wind(gust)} ${L}${chance >= 20 ? `, with ${an(chance)}% chance of rain` : ""}. Check what your drone can take, and the rules where you are.`;
      if (/\bkite\b/.test(s)) return `${gust >= 55 ? "Too gusty for a kite" : x.max("wind_speed_10m") < 11 ? "There's not much wind to lift it" : "Good wind for a kite"} ${L}: up to ${wind(x.max("wind_speed_10m"))}, gusts of ${wind(gust)}${chance >= RAINY ? `. ${cap(an(chance))}% chance of rain, though` : ""}.`;
      if (/\b(best|good) time\b|^when\b|\bwhen should\b/.test(s)) {
        const ok = (i: number) => !x.dark(i) && (f.hourly.precipitation_probability[i] ?? 0) < 30 && x.at("wind_gusts_10m", i) < 50 && x.at("precipitation", i) < 0.1;
        let best: { a: number; b: number } | null = null, warm = -99;
        for (const [a, b] of w.guess ? [[c.at, (c.day + 1) * 24], [(c.day + 1) * 24, (c.day + 2) * 24]] : [[Math.max(w.from, c.at), w.to]]) if (!best) for (let i = a; i < b; i++) if (ok(i) && x.at("apparent_temperature", i) > warm) { warm = x.at("apparent_temperature", i); best = { a: i, b: i + 1 }; }
        return best ? `Around ${x.hour(best.a)} looks best: dry, light, and it feels like ${T(warm)}.` : `I can't see a dry, light spell ${w.guess ? "today or tomorrow" : L}.`;
      }
      const beach = /\b(beach|swim|swimming|picnic|bbq|barbecue|barbie)\b/.test(s);
      if (/\b(drive|driving|travel|fly|sail|sailing)\b/.test(s)) return `${L1}: ${skyWord(x.code())}, gusts up to ${wind(x.max("wind_gusts_10m"))}, ${span(x.min("temperature_2m"), x.max("temperature_2m"))}. Check for official warnings before you set off.`;
      if (why.length) return `${fixture}Not the best weather for it ${L}: ${list(why)}.`;
      if (beach && toasty < 18) return `It looks dry ${L}, but it only feels like ${T(toasty)}. A flask might help.`;
      return `${fixture}It looks good for it ${L}: ${skyWord(x.code(), w.to - w.from < 13 && x.dark(w.from))}, ${span(awake.min("temperature_2m"), awake.max("temperature_2m"))}${chance >= 20 ? `, ${chance}% chance of rain` : ", and probably dry"}.`;
    }
    case "most": {
      const whole = w.guess || x.days().length < 2, ds = whole ? Array.from({ length: 7 }, (_, i) => c.day + i) : x.days(), over = whole ? "over the next week" : L;
      const by = /hot|warm/.test(s) ? "temperature_2m_max" : /cold/.test(s) ? "temperature_2m_min" : /wet|worst/.test(s) ? "precipitation_sum" : /windi/.test(s) ? "wind_gusts_10m_max" : /sunni/.test(s) ? "sunshine_duration" : null;
      if (by) {
        const least = by === "temperature_2m_min", d = ds.reduce((a, b) => ((x.daily(by, b) - x.daily(by, a)) * (least ? -1 : 1) > 0 ? b : a)), v = x.daily(by, d), word = s.match(/\b(hottest|warmest|coldest|wettest|worst|windiest|sunniest)\b/)![1];
        if (by === "precipitation_sum" && v < 0.5) return `None of them look wet ${over}.`;
        return `${cap(x.name(d))} looks ${word} ${over}: ${by === "precipitation_sum" ? `about ${Math.round(v) || 1}mm of rain` : by === "wind_gusts_10m_max" ? `gusts of ${wind(v)}` : by === "sunshine_duration" ? `about ${Math.round(v / 3600)} hours of sun` : T(v)}.`;
      }
      const score = (d: number) => x.daily("sunshine_duration", d) / 3600 - x.daily("precipitation_probability_max", d) / 12 - Math.max(0, x.daily("wind_gusts_10m_max", d) - 45) / 8 - Math.abs(21 - x.daily("temperature_2m_max", d)) / 4, d = ds.reduce((a, b) => (score(b) > score(a) ? b : a));
      return `I'd pick ${x.name(d)}: ${usual(d)}, with ${an(x.daily("precipitation_probability_max", d))}% chance of rain.`;
    }
    default: {
      if (today && !/ and /.test(L)) {
        const code = now.weather_code ?? 0, t = now.temperature_2m ?? 0, dark = x.dark(c.at), later = !w.now && !wet(code) && !snowy(code) ? x.spell(rains(x)) : null;
        return `${cap(skyWord(code, dark))} in ${town.name}, and it's ${T(t)}${Math.abs((now.apparent_temperature ?? t) - t) >= 3 ? `, feeling like ${T(now.apparent_temperature ?? t)}` : ""}.${later ? ` Rain is likely around ${x.hour(later.a)}.` : w.now ? "" : ` ${cap(x.name(c.day + 1))}: ${usual(c.day + 1)}.`}`;
      }
      const ds = x.days();
      if (long) {
        const n = ds.filter((d) => x.daily("precipitation_probability_max", d) >= RAINY && x.daily("precipitation_sum", d) >= 0.5), hi = ds.reduce((a, b) => (x.daily("temperature_2m_max", b) > x.daily("temperature_2m_max", a) ? b : a)), lo = ds.reduce((a, b) => (x.daily("temperature_2m_min", b) < x.daily("temperature_2m_min", a) ? b : a));
        return `${L1} in ${town.name}: ${n.length ? `rain likely ${n.length > 3 ? `on ${n.length} of ${ds.length} days` : list(n.map((d) => x.name(d)))}` : "mostly dry"}. Warmest ${dayAt(x, hi)} at ${T(x.daily("temperature_2m_max", hi))}, coldest ${dayAt(x, lo)} at ${T(x.daily("temperature_2m_min", lo))}.`;
      }
      if (ds.length === 2 && (w.to - w.from > 24 || / and /.test(L))) return `${ds.map((d) => `${cap(x.name(d))}: ${usual(d)}`).join(". ")}.`;
      return `${L1}${town.name ? ` in ${town.name}` : ""}: ${skyWord(x.code(), w.to - w.from < 13 && x.dark(w.from))}, ${span(x.min("temperature_2m"), x.max("temperature_2m"))}${chance >= 20 && !x.gone && !x.one ? `, ${chance}% chance of ${snowy(x.code()) ? "snow" : "rain"}` : ""}.`;
    }
  }
}
const dayAt = (x: Stretch, d: number) => (d - x.c.day < 2 ? x.name(d) : `on ${x.name(d)}`);

const WHY = /\b(why|how (do|does|is|are|did|can|come|far|hot|big|fast)|what (is|are|makes?|causes?|does)|what'?s (thunder|lightning|fog|mist|hail|sleet|drizzle|dew|frost|snow|petrichor|humidity|an?|the (difference|hottest|coldest|wettest|windiest|highest|lowest|smell))|explain|can it snow when|(ever|record|in the world|on earth))\b/;
/** Things that sound like "how does it work" but are really about today. */
const ABOUT_NOW = /\b(what (is|are)|what'?s) (the|today'?s|tomorrow'?s)? ?(weather|forecast|temperature|wind|wind speed|humidity|uv|chance|sky|outlook|high|low|highs|lows|warmest|coldest|hottest|wettest|best|worst|conditions|visibility|rain|sunrise|sunset)\b|\bwhat (is|does) it\b|\bhow (hot|cold|warm|is|are) (is|it|the weather|things)\b|\bwhat (is|are) (it|we)\b/;

export function fact(text: string): string | null {
  const s = plain(text).toLowerCase(), record = /\b(ever|on record|in the world|on earth)\b/.test(s);
  if (/\b(climate change|global warming)\b/.test(s)) return "It's real. The world has warmed by more than 1°C since the 1800s, mostly from burning coal, oil and gas.";
  if (/\b(shortest|longest) day\b|\bsolstice\b|\bdays? (get|getting|start getting) (longer|shorter|lighter)\b/.test(s)) return FACTS.find(([r]) => r.test(s))?.[1] ?? null;
  if (!WHY.test(s) || (!record && !/\bwhy\b|\bmean\b/.test(s) && (ABOUT_NOW.test(s) || TIMES.test(s)))) return null;
  return FACTS.find(([r]) => r.test(s))?.[1] ?? null;
}

const UNSEEN: [RegExp, string][] = [
  [/pollen|hay ?fever/, "pollen"], [/air quality|pollution|smog/, "air quality"], [/tide|waves|sea|surf|water temp/, "the sea"], [/moon|eclipse/, "the moon"], [/meteor|shooting/, "meteor showers"], [/pressure|barometer/, "air pressure"],
  [/quake/, "earthquakes"], [/northern lights|aurora/, "the northern lights"], [/drought/, "droughts"],
];

/** The answer to a weather question, or null when it isn't one. */
export async function weatherAnswer(typed: string, { town, now, look, before, change = (f) => f }: Asked): Promise<Said | null> {
  const text = meant(typed), about = plain(text).toLowerCase();
  if (/\b(where do you (get|find)|how do you know|do you (actually |really |even )*know)\b.*\b(weather|forecast|rain|it)\b|\bwhere('s| is) (the|your) (weather|forecast) from\b/.test(about)) return { text: "From Open-Meteo, which collects forecasts from national weather services. I check it when you ask.", before };
  if (/\bhow (accurate|reliable|good) (are you|is (it|this|that|the forecast|your forecast))\b|\b(can|should) i trust (you|the forecast)\b/.test(about) || (before && /^(are|r) you sure\W*$/.test(about))) return { text: "It's the real forecast, but a forecast is a good guess, not a promise. The next few days are usually close. After a week, less so.", before };
  if (/\byou (said|told me)\b.*\b(rain|snow|sun|dry|wet|warm|cold|hot|weather)\w*|\b(you were|you got|that was|forecast was) (\w+ )?wrong\b/.test(about)) return { text: "Sorry. A forecast is a good guess, not a promise. Tell me what it's doing and I'll look again.", before };
  const lately = !!before?.town && now - (before.at ?? 0) < 180_000, bare = about.replace(TIMES, "").replace(/\b(on|at|in|this|next)\b|[?!.\d]/g, "").trim();
  // "Rome?" after a weather question means the weather in Rome.
  const alone = lately && !isWeather(text, before) && /^[\p{L}' -]{3,25}$/u.test(bare) && bare.split(" ").length <= 2 && !NOT_ALONE.test(bare) && (/\?\s*$/.test(text) || TIMES.test(about) || /^\p{Lu}/u.test(typed.trim())) ? bare : "";
  if (alone) {
    try { const found = await likely(alone, look, town?.at); if (found && found.name.toLowerCase() === alone) return weatherAnswer(`and in ${found.name}${TIMES.test(about) ? ` ${about.replace(alone, "").trim()}` : ""}`, { town, now, look, before, change }); } catch { /* then it's just chat */ }
  }
  if (!isWeather(text, before)) return null;
  const sum = about.match(CONVERT);
  if (sum) { const v = Number(sum[1]), toF = sum[3][0] === "f"; if (sum[2]?.[0] !== sum[3][0]) return { text: toF ? `${v}°C is ${Math.round(v * 1.8 + 32)}°F.` : `${v}°F is ${Math.round((v - 32) / 1.8)}°C.`, before }; }
  if (SPACE.test(about)) return { text: "I only watch the sky over Earth. It keeps me busy enough.", before };
  if (/\bfacts?\b|\btell me something about\b/.test(about)) return { text: (FACTS.find(([r]) => r.test(about)) ?? FACTS[Math.floor(now / 1000) % FACTS.length])[1], before };
  const s = plain(text).toLowerCase(), urgent = URGENT.find(([r]) => r.test(s))?.[1], known = urgent ? null : fact(text), recent = !!before?.town && now - (before.at ?? 0) < 180_000;
  if (known) return { text: known, before };
  const more = !!before && MORE.test(s), spot = !!before && /^((and|or|but|so) )*(what about |how about )?(here|there)\W*$/.test(s), follow = !!before && (more || spot || (!topicOf(s) && follows(s))), topic = follow ? before.topic : topicOf(s) ?? "all", words = more ? `${s} ${before.words}` : follow ? before.words : s;
  const place = placeIn(text), here = /\b(here|home)\b/.test(s);
  // Still talking about the same place, until they say otherwise.
  let where = !place && !here && (follow || recent) ? before?.town ?? town : town;
  const vs = /\b(colder|warmer|hotter|cooler)\b/.test(s) && s.match(/^(?:is it |which is |where is it |where'?s )?(colder|warmer|hotter|cooler)(?: in|:|,)? (.+?) or (.+?)\W*$/);
  const versus = plain(text).replace(/^is it (colder|warmer|hotter|cooler) in (.+?) than (?:in )?(.+?)\W*$/i, "$2 $1 than $3").replace(/^is (that|it)( there)? (colder|warmer|hotter|cooler) than (here|home)\W*$/i, "there $3 than here").replace(/^is it (colder|warmer|hotter|cooler) in ([^?]+?)\W*$/i, "$2 $1 than here").match(/^(?:is )?(?:it )?(.+?) (?:is )?(colder|warmer|hotter|cooler) than (?:in |it is in )?([^?]+?)\W*$/i);
  try {
    if (vs) {
      const [a, b] = await Promise.all([vs[2], vs[3]].map((p) => likely(p, look, town?.at)));
      const vast = [a, b].find((p) => p?.whole);
      if (vast) return { text: `${vast.name} is a big place, and the weather won't be the same all over. Which town?`, before };
      if (a && b) {
        const [x, y] = await Promise.all([a, b].map(async (p) => Math.round((await forecastFor(p.at, look)).current.temperature_2m ?? 0))), first = /cold|cool/.test(vs[1]) ? x < y : x > y;
        return { text: x === y ? `They're the same right now: ${deg(x)}.` : `${first ? a.name : b.name}. It's ${deg(x)} in ${a.name} and ${deg(y)} in ${b.name} right now.`, before };
      }
    }
    if (versus && !TIMES.test(s) && !/^(it|today)$/i.test(versus[1])) {
      const find = async (p: string) => (/^(there|that)$/i.test(p) ? before?.town ?? null : /^(it|here|this)$/i.test(p) || p.toLowerCase() === town?.name.toLowerCase() ? town : await likely(p.replace(/^in /i, ""), look, town?.at)), pair = [await find(versus[1]), await find(versus[3])];
      const vast = pair.find((p) => p && "whole" in p && p.whole);
      if (vast) return { text: `${vast.name} is a big place, and the weather won't be the same all over. Which town?`, before };
      if (pair[0] && pair[1]) {
        const [a, b] = await Promise.all(pair.map(async (p) => (await forecastFor(p!.at, look)).current.temperature_2m ?? 0)), d = Math.round(a) - Math.round(b), cooler = /cold|cool/i.test(versus[2]);
        return { text: d === 0 ? `They're the same right now: ${deg(a)}.` : `${d < 0 === cooler ? "Yes" : "No"}. It's ${deg(a)} in ${pair[0].name} and ${deg(b)} in ${pair[1].name}.`, before };
      }
    }
    if (place && place.toLowerCase() !== town?.name.toLowerCase()) {
      const found = await likely(place, look, town?.at);
      if (!found) return { text: `I can't find ${place} on my map. Is it spelled right?`, before };
      if (found.whole) return { text: `${found.name} is a big place, and the weather won't be the same all over. Which town?`, before };
      where = found;
    }
    if (!where) return { text: "Which town? Ask me about a place, like Leeds or Lisbon.", before };
    const remember: Before = { topic, words: more ? before!.words : words, town: where, at: now };
    if (topic === "unseen") return { text: `I can't see ${UNSEEN.find(([r]) => r.test(s))?.[1] ?? "that"} from here, only the weather. I'd rather not guess.`, before };
    const real = await forecastFor(where.at, look), f = where === town || where.at === town?.at ? change(real) : real, c = clockIn(f, now), after = !!before?.when && /\bday after\b(?! tomorrow)/.test(s), when = after ? `in ${(before.day ?? 0) + 1} days` : follow && !TIMES.test(s) && before.when ? before.when : s, w = whenIn(when, c), o = official(f.timezone, where.country), link = { label: o.label, url: o.url };
    if (TIMES.test(when) || after) { remember.when = when; remember.day = typeof w === "string" ? before?.day : Math.floor(w.from / 24) - c.day; }
    if (urgent) return { text: `${urgent} Follow ${o.name}'s advice.`, link, before: remember };
    if (w === "far" || w === "old") return topic === "danger" ? { text: `I can't see that. Please check ${o.name}.`, link, before: remember } : { text: w === "far" ? FAR : "I only remember as far back as yesterday.", before: remember };
    const x = new Stretch(f, c, { ...w, to: Math.min(w.to, f.hourly.time.length) });
    if (!x.list("temperature_2m").length) return { text: w.to <= c.day * 24 ? `I only started watching ${where.name} today. Ask me tomorrow and I'll know.` : FAR, before: remember };
    const bad = nasty(x);
    if (topic === "danger") return { text: `${/\bsafe|dangerous\b/.test(s) ? "I can't tell you if it's safe." : "I can't see official warnings from here."}${bad ? ` The forecast ${w.guess ? "" : `for ${w.label.replace(/^(on|at) /, "")} `}has ${bad} in it.` : ""} Please check ${o.name} and follow their advice.`, link, before: remember };
    const calmly = /^(sunrise|sunset|daylight|humid|uv|stars|rainbow|most|cloud|sun)$/.test(topic);
    if (/^(?!is |will |what |when |how |if ).*\b(it'?s|it is) (still |so |really |very )*(rain|snow|pour|cold|hot|freezing|boiling|warm|wet|chilly)/.test(s) && !/\?/.test(s)) {
      const n = f.current, code = n.weather_code ?? 0, feels = n.apparent_temperature ?? 10;
      if (/\b(cold|freezing|chilly)\b/.test(s) ? feels <= 9 : /\b(hot|boiling|warm)\b/.test(s) ? feels >= 20 : /snow/.test(s) ? snowy(code) : wet(code)) return { text: `It is. ${cap(skyWord(code, x.dark(c.at)))} and ${deg(n.temperature_2m ?? 0)} in ${where.name}${Math.abs(feels - (n.temperature_2m ?? feels)) >= 2 ? `, and it feels like ${deg(feels)}` : ""}.`, before: remember };
    }
    if (/^(?!is |will |what |when |how |if |do |should |can ).*\b(it'?s|it is) (still |so |really |very )*(rain|snow|pour|hail|sunny|foggy|windy|cold|hot|freezing|boiling|warm|wet|cloudy|chilly)/.test(s) && !/\?/.test(s)) { // they have a window
      const n = f.current, code = n.weather_code ?? 0;
      return { text: `Is it? The forecast for ${where.name} says ${skyWord(code, x.dark(c.at))} and ${deg(n.temperature_2m ?? 0)}. You're nearer the window.`, before: remember };
    }
    const far = Math.floor(w.from / 24) - c.day, told = answer(topic, words, x, where), said = f.current.gusts_guessed ? told.replace(/\bgusts (of|up to) (?=\d)/g, "gusts $1 maybe ") : told;
    const elsewhere = (where.at !== town?.at || where.name !== town.name) && !said.includes(where.name) ? `${where.name}: ` : "";
    return {
      text: `${elsewhere}${said}${far >= 7 ? " It's a long way off, so that could change." : ""}${bad && !calmly && !/check/i.test(said) ? /thunder|gusts|freezing/i.test(said) ? ` Check ${o.name} for warnings.` : ` There could be ${bad} too, so check ${o.name} for warnings.` : ""}`,
      ...((bad && !calmly) || /There could be (thunder|very)|official warnings/.test(said) ? { link } : {}), before: remember,
    };
  } catch {
    return { text: LOST, before };
  }
}
