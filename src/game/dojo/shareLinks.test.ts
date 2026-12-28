import { roster } from "../run/roster";
import { newDojoRun } from "./index";
import { snapshot } from "./challenges";
import { MOVE_LIST, SNACK_LIST } from "./items";
import { DARES, kinds } from "../../live/table";
import { readLive, sharePath } from "./shareLinks";
// @ts-expect-error plain JS, shared with the Vercel functions
import { DARES as SAID, FINIS, readShare, teamIds } from "../../../api/_lib/share.js";
// @ts-expect-error plain JS
import { finiFor, GET, messages } from "../../../api/daily.js";

const q = (s: string) => readShare(new URLSearchParams(s));

describe("link previews", () => {
  it("knows every Fini in the game by the same name", () => {
    expect(Object.keys(FINIS).map(Number).sort()).toEqual(roster.map((f) => f.tokenId).sort());
    for (const f of roster) expect(FINIS[f.tokenId][0]).toBe(f.name);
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

describe("live battle links", () => {
  const code = "abcdefgh23", team = snapshot(newDojoRun(4).team);
  it("lead to the same room, with the team in case nobody is there", () => {
    expect(sharePath(`/live/${code}/${team}`)).toBe(`/versus#${code}/${team}`);
    expect(readLive(`#${code}/${team}`)).toEqual({ code, team });
    expect(readLive(`#${code}`)).toEqual({ code, team: undefined });
    expect(q(`live=${code}&code=${encodeURIComponent(team)}`).to).toBe(`/versus#${code}/${team}`);
    expect(q(`live=${code}`).to).toBe(`/versus#${code}`);
  });
  it("name the game you picked, in the link and in its preview", () => {
    expect(SAID).toEqual(DARES);
    for (const game of kinds) {
      expect(sharePath(`/live/${code}/${team}/${game}`)).toBe(`/versus#${code}/${team}/${game}`);
      expect(readLive(`#${code}/${team}/${game}`)).toEqual({ code, team, game });
      const share = q(`live=${code}&code=${encodeURIComponent(team)}&game=${game}`);
      expect(share).toMatchObject({ title: DARES[game], to: `/versus#${code}/${team}/${game}` });
      expect(q(share.query)).toMatchObject({ title: share.title, text: share.text, ids: share.ids });
    }
    expect(readLive(`#${code}/${team}/poker`)?.game).toBeUndefined();
    expect(q(`live=${code}&code=${encodeURIComponent(team)}&game=constructor`)).toMatchObject({ title: DARES.set, to: `/versus#${code}/${team}` });
  });
  it("ignore anything else", () => {
    expect(readLive("#short")).toBeNull();
    expect(readLive(`#${code}/"><script>`)).toBeNull();
    expect(q(`live="><script>&code=${encodeURIComponent(team)}`).to).toBe("/versus");
  });
});
