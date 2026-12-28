import { beforeEach, expect, it, vi } from "vitest";

const kept = new Map<string, string>();
// Object.keys(localStorage) lists what is saved, as in a browser.
const storage = new Proxy({} as Record<string, unknown>, {
  get: (_, k) => ({ getItem: (n: string) => kept.get(n) ?? null, setItem: (n: string, v: string) => void kept.set(n, v), removeItem: (n: string) => void kept.delete(n) })[k as string],
  ownKeys: () => [...kept.keys()],
  getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
});
let arrive: (event: string, session: unknown) => void = () => {};
vi.mock("../lib/supabase", () => ({
  isOnline: true,
  supabase: { auth: { onAuthStateChange: (f: typeof arrive) => { arrive = f; }, updateUser: async () => ({ error: null }), getUser: async () => ({ data: {}, error: null }) } },
}));

const team = [1077, 1029, 1081], log = { at: 1, outcome: "you", rival: "Snack Squad", round: 1, star: 1077, ids: team, ko: {} };
beforeEach(() => {
  kept.clear();
  vi.resetModules();
  vi.stubGlobal("localStorage", storage);
  kept.set("fini.account.active", "guest");
  kept.set("fini.account.guest.v1", JSON.stringify({ hand: [1077, 1029, 1081, 1068, 1046, 1045, 10, 121, 1207, 1563], starters: team, bench: [], stars: 140 }));
  kept.set("fini.dojo.v2.guest", JSON.stringify({ matchesWon: 1, history: [log], pendingGhosts: [{ id: "a", owner_id: null }] }));
  kept.set("fini.rally.v1.guest.1077", JSON.stringify({ best: 61, races: 2, place: 1, wins: 1 }));
});
const load = async () => ({ ...(await import("./accountStore")), ...(await import("./dojoStore")), ...(await import("../game/rally/records")) });

it("brings battles and races to a new account", async () => {
  const { useAccount, useDojoCareer, readRecord, recordKey } = await load();
  expect(useDojoCareer.getState().matchesWon).toBe(1);
  arrive("SIGNED_IN", { user: { id: "me", email: "sam@example.com", user_metadata: {} } });
  expect(useAccount.getState()).toMatchObject({ id: "me", starters: team, stars: 140 });
  expect(useDojoCareer.getState()).toMatchObject({ owner: "me", matchesWon: 1, history: [log], pendingGhosts: [] });
  expect(readRecord(recordKey("me", 1077))?.wins).toBe(1);
  expect([...kept.keys()].filter((k) => /\.guest(\.|$)/.test(k))).toEqual([]);
});

it("leaves the guest's things alone when the account already has a team", async () => {
  const { useDojoCareer } = await load();
  arrive("SIGNED_IN", { user: { id: "me", email: "sam@example.com", user_metadata: { starters: [1068, 1046, 1045] } } });
  expect(useDojoCareer.getState()).toMatchObject({ owner: "me", matchesWon: 0 });
  expect(kept.has("fini.dojo.v2.guest")).toBe(true);
  expect(kept.has("fini.rally.v1.guest.1077")).toBe(true);
});
