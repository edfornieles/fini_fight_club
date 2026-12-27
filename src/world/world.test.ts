import { describe, expect, it } from "vitest";
import { chooseFavourite, type Door, favouriteOf, join, look, openPack, rename, WorldError } from "./account";
import { attempt, finish, googleUrl, keeper, type Session } from "./session";

/** A stand-in for the two things on the server an account is made of. */
function server(cards: number[] | null, about: Record<string, unknown> = {}, stars = 300) {
  const s = { cards, about, stars, lose: 0, down: false, packs: 0 };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  const door: Door = {
    url: "https://x.test", key: "public", token: async () => "t",
    fetch: async (url, init) => {
      if (s.down) throw new TypeError("no network");
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (String(url).endsWith("/user")) {
        if (init?.method === "PUT") s.about = { ...s.about, ...body.data };
        return reply(200, { id: "me", email: "a@b.c", user_metadata: s.about });
      }
      if (!s.cards) {
        if (!body.initial) return reply(400, { message: "Check your team" });
        s.cards = body.initial;
        s.stars = body.balance;
      }
      if (body.action === "pack") {
        if (s.stars < 250) return reply(400, { message: "Need three spaces and 250 stars" });
        s.packs++;
        s.stars -= 250;
        s.cards = [...s.cards!, ...[1, 10, 1003, 1004, 1014].filter((x) => !s.cards!.includes(x)).slice(0, 3)];
      }
      if (s.lose) { s.lose--; throw new TypeError("the answer got lost"); }
      return reply(200, { cards: s.cards, stars: s.stars });
    },
  };
  return { s, door };
}
const trouble = (p: Promise<unknown>) => p.then(() => "fine", (e) => (e instanceof WorldError ? e.trouble : e));
const phone = { cards: [1077, 1029, 1081, 1068, 1046], favourite: 1068, names: { 1068: "Biscuit", 1077: "" } };

describe("one account everywhere", () => {
  it("gives a new account everything on the phone, and tells the website", async () => {
    const { s, door } = server(null);
    const { world, brought } = await join(door, phone);
    expect(brought).toBe(true);
    expect(world).toMatchObject({ cards: [1068, 1077, 1029, 1081, 1046], favourite: 1068, names: { 1068: "Biscuit" }, stars: 100 });
    expect(s.about).toMatchObject({ starters: [1068, 1077, 1029], bestBud: 1068, names: { 1068: "Biscuit" } });
    expect(await look(door)).toEqual(world);
  });

  it("keeps an existing collection, favourite and names", async () => {
    const { s, door } = server([1024, 1179, 1095, 1068], { starters: [1024, 1179, 1095], bestBud: 1179, names: { 1068: "Toast" }, mood_links: { 1: {} } });
    const { world, brought } = await join(door, phone);
    expect(brought).toBe(false);
    expect(world).toMatchObject({ cards: [1024, 1179, 1095, 1068], favourite: 1179, names: { 1068: "Toast" } });
    expect(s.about.mood_links).toEqual({ 1: {} });
  });

  it("never starts a collection over one that is still only in their website browser", async () => {
    const { s, door } = server(null, { starters: [1024, 1179, 1095] });
    expect(await trouble(join(door, phone))).toBe("website-first");
    expect(s.cards).toBeNull();
  });

  it("changes the favourite and names for everyone, and keeps names given elsewhere", async () => {
    const { s, door } = server([1024, 1179, 1095, 1068], { bestBud: 1179 });
    const now = await look(door);
    expect((await chooseFavourite(door, now, 1068)).favourite).toBe(1068);
    expect(await trouble(chooseFavourite(door, now, 1077))).toBe("refused");
    s.about = { ...s.about, names: { 1024: "Named on the website" } };
    await rename(door, now, 1068, "  Biscuit ");
    expect(await look(door)).toMatchObject({ favourite: 1068, names: { 1024: "Named on the website", 1068: "Biscuit" } });
    expect((await rename(door, now, 1068, "")).names).toEqual({ 1024: "Named on the website" });
  });

  it("falls back to someone they still own when the favourite has gone", () => {
    expect(favouriteOf(5, [1, 2])).toBe(1);
    expect(favouriteOf(undefined, [1, 2], 2)).toBe(2);
    expect(favouriteOf(1, [])).toBe(0);
  });

  it("pays for one pack only, even when the answer gets lost", async () => {
    const { s, door } = server([1024, 1179, 1095], {}, 600);
    const now = await look(door);
    s.lose = 1;
    const { world, added } = await openPack(door, now);
    expect([added.length, world.cards.length, world.stars, s.packs]).toEqual([3, 6, 350, 1]);
    s.down = true;
    expect(await trouble(openPack(door, world))).toBe("offline");
    s.down = false;
    s.stars = 10;
    expect(await trouble(openPack(door, world))).toBe("refused");
  });

  it("asks people to sign in instead of guessing", async () => {
    expect(await trouble(look({ ...server([1]).door, token: async () => null }))).toBe("signed-out");
  });
});

describe("signing in from an app", () => {
  const answer = { access_token: "new", refresh_token: "r2", expires_in: 3600 };
  it("swaps the browser's code for a session with a proof only the app has", async () => {
    const a = await attempt();
    expect(a.proof).toMatch(/^[\w-]{43,128}$/);
    const url = new URL(googleUrl({ url: "https://x.test", key: "k" }, "finiboo://signed-in", a));
    expect(url.searchParams.get("redirect_to")).toBe("finiboo://signed-in");
    expect(url.searchParams.get("code_challenge")).toBe(a.challenge);
    expect(url.href).not.toContain(a.proof);
    let sent: unknown;
    const at = { url: "https://x.test", key: "k", fetch: async (_: unknown, i?: RequestInit) => { sent = JSON.parse(String(i?.body)); return new Response(JSON.stringify(answer)); } };
    expect((await finish(at, "finiboo://signed-in?code=abc", a))?.access).toBe("new");
    expect(sent).toEqual({ auth_code: "abc", code_verifier: a.proof });
    expect(await finish(at, "finiboo://signed-in?error=access_denied", a)).toBeNull();
  });

  it("refreshes once for everyone who asks, and stays signed in while offline", async () => {
    let kept: Session | null = { access: "old", refresh: "r1", until: Date.now() }, asked = 0, status = 200, down = false;
    const token = keeper({ url: "https://x.test", key: "k", fetch: async () => { asked++; if (down) throw new TypeError(); return new Response(JSON.stringify(answer), { status }); } }, () => kept, (s) => { kept = s; });
    expect(await Promise.all([token(), token(), token()])).toEqual(["new", "new", "new"]);
    expect([asked, await token(), asked]).toEqual([1, "new", 1]);
    kept = { ...kept!, until: 0 };
    down = true;
    expect(await trouble(token())).toBe("offline");
    expect(kept.refresh).toBe("r2");
    down = false;
    status = 400;
    expect([await token(), kept]).toEqual([null, null]);
  });
});
