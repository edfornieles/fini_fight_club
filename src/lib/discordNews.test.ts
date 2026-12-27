import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
// @ts-expect-error plain JS Vercel function
import { GET } from "../../api/daily.js";
// @ts-expect-error plain JS Vercel function
import { NEWS, newsFor, newsPost } from "../../api/_lib/news.js";

type Notice = { on: string; title: string; words: string; path: string; picture: string };
const run = () => GET(new Request("https://fini.boo/api/daily", { headers: { authorization: "Bearer s" } })) as Promise<Response>;

describe("Discord notices", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("fit in a Discord post, have their picture, and ping nobody", () => {
    for (const n of NEWS as Notice[]) {
      expect(n.title.length).toBeLessThanOrEqual(256);
      expect(n.words.length).toBeLessThanOrEqual(4096);
      expect(existsSync(`public${n.picture}`)).toBe(true);
      expect(n.title + n.words).not.toMatch(/@|crypto|nft|token|wallet/i);
      expect(newsPost(n, "https://fini.boo").allowed_mentions).toEqual({ parse: [] });
    }
  });
  it("only go out on their own day, and never without one", () => {
    const list = [{ on: "" }, { on: "2027-01-04" }];
    expect(newsFor(new Date("2027-01-04T09:00Z"), list)).toEqual([list[1]]);
    expect(newsFor(new Date("2027-01-05T09:00Z"), list)).toEqual([]);
  });
  it("don't switch on the daily Finiboo", async () => {
    vi.stubEnv("CRON_SECRET", "s");
    vi.stubEnv("DISCORD_WEBHOOK_URL", "");
    vi.stubEnv("DISCORD_NEWS_WEBHOOK_URL", "https://news.example");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect((await run()).status).toBe(200);
    expect(fetch).not.toHaveBeenCalled(); // nothing has a date yet
  });
});
