import { beforeEach, expect, it, vi } from "vitest";
import type { Written } from "../../api/_lib/keep.js";

const KEY = "fini.account.guest.chatmemory";
const drums: Written = { do: "keep", kind: "fact", text: "Learning the drums" };
const store = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear() });
const fresh = async () => { vi.resetModules(); return import("./chatMemoryStore"); };
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? "null");
beforeEach(() => localStorage.clear());

it("keeps nothing until they say yes, then what it asked about", async () => {
  const { useChatMemory: s, notesOf } = await fresh();
  s.getState().learn(10, [drums], [], false);
  expect(notesOf(10)).toEqual([]);
  expect(localStorage.getItem(KEY) ?? "").not.toContain("drums");
  s.getState().allow(true);
  expect(notesOf(10).map((n) => n.text)).toEqual(["Learning the drums"]);
  expect(saved().byFini[10].notes).toHaveLength(1);
});
it("a no deletes everything, and later notes are not kept, but the chat goes on", async () => {
  const { useChatMemory: s, notesOf } = await fresh();
  s.getState().allow(true);
  s.getState().learn(10, [drums], [], false);
  s.getState().allow(false);
  s.getState().learn(10, [drums], [], false);
  expect(notesOf(10)).toEqual([]);
  expect(s.getState().asking).toBeNull();
  await new Promise((r) => setTimeout(r, 5));
  s.getState().add(10, { role: "user", text: "hello", at: Date.now() });
  s.getState().join({ may: s.getState().may, byFini: {} });
  expect(s.getState().byFini[10].lines).toHaveLength(1);
});
it("a first no on the card doesn't lose the talk they're in, only older ones", async () => {
  const { useChatMemory: s, notesOf } = await fresh(), now = Date.now();
  s.getState().add(10, { role: "user", text: "last week", at: now - 7 * 864e5 });
  s.getState().add(10, { role: "user", text: "we lost 4-0", at: now - 5000 });
  s.getState().learn(10, [drums], [], false);
  s.getState().allow(false);
  s.getState().join({ may: { yes: true, at: 1 }, byFini: {} });
  expect(s.getState().byFini[10].lines.map((l) => l.text)).toEqual(["we lost 4-0"]);
  expect(notesOf(10)).toEqual([]);
});
it("brings over what was remembered before, without the secret among it", async () => {
  localStorage.setItem(KEY, JSON.stringify({ 10: { lines: [{ role: "user", text: "hi", at: 1 }], facts: ["Has a cat", "Knows your secret"] } }));
  const { useChatMemory: s, notesOf } = await fresh();
  expect(notesOf(10).map((n) => n.text)).toEqual(["Has a cat"]);
  expect(s.getState().byFini[10].lines).toHaveLength(1);
});
it("deleting one note also drops the lines of chat it came from", async () => {
  const { useChatMemory: s, notesOf } = await fresh();
  s.getState().allow(true);
  s.getState().add(10, { role: "user", text: "I play the drums", at: 1 });
  s.getState().learn(10, [drums], [], false);
  s.getState().forget(10, notesOf(10)[0].id);
  expect(localStorage.getItem(KEY)).not.toContain("drums");
});

it("saves to the account only after a yes, joins two devices, and carries a no across", async () => {
  const { saveMemory } = await import("./chatMemorySync");
  let row: { memory: any; version: number } | null = null, posts = 0;
  const door = { url: "http://x", key: "k", token: async () => "t" };
  vi.stubGlobal("fetch", async (_: string, o: RequestInit) => {
    const m = o.method ?? "GET", b = o.body ? JSON.parse(String(o.body)) : null;
    if (m === "GET") return new Response(JSON.stringify(row ? [row] : []));
    posts++;
    row = { memory: b.memory, version: b.version };
    return new Response(JSON.stringify([{ version: b.version }]));
  });
  const { useChatMemory: s, notesOf } = await fresh();
  const mine = () => ({ may: s.getState().may, byFini: Object.fromEntries(Object.entries(s.getState().byFini).map(([k, { lines: _, ...b }]) => [k, b])) });
  const go = () => saveMemory(door, "p", s.getState().join, mine as never);
  await go();
  expect(row).toBeNull();
  s.getState().allow(true);
  s.getState().add(10, { role: "user", text: "words of the chat", at: 1 });
  s.getState().learn(10, [drums], [], false);
  await go(); await go();
  expect(posts).toBe(1);
  expect(JSON.stringify(row)).not.toContain("words of the chat");
  // Another device, with nothing on it
  localStorage.clear(); s.setState({ may: null, byFini: {} });
  await go();
  expect(notesOf(10)).toHaveLength(1);
  row = { version: 9, memory: { may: { yes: false, at: Date.now() + 5 }, byFini: {} } };
  await go();
  expect(notesOf(10)).toEqual([]);
  expect(JSON.stringify(row)).not.toContain("drums");
});
