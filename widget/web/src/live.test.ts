import { it } from "vitest";
import { type Before, weatherAnswer } from "./weatherTalk";
const Q = ["wats the wether like", "weather in spain", "+and madrid?", "+tomorrow?", "+is that warmer than here", "is it hotter in dubai or sydney", "is it warmer in rome than paris", "weather nyc", "weather in la", "weather in new york tmrw", "going to barcelona on friday what should i pack", "will it rain", "+when", "+rome?", "+Lisbon", "weather in cornwall", "weather in scotland", "weather in wales", "weather in france next week", "weather uk", "weather in the lake district", "weather in ibiza", "weather in bishops stortford", "weather in singapore", "weather in japan", "weather in tokyo at 6", "weather for tuesday and wednesday", "will there be a heatwave", "will the snow settle", "best time to go for a run", "whats the temp in f", "how windy is it in wellington", "sunset in tromso", "is there a storm coming in miami", "can i fly a kite tomorrow", "weather in monaco", "weather in bali", "weather in ireland", "weather in hell"];
it("live", async () => {
  const look = async (u: string) => (await fetch(u)).json();
  let before: Before | undefined;
  for (const raw of Q) {
    if (!raw.startsWith("+")) before = undefined;
    const a = await weatherAnswer(raw.replace("+", ""), { town: { at: "53.8,-1.55", name: "Leeds" }, now: Date.now(), look, before });
    before = a?.before ?? before;
    console.log(`=> ${raw} => ${a?.text ?? "(chat)"}`);
  }
  for (const p of ["Spain", "Scotland", "Wales", "Ireland", "UK", "Singapore", "Monaco", "Cornwall", "England", "Bali", "Lake District", "LA"]) console.log(`=> ${p}: ${JSON.stringify(((await look(`https://geocoding-api.open-meteo.com/v1/search?count=2&name=${encodeURIComponent(p)}`)) as any).results?.map((r: any) => [r.name, r.feature_code, r.country_code, r.admin1]))}`);
}, 110_000);
