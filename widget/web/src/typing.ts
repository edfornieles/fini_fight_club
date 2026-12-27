/** People type quickly. This puts back what they meant, so the rest only has to understand ordinary words. Capitals stay as they were. */
const FIXES: [RegExp, string][] = [
  [/\b(wats|whats|wots|wat's|wot's)\b/gi, "what's"], [/\bwat\b/gi, "what"], [/\bhows\b/gi, "how's"], [/\bwheres\b/gi, "where's"], [/\bwhens\b/gi, "when's"], [/\btheres\b/gi, "there's"],
  [/\b(isnt|wont|cant|dont|doesnt|didnt|wasnt|wouldnt|shouldnt|couldnt|hasnt|havent)\b/gi, "$1"], [/\bim\b/gi, "I'm"], [/\bive\b/gi, "I've"], [/^its\b/gi, "it's"], [/\bits (?=(so |really |still |very )*(raining|snowing|freezing|cold|hot|going|pouring|dark|windy|boiling|chilly|foggy)\b)/gi, "it's "], [/^(raining|snowing|pouring|hailing) (again|still)/i, "it's $1 $2"],
  [/\b(wether|wheather|weater|wheater|weahter|weathr|weathe)(?= (like|today|tomorrow|tmrw|in|for|now|this|out|outside|on|at|be)\b|\W*$)/gi, "weather"], [/\bforcast|fore cast\b/gi, "forecast"],
  [/\b(tmrw|tmr|tmw|tmoz|tomoz|2moro|2morrow|2mrw|tomorow|tommorow|tommorrow|tomorro|tommorro)\b/gi, "tomorrow"], [/\b(2nite|tonite|2night)\b/gi, "tonight"], [/\b2day\b/gi, "today"], [/\byesturday\b/gi, "yesterday"], [/\b(wkend|wknd)\b/gi, "weekend"],
  [/\brn\b/gi, "right now"], [/\batm\b/gi, "at the moment"], [/\b(thurs|thur|thu)\b/gi, "Thursday"], [/\b(tues|tue)\b/gi, "Tuesday"], [/\b(weds|wed)\b/gi, "Wednesday"], [/\bfri\b/gi, "Friday"],
  [/(?<!quel )\btemps?\b/gi, "temperature"], [/\b(umberella|umbrela|umbrellla)\b/gi, "umbrella"], [/\bfarenheit\b/gi, "fahrenheit"], [/\brainin\b/gi, "raining"], [/\bsnowin\b/gi, "snowing"], [/\bnyc\b/gi, "New York"],
  [/\bwuu2\b/gi, "what are you up to"], [/\bwyd\b/gi, "what are you doing"], [/\bhru\b/gi, "how are you"], [/\bily\b/gi, "I love you"], [/^gn\b/gi, "good night"], [/^gm\b/gi, "good morning"], [/\bu\b/g, "you"], [/\bur\b/gi, "your"], [/\b(pls|plz)\b/gi, "please"],
];
const NOT: Record<string, string> = { isnt: "isn't", wont: "won't", cant: "can't", dont: "don't", doesnt: "doesn't", didnt: "didn't", wasnt: "wasn't", wouldnt: "wouldn't", shouldnt: "shouldn't", couldnt: "couldn't", hasnt: "hasn't", havent: "haven't" };
export function meant(text: string): string {
  let s = text.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  for (const [r, to] of FIXES) s = to === "$1" ? s.replace(r, (w) => NOT[w.toLowerCase()]) : s.replace(r, to);
  return s;
}
