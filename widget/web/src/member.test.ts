import { beforeEach, expect, it, vi } from "vitest";
import { roster } from "../../../src/game/run/roster";

/** Just enough of the server: one account, its collection, and its things from home. */
const [a, b, c, d, e, f] = roster.map((x) => x.tokenId);
type Server = { cards: number[] | null; stars: number; about: Record<string, unknown>; home: { home: unknown; version: number } | null; credited: Set<string>; down: boolean; canDelete: boolean; pictures: string[]; /** Null until 0055 is live. */ things: { entries: { id: number; file: string }[]; files: string[] } | null };
let server: Server;
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
async function fake(url: string, o: RequestInit = {}) {
  if (server.down) throw new TypeError("offline");
  const body = o.body ? JSON.parse(String(o.body)) : null;
  if (url.includes("/auth/v1/token")) return reply({ access_token: "t", refresh_token: "r", expires_in: 3600 });
  if (url.includes("/auth/v1/user")) { if (body) Object.assign(server.about, body.data); return reply({ id: "me", email: "me@example.com", user_metadata: server.about }); }
  if (url.includes("/rpc/dojo_mat")) {
    if (body.initial && !server.cards) Object.assign(server, { cards: body.initial, stars: body.balance });
    if (!server.cards) return reply({ message: "Check your team" }, 400);
    for (const x of body.credits ?? []) if (!server.credited.has(x.id)) { server.credited.add(x.id); server.stars += x.amount; }
    if (body.action === "pack") { server.stars -= 250; server.cards = [...server.cards, d, e, f]; }
    return reply({ cards: server.cards, stars: server.stars });
  }
  if (url.includes("/fini_home")) {
    if (o.method === "GET") return reply(server.home ? [server.home] : []);
    server.home = { home: body.home, version: body.version };
    return reply([{ version: body.version }]);
  }
  if (url.endsWith("/storage/v1/object/game-pictures") && o.method === "DELETE") {
    server.pictures = server.pictures.filter((p) => !body.prefixes.includes(p));
    return reply([]);
  }
  if (url.includes("/library_entries")) return server.things ? reply(server.things.entries) : reply({ code: "PGRST205", message: "no such table" }, 404);
  if (url.includes("/rpc/library_take_back")) { server.things!.entries = server.things!.entries.filter((x) => x.id !== body.entry); return reply("x"); }
  if (url.includes("/object/list/library-things")) return reply(server.things!.files.filter((x) => x.startsWith(body.prefix)).map((x) => ({ name: x.slice(body.prefix.length) })));
  if (url.endsWith("/storage/v1/object/library-things") && o.method === "DELETE") {
    const { entries } = server.things!; // one with a yes can't go while its entry stands
    server.things!.files = server.things!.files.filter((x) => !body.prefixes.includes(x) || entries.some((e) => e.file === x));
    return reply([]);
  }
  if (url.includes("/rpc/delete_my_account")) {
    if (server.things) expect(server.things.files).toEqual(["other/c.glb"]);
    expect(server.pictures).toEqual(["other/0"]); // theirs are gone before they are
    if (!server.canDelete) return reply({ code: "PGRST202", message: "no such function" }, 404);
    Object.assign(server, { cards: null, stars: 0, about: {}, home: null });
    return new Response(null, { status: 204 });
  }
  throw new Error(url);
}

let member: typeof import("./member"), game: typeof import("./game"), care: typeof import("./care"), kept: Map<string, string>;
beforeEach(async () => {
  vi.resetModules();
  vi.unstubAllGlobals();
  kept = new Map();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  vi.stubGlobal("FiniNative", { load: () => kept.get("fini") ?? "{}", save: (s: string) => void kept.set("fini", s) });
  vi.stubGlobal("fetch", fake);
  server = { cards: null, stars: 0, about: {}, home: null, credited: new Set(), down: false, canDelete: true, pictures: ["me/0", "me/3", "other/0"], things: null };
  [member, game, care] = await Promise.all([import("./member"), import("./game"), import("./care")]);
  game.useGame.getState().set({ finis: [a, b, c], favourite: b, stars: 700, names: { [b]: "Pip" } });
});
const now = () => game.useGame.getState();
async function signIn() {
  kept.set("attempt", JSON.stringify({ proof: "p", challenge: "c" }));
  await member.cameBack("finiboo://signed-in?code=abc");
}

