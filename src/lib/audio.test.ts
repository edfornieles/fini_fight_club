import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** An iPhone's rules: sound only starts while a tap is happening, and the phone can take it away. */
let tapping: boolean, made: Phone[], heard: Record<string, () => void>, seen: Record<string, () => void>, hidden: boolean, muted: string | null;
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
const node = () => ({ connect: (n: unknown) => n, start() {}, stop() {}, gain: param(), frequency: param() });
class Phone {
  state = "suspended"; allowed = false; currentTime = 0; sampleRate = 10; destination = {}; offs = 0;
  constructor() { made.push(this); if (tapping) this.resume(); }
  resume() { if (tapping) this.allowed = true; if (this.allowed) this.state = "running"; return Promise.resolve(); }
  suspend() { this.offs++; this.state = "suspended"; return Promise.resolve(); }
  createBuffer() { return { getChannelData: () => new Float32Array(10) }; }
  createGain = node; createOscillator = node; createBiquadFilter = node; createBufferSource = node;
}
const tap = () => { tapping = true; heard.touchend(); tapping = false; };

beforeEach(() => {
  vi.resetModules();
  tapping = hidden = false; made = []; heard = {}; seen = {}; muted = null;
  vi.stubGlobal("AudioContext", Phone);
  vi.stubGlobal("window", { addEventListener: (e: string, f: () => void) => { heard[e] = f; } });
  vi.stubGlobal("document", { addEventListener: (e: string, f: () => void) => { seen[e] = f; }, get hidden() { return hidden; } });
  vi.stubGlobal("localStorage", { getItem: () => muted, setItem: (_: string, v: string) => { muted = v; } });
});
afterEach(() => vi.unstubAllGlobals());

it("speaks when the answer comes long after the tap", async () => {
  const { babble } = await import("./finiBabble");
  tap();
  babble("hello you", 1);
  expect(made.map((c) => c.state)).toEqual(["running"]);
});

it("voice and packs share one sound, so one tap is enough for both", async () => {
  const { babble } = await import("./finiBabble"), { burstSound } = await import("./packSound");
  tap(); babble("hello", 1); burstSound();
  expect(made).toHaveLength(1);
});

it("comes back after a call, a locked screen or the microphone", async () => {
  const { babble } = await import("./finiBabble");
  tap();
  made[0].state = "interrupted";
  babble("hello", 1);
  expect(made[0].state).toBe("running");
});

it("frees a sound that says it is running after another tab, once", async () => {
  await import("./finiBabble");
  tap();
  hidden = true; seen.visibilitychange(); hidden = false;
  tap(); tap();
  expect(made[0]).toMatchObject({ offs: 1, state: "running" });
});

it("stays off when it was turned off", async () => {
  muted = "1";
  const { babble } = await import("./finiBabble"), { burstSound } = await import("./packSound");
  tap(); babble("hello", 1); burstSound();
  expect(made).toHaveLength(0);
});
