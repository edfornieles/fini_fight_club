import { describe, expect, it } from "vitest";
import { checkThing } from "./thingFile";

const bytes = (...n: number[]) => new Uint8Array(n);
const words = (s: string) => new TextEncoder().encode(s);
const join = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); p.reduce((at, x) => (o.set(x, at), at + x.length), 0); return o; };
const seg = (kind: number, body: Uint8Array) => join(bytes(0xff, kind, (body.length + 2) >> 8, (body.length + 2) & 255), body);
const jpeg = (w = 64) => join(bytes(0xff, 0xd8), seg(0xe0, words("JFIF")), seg(0xe1, words("Exif GPS 51.5 school")), seg(0xc0, bytes(8, 0, 64, w >> 8, w & 255, 3)), seg(0xda, bytes(1)), bytes(1, 2, 3, 0xff, 0xd9));
function glb(change: (j: Record<string, unknown>) => void = () => {}, picture = jpeg()) {
  const json: Record<string, unknown> = {
    asset: { version: "2.0", generator: "Blender", copyright: "Real Name" }, extras: { school: "x" },
    buffers: [{ byteLength: picture.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: picture.length }],
    images: [{ bufferView: 0, mimeType: "image/jpeg" }], accessors: [{ count: 30 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }], extras: { targetNames: ["smile"], by: "Real Name" } }],
  };
  change(json);
  const text = words(JSON.stringify(json)), a = Math.ceil(text.length / 4) * 4, b = Math.ceil(picture.length / 4) * 4, head = new Uint32Array([0x46546c67, 2, 28 + a + b, a, 0x4e4f534a]);
  return join(new Uint8Array(head.buffer), text, new Uint8Array(a - text.length).fill(32), new Uint8Array(new Uint32Array([b, 0x004e4942]).buffer), picture, new Uint8Array(b - picture.length)).buffer;
}

describe("checking a 3D file somebody sends", () => {
  it("lets a plain one through, without what it says about its maker", () => {
    const t = checkThing(glb()), said = new TextDecoder("latin1").decode(t.bytes);
    expect(t.triangles).toBe(10);
    for (const gone of ["Real Name", "school", "GPS", "Blender"]) expect(said).not.toContain(gone);
    expect(said).toContain("smile");
    expect(said).toContain("JFIF");
    expect(new DataView(t.bytes).getUint32(8, true)).toBe(t.bytes.byteLength);
    expect(checkThing(t.bytes).triangles).toBe(10);
  });
  it("drops the second picture a phone hides after the first, and keeps one that arrives in several passes", () => {
    const passes = join(bytes(0xff, 0xd8), seg(0xc2, bytes(8, 0, 64, 0, 64, 3)), seg(0xda, bytes(1)), bytes(7, 0xff, 0, 8, 0xff, 0xd0, 9), seg(0xc4, bytes(0xff, 0xd9, 4)), seg(0xda, bytes(2)), bytes(5, 6, 0xff, 0xd9));
    const same = (whole: Uint8Array, part: Uint8Array) => whole.some((_, i) => part.every((b, k) => whole[i + k] === b));
    expect(same(new Uint8Array(checkThing(glb(undefined, passes)).bytes), passes)).toBe(true);
    const t = checkThing(glb(undefined, join(passes, jpeg()))), said = new TextDecoder("latin1").decode(t.bytes);
    expect(same(new Uint8Array(t.bytes), passes)).toBe(true);
    expect(said).not.toContain("GPS");
  });
  it("says what is wrong", () => {
    expect(() => checkThing(words("hello there, this is not a model").buffer)).toThrow(/isn't a GLB/);
    expect(() => checkThing(glb().slice(0, 60))).toThrow(/damaged/);
    expect(() => checkThing(glb((j) => { j.images = [{ uri: "https://spy.example/a.png" }]; }))).toThrow(/another file/);
    expect(() => checkThing(glb((j) => { j.extensionsUsed = ["KHR_draco_mesh_compression"]; }))).toThrow(/compressed/);
    expect(() => checkThing(glb((j) => { j.accessors = [{ count: 300_000 }]; }))).toThrow(/100,000 triangles/);
    expect(() => checkThing(glb((j) => { j.meshes = []; }))).toThrow(/nothing in it/);
    expect(() => checkThing(glb(undefined, jpeg(4096)))).toThrow(/4096/);
    expect(() => checkThing(glb(undefined, words("RIFFxxxxWEBPVP8 and so on")))).toThrow(/PNG or a JPG/);
    expect(() => checkThing(new ArrayBuffer(6 * 1024 * 1024))).toThrow(/5 MB/);
  });
});
