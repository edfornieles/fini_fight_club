import { afterEach, beforeEach, vi } from "vitest";
import { roster } from "../game/run/roster";
import { DISCORD_FAMILIES } from "./discordFamilies";
// @ts-expect-error plain JS Vercel function
import { GET } from "../../api/discord.js";

const call = (query: string, cookie = "") => GET(new Request("https://fini.boo/api/discord" + query, { headers: { cookie } })) as Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("Discord linking", () => {
  beforeEach(() => {
    for (const k of ["CLIENT_ID", "CLIENT_SECRET", "GUILD_ID", "HOLDER_ROLE_ID"]) vi.stubEnv("DISCORD_" + k, k.toLowerCase());
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("numbers every family once", () => {
    expect([...DISCORD_FAMILIES].sort()).toEqual([...new Set(roster.map((f) => f.family))].sort());
  });
  it("stays off until configured", async () => {
    vi.stubEnv("DISCORD_CLIENT_SECRET", "");
    expect((await call("?family=1")).headers.get("location")).toBe("https://fini.boo/discord#off");
  });
  it("rejects a reply that this browser didn't start", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const state = "a".repeat(32) + ".3";
    expect((await call(`?code=x&state=${state}`)).headers.get("location")).toContain("#cancelled");
    expect((await call(`?code=x&state=${state}`, `fini_discord=${"b".repeat(32)}.3`)).headers.get("location")).toContain("#cancelled");
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([[["holder_role_id"], 200, "founder"], [["other"], 200, "linked"], [[], 404, "notmember"], [[], 500, "failed"]])(
    "roles %j with status %i gives %s, then revokes the token", async (roles, status, result) => {
      const start = await call("?family=3");
      const cookie = start.headers.get("set-cookie")!.split(";")[0];
      const state = new URL(start.headers.get("location")!).searchParams.get("state");
      const seen: [string, string][] = [];
      vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
        seen.push([url, String(init?.body ?? "")]);
        return url.endsWith("/token") ? json({ access_token: "t" }) : url.endsWith("/member") ? json({ roles }, status) : json({});
      });
      expect((await call(`?code=x&state=${state}`, cookie)).headers.get("location")).toBe("https://fini.boo/discord#" + result);
      expect(seen.find(([u]) => u.endsWith("role-connection"))![1]).toContain('"family":3');
      expect(seen.at(-1)![0]).toContain("/token/revoke");
    });
});
