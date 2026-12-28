import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The real client, on a line that never answers: a closed channel stays in its list, as on a slow phone. */
class DeadLine {
  readyState = 0;
  close() {}
  send() {}
}
vi.mock("../lib/supabase", () => ({
  isOnline: false,
  supabase: createClient("https://example.invalid", "key", { realtime: { transport: DeadLine as never }, auth: { persistSession: false } }),
}));
const listeners = new Set<unknown>();
vi.stubGlobal("document", { hidden: true, addEventListener: (_: string, f: unknown) => void listeners.add(f), removeEventListener: (_: string, f: unknown) => void listeners.delete(f) });
const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });

const { watchSwaps } = await import("./tradeMat");
const { supabase } = (await import("../lib/supabase")) as unknown as { supabase: SupabaseClient };
const open = () => supabase.getChannels().filter((c) => ["joined", "joining"].includes(c.state)).length;

describe("watching for swaps, signed in", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("lets two parts of a page watch at once, on one channel", () => {
    const page = watchSwaps("ed"), tray = watchSwaps("ed");
    expect(open()).toBe(1);
    tray();
    expect(open()).toBe(1);
    page();
    expect([open(), listeners.size]).toEqual([0, 0]);
  });

  it("opens again at once on the next page, whichever page lets go first", () => {
    const guys = watchSwaps("ed");
    guys();
    const collection = watchSwaps("ed"), trade = watchSwaps("ed");
    collection();
    expect(open()).toBe(1);
    trade();
    expect(open()).toBe(0);
  });

  it("follows a change of player, and the old page letting go leaves the new one watching", () => {
    const before = watchSwaps("ed"), after = watchSwaps("sam");
    before();
    expect([open(), listeners.size]).toEqual([1, 1]);
    after();
    expect([open(), listeners.size]).toEqual([0, 0]);
  });
});
