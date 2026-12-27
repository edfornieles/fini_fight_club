import { it } from "vitest";
import { type Before, weatherAnswer } from "./weatherTalk";
const Q = ["weather in la","weather uk","weather in the uk","weather in scotland","weather in cornwall tomorrow","weather in the lake district this weekend","weather in bali","weather in newport","weather in perth","weather in boston","weather in cambridge","weather in birmingham","weather in san jose","weather in hell","weather in lisbon","weather in new york tmrw","weather in singapore","weather in mexico","weather in mexico city","weather in luxembourg","weather in sao paulo","weather in munich","weather in st ives","weather in newcastle","weather in york","weather in richmond","is it warmer in cornwall or london","whats the temp in f","best time to go for a run","weather in georgia","weather in dublin","+cork?","weather in the hague","weather in manchester","weather in wales tonight"];
it("live", async () => {
  const look = async (u: string) => (await fetch(u)).json();
  let before: Before | undefined;
  for (const raw of Q) {
    if (!raw.startsWith("+")) before = undefined;
    const a = await weatherAnswer(raw.replace("+", ""), { town: { at: "53.8,-1.55", name: "Leeds" }, now: Date.now(), look, before });
    before = a?.before ?? before;
    console.log(`=> ${raw} => ${a?.text ?? "(chat)"}`);
  }
}, 110_000);
