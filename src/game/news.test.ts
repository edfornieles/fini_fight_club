import { expect, it, vi } from "vitest";
import { isLight, newsLines, pickNews, readPage, theNews } from "../../api/_lib/news.js";
// @ts-expect-error plain JS, a Vercel function
import { systemPrompt } from "../../api/bud-chat.js";

const PAGE = `{{Current events|year=2026|month=12|day=28|content=
<!-- All news items below this line -->
'''Armed conflicts and attacks'''
*[[Northern war]]
**[[Battle of Rill|Rill offensive]]
***Two armies agree to a '''truce''' of ten days in [[Rill]], says the {{flagicon|X}} [[United Nations|UN]]. [https://example.org/a (Reuters)] [https://example.org/b (AP)]
*A man is convicted of rape in [[Someplace]] after a long trial there. [https://example.org/z (BBC)]

'''Science and technology'''
* Astronomers find a small moon around [[Saturn]], the planet&nbsp;with the most moons. [https://example.org/c (''Nature'')]
* A line that nobody gives a source for, however long it goes on.

;Sports
*[[2026–27 Cup]]
**[[Leeds United F.C.|Leeds]] beat [[Hull City A.F.C.|Hull]] 3–1 to reach the final. [https://example.org/d (Sky)]
<!-- All news items above this line -->|}}`;

it("reads a day's page: subject, what it belongs to and plain words, only with a source", () => {
  expect(readPage(PAGE, "2026-12-28")).toEqual([
    { day: "2026-12-28", section: "Armed conflicts and attacks", topic: "Northern war, Rill offensive", text: "Two armies agree to a truce of ten days in Rill, says the UN." },
    { day: "2026-12-28", section: "Science and technology", topic: "", text: "Astronomers find a small moon around Saturn, the planet with the most moons." },
    { day: "2026-12-28", section: "Sports", topic: "2026–27 Cup", text: "Leeds beat Hull 3–1 to reach the final." },
  ]);
});

it("keeps measurements, long sentences and bombings, and leaves out what needs more care", () => {
  const long = `A court says that ${"a very long thing, ".repeat(17)}was manifestly illegal.`;
  const read = (line: string) => readPage(`'''News'''\n*${line} [https://example.org/a (AP)]`, "2026-12-28").map((x) => x.text);
  expect(read("The river reaches a level of {{convert|9.02|m|ft}} in Asunción.")).toEqual(["The river reaches a level of 9.02 m in Asunción."]);
  expect(read(long)).toEqual([long]);
  expect(read("A suicide bombing kills 27 people at a market.")).toHaveLength(1);
  expect(read("A singer's death is ruled a suicide by the coroner.")).toHaveLength(0);
});

it("mixes the subjects, and brings an older story back when they ask about it", () => {
  const s = (day: string, section: string, text: string) => ({ day, section, topic: "", text });
  const all = [...Array.from({ length: 9 }, (_, i) => s("2026-12-28", "War", `Fighting number ${i}`)), s("2026-12-28", "Science", "A comet passes"), s("2026-12-27", "Sports", "A cup is won"), s("2026-12-23", "Disasters", "Volcano erupts in Iceland")];
  for (const x of all.slice(0, 9)) x.section = "Armed conflicts and attacks";
  all[11].section = "Disasters and accidents";
  all.push(s("2026-12-22", "Sports", "The rowers finish the race"), s("2026-12-22", "Science", "The lander reaches orbit"));
  const texts = (said: string) => pickNews(all, said).map((x) => x.text);
  expect(texts("what is in the news today?")).toEqual(["Fighting number 0", "A comet passes", "A cup is won", "Fighting number 1", "The lander reaches orbit", "The rowers finish the race"]);
  all.push(s("2026-12-23", "Disasters and accidents", "Lightning kills six at a sports field"));
  expect(texts("any sports news?")).not.toContain("Lightning kills six at a sports field");
  expect(texts("did you see the lightning?")[0]).toBe("Lightning kills six at a sports field");
  expect(texts("any sports news?").slice(0, 2)).toEqual(["A cup is won", "The rowers finish the race"]);
  expect(texts("anything about space?").slice(0, 2)).toEqual(["A comet passes", "The lander reaches orbit"]);
  expect(texts("did you hear about the volcanos?")[0]).toBe("Volcano erupts in Iceland");
  expect(newsLines([all[10], all[11]], "2026-12-28")).toEqual(["★ yesterday, Sports: A cup is won", "Wednesday, Disasters and accidents: Volcano erupts in Iceland"]);
});

it("marks the stories it can end on, never a sad one", () => {
  const light = (section: string, text: string) => isLight({ day: "2026-12-28", section, topic: "", text });
  expect(light("Science and technology", "A rocket lands on a ship for the first time.")).toBe(true);
  expect(light("Health and environment", "Kenya is declared free of Ebola.")).toBe(true);
  expect(light("Health and environment", "An outbreak of cholera spreads.")).toBe(false);
  expect(light("Sports", "A rider dies after a fall.")).toBe(false);
  expect(light("Politics and elections", "A former leader, who faces a death sentence, is refused entry.")).toBe(false);
  expect(light("International relations", "Two leaders meet at the border.")).toBe(false);
});

it("asks once an hour, for the page as it stood an hour before, and keeps what it had when Wikipedia is down", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const asked: string[] = [], now = Date.parse("2026-12-28T15:00:00Z");
  const get = (async (url: string) => { asked.push(url); return new Response(JSON.stringify({ query: { pages: [{ revisions: [{ slots: { main: { content: PAGE } } }] }] } })); }) as unknown as typeof fetch;
  expect(await theNews(now, get)).toHaveLength(21);
  expect(asked).toHaveLength(7);
  expect(asked[0]).toContain("titles=Portal%3ACurrent+events%2F2026+December+28");
  expect(asked[0]).toContain("rvstart=2026-12-28T14%3A00%3A00Z");
  await theNews(now + 6e5, get);
  expect(asked).toHaveLength(7);
  const down = vi.fn(async () => { throw new Error("down"); }) as unknown as typeof fetch;
  expect(await theNews(now + 37e5, down)).toHaveLength(21);
  await theNews(now + 38e5, down);
  expect(down).toHaveBeenCalledTimes(2);
});

it("says so when there is no news", () => {
  expect(systemPrompt({ name: "Floss" })).toContain("haven't managed to read the news today");
  expect(systemPrompt({ name: "Floss" }, ["today, Sports: Leeds won"])).toContain("- today, Sports: Leeds won");
});
