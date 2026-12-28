import { beforeEach, describe, expect, it, vi } from "vitest";
import { roster } from "../game/run/roster";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../lib/supabase", () => ({
  isOnline: false,
  supabase: { rpc: (...args: unknown[]) => ({ abortSignal: () => rpc(...args) }), auth: { updateUser: async () => ({ error: null }) } },
}));
const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });

const { useAccount } = await import("./accountStore");
const { openStarPack, sendTrade } = await import("./tradeMat");
const ids = roster.map((f) => f.tokenId), three = ids.slice(0, 3), six = ids.slice(0, 6);
const answer = (cards: number[], stars: number) => ({ data: { cards, stars, offers: [], activity: [] }, error: null });
const refused = { data: null, error: { message: "Reward limit" } };

let player = 0;
/** A new player each time, so nothing is left over from the one before. */
function signIn(email: string | null) {
  rpc.mockReset();
  useAccount.setState({ id: email ? `player-${++player}` : "guest", email, starters: three, bench: [], stars: 500 });
}

describe("opening a pack", () => {
  beforeEach(() => kept.clear());

  it("never deals cards on the device once the server keeps them, however often it is tried", async () => {
    signIn("a@example.com");
    rpc.mockResolvedValueOnce(answer(three, 500)).mockResolvedValue(refused);
    await sendTrade();
    for (let i = 0; i < 3; i++) expect(await openStarPack()).toEqual([]);
    expect(useAccount.getState()).toMatchObject({ bench: [], stars: 500 });
  });

  it("works again as soon as the server answers", async () => {
    signIn("b@example.com");
    rpc.mockResolvedValueOnce(answer(three, 500)).mockResolvedValueOnce(refused).mockResolvedValueOnce(answer(three, 500)).mockResolvedValueOnce(answer(six, 250));
    await sendTrade();
    expect(await openStarPack()).toEqual([]);
    await sendTrade();
    expect(await openStarPack()).toEqual(six.slice(3));
    expect(useAccount.getState().stars).toBe(250);
  });

  it("waits for a request that is already under way", async () => {
    signIn("c@example.com");
    rpc.mockResolvedValueOnce(answer(three, 500));
    await sendTrade();
    rpc.mockImplementationOnce(() => new Promise((go) => setTimeout(() => go(answer(three, 500)), 250))).mockResolvedValueOnce(answer(six, 250));
    void sendTrade();
    expect(await openStarPack()).toEqual(six.slice(3));
  });

  it("still deals on the device for someone who isn't signed in", async () => {
    signIn(null);
    expect(await openStarPack()).toHaveLength(3);
    expect(useAccount.getState().stars).toBe(250);
    expect(rpc).not.toHaveBeenCalled();
  });
});
