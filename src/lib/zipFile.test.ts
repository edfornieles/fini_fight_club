import { describe, expect, it } from "vitest";
import { deflateRawSync } from "node:zlib";
import { counted, readZip, takeOut } from "./zipFile";

const u16 = (n: number) => [n & 255, (n >> 8) & 255], u32 = (n: number) => [...u16(n & 65535), ...u16(n >>> 16)];
function zip(files: [string, string][], flags = 0) {
  let at = 0;
  const body: number[] = [], list: number[] = [];
  for (const [name, text] of files) {
    const n = [...new TextEncoder().encode(name)], d = [...deflateRawSync(Buffer.from(text))];
    body.push(...u32(0x04034b50), ...u16(20), ...u16(flags), ...u16(8), ...u32(0), ...u32(0), ...u32(d.length), ...u32(text.length), ...u16(n.length), ...u16(0), ...n, ...d);
    list.push(...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(flags), ...u16(8), ...u32(0), ...u32(0), ...u32(d.length), ...u32(text.length), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(at), ...n);
    at = body.length;
  }
  return new Blob([new Uint8Array([...body, ...list, ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(list.length), ...u32(body.length), ...u16(0)])]);
}

describe("the files people send with a game", () => {
  it("lists what is inside and takes one out", async () => {
    const z = zip([["game/", ""], ["game/a.glb", "model"], ["game/b.PNG", "p"], ["game/index.html", "x".repeat(5000)], ["__MACOSX/a", "x"], ["game/.DS_Store", "x"]]), all = await readZip(z);
    expect(counted(all)).toBe("1 model, 1 picture, 1 other file");
    expect(new TextDecoder().decode(await takeOut(z, all[0], 100))).toBe("model");
    await expect(takeOut(z, all[2], 1000)).rejects.toThrow("too big");
  });
  it("says what is wrong", async () => {
    await expect(readZip(new Blob(["hello, this is not a zip at all, sorry"]))).rejects.toThrow(/Compress/);
    await expect(readZip(zip([["Game.app/Contents/x", "x"]]))).rejects.toThrow(/program/);
    await expect(readZip(zip([["a/setup.EXE", "x"]]))).rejects.toThrow(/program/);
    await expect(readZip(zip([["a/.env.local", "x"]]))).rejects.toThrow(/passwords/);
    await expect(readZip(zip([["a/node_modules/x.js", "x"]]))).rejects.toThrow(/node_modules/);
    await expect(readZip(zip([["a.txt", "x"]], 1))).rejects.toThrow(/password/);
    await expect(readZip(zip([]))).rejects.toThrow(/nothing/);
  });
});
