import { it } from "vitest";
import { type Before, weatherAnswer } from "./weatherTalk";
const Q = ["weather in newcastle","weather in perth","weather in boston","weather in stoke","weather in lincoln","weather in halifax","weather in durham","weather in hull","weather in bath","weather in reading","weather in the lake district","weather in paris","weather in kingston","weather in southend","weather in wells","weather in brighton","weather in sydney","weather in athens"];
it("live", async () => {
  const look = async (u: string) => (await fetch(u)).json();
  let before: Before | undefined;
  for (const raw of Q) {
    if (!raw.startsWith("+")) before = undefined;
    const a = await weatherAnswer(raw.replace("+", ""), { town: { at: "53.8,-1.55", name: "Leeds" }, now: Date.now(), look, before });
    before = a?.before ?? before;
    console.log(`=> ${raw} [${a?.before?.town?.at}] => ${a?.text ?? "(chat)"}`);
  }
}, 110_000);