it("takes everyone on the phone to a new account, stars and treats too, once", async () => {
  care.act({ do: "gift" });
  const stars = now().stars;
  await signIn();
  expect(member.useMember.getState()).toEqual({ state: "", signed: true });
  expect(now()).toMatchObject({ finis: [b, a, c], favourite: b, stars, names: { [b]: "Pip" }, aside: null, account: { id: "me" } });
  expect(care.homeOf(now().kept).treats).toEqual({ berry: 4, acorn: 1 });
  await member.sync();
  expect(server.stars).toBe(stars);
  expect(now().kept.waiting).toEqual([]);
  expect(kept.get("fini")).not.toContain('"access"'); // the key is never in what a phone backs up
});

it("keeps an account's own collection, and gives the phone's back on the way out", async () => {
  Object.assign(server, { cards: [d, e, f], stars: 40, about: { bestBud: e } });
  await signIn();
  expect(now()).toMatchObject({ finis: [d, e, f], favourite: e, stars: 40, aside: { finis: [a, b, c] } });
  member.choose(f);
  await member.sync();
  expect(server.about.bestBud).toBe(f);
  await member.signOut();
  expect(now()).toMatchObject({ finis: [a, b, c], favourite: b, stars: 700, names: { [b]: "Pip" }, account: null });
  expect(server.cards).toEqual([d, e, f]);
});

it("can't be signed in and out for free treats or gifts", async () => {
  care.act({ do: "gift" });
  await signIn();
  const treats = care.homeOf(now().kept).treats;
  await member.signOut();
  expect(care.act({ do: "gift" }).ok).toBe(false);
  await signIn();
  expect(care.homeOf(now().kept).treats).toEqual(treats);
});

it("carries on offline, and saves it all later", async () => {
  await signIn();
  server.down = true;
  expect(care.feed(b, "berry").ok).toBe(true);
  member.callIt(b, "Dot");
  await member.sync();
  expect(member.useMember.getState().state).toBe("offline");
  expect(now().names[b]).toBe("Dot");
  expect(await member.packFromAccount()).toBeNull();
  server.down = false;
  await member.sync();
  expect(server.about.names).toEqual({ [b]: "Dot" });
  expect((server.home!.home as { treats: object }).treats).toEqual(care.homeOf(now().kept).treats);
});

it("buys packs from the server", async () => {
  await signIn();
  expect(await member.packFromAccount()).toEqual([d, e, f]);
  expect(now().stars).toBe(450);
});

it("asks someone whose cards are only in their browser to open the website first", async () => {
  server.about = { starters: [d, e, f] };
  await signIn();
  expect(member.useMember.getState().state).toBe("website-first");
  expect(now().finis).toEqual([a, b, c]);
  expect(server.cards).toBeNull();
});

it("takes the 3D things they sent with it, the ones we said yes to as well", async () => {
  await signIn();
  server.things = { entries: [{ id: 7, file: "me/a.glb" }], files: ["me/a.glb", "me/b.glb", "other/c.glb"] };
  await member.deleteForGood();
  expect(member.useMember.getState()).toEqual({ state: "", signed: false });
  expect(server.things).toEqual({ entries: [], files: ["other/c.glb"] });
});

it("deletes the account for good, and nothing on the phone unless that worked", async () => {
  await signIn();
  server.canDelete = false;
  await member.deleteForGood();
  expect(member.useMember.getState()).toEqual({ state: "by-email", signed: true });
  server.canDelete = true;
  server.down = true;
  await member.deleteForGood();
  expect(member.useMember.getState()).toEqual({ state: "offline", signed: true });
  expect(now()).toMatchObject({ finis: [b, a, c], account: { id: "me" } });
  server.down = false;
  await member.deleteForGood();
  expect(member.useMember.getState()).toEqual({ state: "", signed: false });
  expect(server.cards).toBeNull();
  expect(now()).toMatchObject({ finis: [], favourite: 0, account: null });
  expect(kept.has("session")).toBe(false);
});

it("knows everyone on fini.boo, and says so when someone is newer than the app", async () => {
  expect(roster.some((x) => x.name === "Marxiboo")).toBe(true);
  Object.assign(server, { cards: [a, b, c, 99998], stars: 300, about: { bestBud: 99998, names: { 99998: "Newbie" } } });
  await signIn();
  expect(now()).toMatchObject({ finis: [a, b, c], newer: 1 });
  expect(server.about).toMatchObject({ bestBud: 99998, names: { 99998: "Newbie" } }); // still so on the website
});
