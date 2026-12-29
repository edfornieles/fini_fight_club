import { existsSync, readFileSync } from "node:fs";
import { firstThirty, roster } from "../run/roster";
import { newDojoRun } from "./index";
import { snapshot } from "./challenges";
import { MOVE_LIST, SNACK_LIST } from "./items";
import { sharePath } from "./shareLinks";
import { MOMENTS, postcardPath } from "../../world/postcards";
// @ts-expect-error plain JS, shared with the Vercel functions
import { FINIS, nameOf, POSTCARDS, readShare, teamIds } from "../../../api/_lib/share.js";
// @ts-expect-error plain JS
import { GET as share } from "../../../api/share.js";
// @ts-expect-error plain JS
import { finiFor, GET, messages } from "../../../api/daily.js";

const q = (s: string) => readShare(new URLSearchParams(s));

describe("link previews", () => {
  it("knows every Fini in the game by the same name", () => {
    expect(Object.keys(FINIS).map(Number).sort()).toEqual(firstThirty.map((f) => f.tokenId).sort());
    for (const f of roster) expect(nameOf(f.tokenId)).toBe(f.name);
  });
  it("accepts any team the game can share", () => {
    for (let seed = 1; seed < 60; seed++) {
      const { team } = newDojoRun(seed);
      team[0].move = MOVE_LIST[seed % MOVE_LIST.length].id;
      const held = SNACK_LIST;
      team[1].held = held[seed % held.length].id;
      const code = snapshot(team);
      expect(teamIds(code)).toEqual(team.map((u) => String(u.tokenId)));
      expect(q("code=" + encodeURIComponent(code)).to).toBe("/run#" + code);
      expect(sharePath("/team/" + code)).toBe("/run#" + code);
    }
  });
  it("ignores made-up teams, scores and markup", () => {
    const [a, b, c] = newDojoRun(4).team;
    expect(teamIds(snapshot([a, a, b]))).toBeNull();
    expect(teamIds(snapshot([a, b, c]) + '"><script>')).toBeNull();
    expect(q("code=v1.bad").to).toBe("/");
    expect(q("puzzle=1&score=<b>&trio=1-10-112").title).toBe("Cup of the day");
    expect(q("puzzle=1&score=7&trio=1-10-112").title).toContain("7 of 9");
    // From when this was a weekly puzzle, scored in points.
    expect(q("puzzle=1&score=117&trio=1-10-112").title).toBe("Cup of the day");
    expect(q("puzzle=1&score=7&trio=1-1-constructor").title).toBe("Cup of the day");
  });
  it("shows chat apps each Finiboo, and the makers' and swap pages, without sending anyone away", async () => {
    for (const f of roster) expect(q("fini=" + f.tokenId)).toMatchObject({ ids: [String(f.tokenId)], title: `This is ${f.name}`, to: "/fini/" + f.tokenId, stay: true });
    expect(q("page=make").to).toBe("/make");
    expect(q("fini=constructor").to).toBe("/");
    const page = await share(new Request("https://fini.boo/api/share?fini=1207")).text();
    expect(page).toContain("https://fini.boo/api/card?fini=1207");
    expect(page).not.toMatch(/refresh|location\.replace|noindex/);
  });
  it("shows a chat app who a postcard is from, and nothing about where", () => {
    expect(Object.keys(POSTCARDS)).toEqual([...MOMENTS]);
    for (const moment of MOMENTS) {
      const path = postcardPath({ fini: 1207, moment, date: "2026-12-28", part: "day", place: "Leeds" }).split("#")[0];
      expect(q("postcard=" + path.replace("/postcard/", ""))).toMatchObject({ ids: ["1207"], title: "You've got a postcard", to: path, stay: true });
    }
    for (const bad of ["1207-constructor-20261228-day", "99999-soaked-20261228-day", '1207-soaked-20261228-day"><script>']) expect(q("postcard=" + encodeURIComponent(bad)).to).toBe("/");
  });
  it("shows a chat app who is asking to be looked after, and never the code", async () => {
    expect(q("together=1207")).toMatchObject({ ids: ["1207"], title: "Will you help look after Floss?", to: "/together?from=1207", stay: true });
    for (const bad of ["constructor", "99999", '1207"><script>']) expect(q("together=" + encodeURIComponent(bad)).to).toBe("/");
    const page = await share(new Request("https://fini.boo/api/share?together=1207&from=1207")).text();
    expect(page).toContain("https://fini.boo/api/card?together=1207");
    expect(page).not.toMatch(/refresh|location\.replace|noindex/);
  });
  it("has a cut-out of everyone for the pictures", () => {
    for (const f of roster) expect(existsSync(`public/share/${f.tokenId}.png`) || existsSync(`public/cards/${f.tokenId}.webp`)).toBe(true);
  });
  it("uses the same picture for the front page as index.html, and it is there", () => {
    const home = q("").image as string;
    expect(readFileSync("index.html", "utf8")).toContain(`content="https://fini.boo${home}"`);
    expect(existsSync("public" + home)).toBe(true);
  });
  it("sends puzzle links to the cup of the day", () => {
    expect(sharePath("/puzzle")).toBe("/run#daily");
    expect(sharePath("/puzzle/117/1-10-112")).toBe("/run#daily");
    expect(sharePath("/puzzles")).toBeNull();
  });
});

describe("daily Discord post", () => {
  it("features everyone once in 30 days", () => {
    const start = Date.UTC(2027, 0, 4);
    expect(new Set(Array.from({ length: 30 }, (_, i) => finiFor(new Date(start + i * 864e5)))).size).toBe(30);
  });
  it("mentions the cup of the day on Mondays only, and never pings anyone", () => {
    expect(messages(new Date("2027-01-04T09:00:00Z"))).toHaveLength(2);
    expect(messages(new Date("2027-01-05T09:00:00Z"))).toHaveLength(1);
    for (const m of messages(new Date("2027-01-04T09:00:00Z"))) expect(m.allowed_mentions.parse).toEqual([]);
  });
  it("refuses callers without the secret", async () => {
    expect((await GET(new Request("https://fini.boo/api/daily"))).status).toBe(401);
  });
});
