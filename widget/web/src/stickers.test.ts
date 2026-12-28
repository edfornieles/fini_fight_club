import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import moments from "../../stickers/moments.json";
import more from "../../stickers/more.json";
import { roster } from "../../../src/game/run/roster";

const at = (f: string) => new URL(`../../stickers/app/stickers/${f}`, import.meta.url);
type Pack = { identifier: string; tray_image_file: string; animated_sticker_pack: boolean; stickers: { image_file: string; emojis: string[]; accessibility_text: string }[] };
const pack = JSON.parse(readFileSync(at("contents.json"), "utf8")) as Pack;

/** The picture's size and each frame's length, read from the file itself. */
function webp(f: string) {
  const b = readFileSync(at(f)), frames: number[] = [];
  let wide = 0, tall = 0;
  for (let i = 12; i + 8 <= b.length; ) {
    const kind = b.toString("latin1", i, i + 4), long = b.readUInt32LE(i + 4);
    if (kind === "VP8X") { wide = b.readUIntLE(i + 12, 3) + 1; tall = b.readUIntLE(i + 15, 3) + 1; }
    if (kind === "ANMF") frames.push(b.readUIntLE(i + 20, 3));
    i += 8 + long + (long % 2);
  }
  return { wide, tall, frames };
}

// github.com/WhatsApp/stickers. If one sticker breaks a rule, WhatsApp turns the whole pack away.
describe("the stickers for WhatsApp", () => {
  it("are a pack it will take", () => {
    expect(pack.stickers.length).toBe(moments.length);
    expect(pack.stickers.length).toBeGreaterThanOrEqual(3);
    expect(pack.stickers.length).toBeLessThanOrEqual(30);
    expect(pack.identifier).toMatch(/^[\w. -]{1,127}$/);
    expect(statSync(at(pack.tray_image_file)).size).toBeLessThan(50 * 1024);
    const tray = readFileSync(at(pack.tray_image_file));
    expect([tray.readUInt32BE(16), tray.readUInt32BE(20)]).toEqual([96, 96]);
  });
  it.each(pack.stickers.map((s) => [s.image_file, s] as const))("%s is the right size, moves, and says what it is", (file, s) => {
    expect(existsSync(at(file))).toBe(true);
    expect(statSync(at(file)).size).toBeLessThanOrEqual(500 * 1024);
    const { wide, tall, frames } = webp(file);
    expect([wide, tall]).toEqual([512, 512]);
    expect(frames.length).toBeGreaterThan(1);
    expect(Math.min(...frames)).toBeGreaterThanOrEqual(8);
    expect(frames.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(10_000);
    expect(s.emojis.length).toBeGreaterThanOrEqual(1);
    expect(s.emojis.length).toBeLessThanOrEqual(3);
    expect(s.accessibility_text.length).toBeLessThanOrEqual(255);
  });
  it("star real Finiboos, a different one each time", () => {
    expect(new Set(moments.map((m) => m.fini)).size).toBe(moments.length);
    for (const m of moments) expect(roster.some((f) => f.tokenId === m.fini)).toBe(true);
  });
  it("have more to come, all real Finiboos, none of them twice", () => {
    expect(new Set([...moments, ...more].map((m) => m.id)).size).toBe(moments.length + more.length);
    for (const m of more) expect(roster.some((f) => f.tokenId === m.fini)).toBe(true);
  });
});
