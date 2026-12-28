import { expect, it, vi } from "vitest";
import { newsLines, pickNews, readPage, theNews } from "../../api/_lib/news.js";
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

it("mixes the subjects, and brings an older story back when they ask about it", () => {
  const s = (day: string, section: string, text: string) => ({ day, section, topic: "", text });
  const all = [...Array.from({ length: 9 }, (_, i) => s("2026-12-28", "War", `Fighting number ${i}`)), s("2026-12-28", "Science", "A comet passes"), s("2026-12-27", "Sports", "A cup is won"), s("2026-12-23", "Disasters", "Volcano erupts in Iceland")];
  const texts = (said: string) => pickNews(all, said, { latest: 4 }).map((x) => x.text);
  expect(texts("what's in the news today?")).toEqual(["Fighting number 0", "A comet passes", "A cup is won", "Fighting number 1"]);
  expect(texts("did you hear about the volcanos?")[0]).toBe("Volcano erupts in Iceland");
  expect(newsLines([all[10], all[11]], "2026-12-28")).toEqual(["yesterday, Sports: A cup is won", "Wednesday, Disasters: Volcano erupts in Iceland"]);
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
