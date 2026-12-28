/** Photographs stickers, one frame at a time: a real Finiboo on nothing, with a white edge and a word or two. See widget/scripts/stickers.mjs. */
import { AnimationMixer, DirectionalLight, HemisphereLight, type Object3D, OrthographicCamera, Quaternion, Scene, type SkinnedMesh, Vector3, WebGLRenderer, Matrix4 } from "three";
import bold from "../../stickers/bold.json";
import cast from "../../stickers/cast.json";
import events from "../../stickers/events.json";
import moments from "../../stickers/moments.json";
import fredoka from "../../../api/_lib/Fredoka-SemiBold.ttf?url";
import { type Look, wearLook } from "./faces";
import { type FaceName, finiBody, move, wear } from "./models";
import { dress, type PropName } from "./props";
import { type FxName, start } from "./stickerFx";

export type Moment = {
  id: string; fini: number; words: string; /** The same thing as people say it elsewhere. */ also?: Partial<Record<"es" | "pt", string>>; emoji: string[]; /** Read out to anyone who can't see it. */ alt: string;
  clip: string; /** Which seconds of the move, and how fast. */ from: number; secs: number; speed?: number;
  /** When each face starts, in seconds of the sticker. */ faces: [number, FaceName | Look][];
  /** The moment to stop on: WhatsApp plays a sticker a few times, then rests on its first frame. */ key?: number;
  /** Others in the picture with it: where they stand, their size, and what they do. */ friends?: { fini: number; at: [number, number]; size: number; turn?: number; clip: string; from: number; face: FaceName | Look; props?: PropName[] }[];
  props?: PropName[]; fx?: FxName[]; turn?: number; nods?: number; shakes?: number; tilts?: number; /** Show its feet, clear of the words. */ feet?: boolean; /** One paw in the air, making a point. */ point?: boolean; /** Both paws up and out: who knows? */ shrug?: boolean; /** Less light, for the white ones. */ dim?: number; /** Behind it in the GIF. */ sky: string; ink?: string;
};
const FPS = 15, S = 768, OUT = 512, BLEND = 0.4;
/** For apps with rules of their own, such as WeChat: no words, and a thinner white edge because it is shown smaller. */
const PLAIN = new URLSearchParams(location.search).has("plain"), EDGE = PLAIN ? 8 : 13;

export async function stickerShot() {
  await new FontFace("Sticker", `url(${fredoka})`).load().then((f) => document.fonts.add(f));
  const gl = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(1);
  const scene = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30), sun = new DirectionalLight("#fff6e8", 1.95), rim = new DirectionalLight("#bfe0ff", 1.1);
  const sky = new HemisphereLight("#eef6ff", "#f7e1d4", 1.3);
  sun.position.set(-3, 6.5, 6);
  rim.position.set(4.5, 3.2, -3.5);
  scene.add(sun, rim, sky);
  const aim = (x: number, y: number, wide: number, tall = wide) => {
    Object.assign(cam, { left: -wide / 2, right: wide / 2, top: tall / 2, bottom: -tall / 2 });
    cam.position.set(x + 0.4, y + 0.7, 8);
    cam.lookAt(x, y, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  };
  const draw = (w: number, h = w) => { gl.setSize(w, h, false); gl.setClearColor(0, 0); gl.render(scene, cam); return gl.domElement; };
  const page = (w: number, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

  /** Every move at ten moments, to choose from. */
  async function survey(fini: number, clip: string) {
    const body = await finiBody(fini), mixer = new AnimationMixer(body), a = await move(clip), sheet = page(1500, 175), g = sheet.getContext("2d")!;
    scene.add(body);
    aim(0, 0.95, 2.6);
    mixer.clipAction(a).play();
    for (let i = 0; i < 10; i++) {
      const t = (a.duration * i) / 10;
      mixer.setTime(t);
      g.drawImage(draw(150), i * 150, 25);
      g.fillText(t.toFixed(1), i * 150 + 4, 36);
    }
    g.font = "bold 15px sans-serif";
    g.fillText(`${clip}  ${a.duration.toFixed(1)}s`, 6, 17);
    scene.remove(body);
    return sheet.toDataURL("image/png");
  }

  async function load(name: string) {
    const [id, tongue] = name.split("."), found = [...(moments as unknown as Moment[]), ...(events as unknown as Moment[]), ...(bold as unknown as Moment[]), ...(cast as unknown as Moment[])].find((x) => x.id === id)!, it = PLAIN || tongue === "bare" ? { ...found, words: "" } : tongue ? { ...found, words: found.also![tongue as "es" | "pt"]! } : found, speed = it.speed ?? 1, frames = Math.round((it.secs / speed) * FPS), secs = frames / FPS, key = Math.round((it.key ?? 0) * FPS);
    const body = await finiBody(it.fini), mixer = new AnimationMixer(body), clip = await move(it.clip);
    // The end of the move melts into the bit just before its start, so it goes round without a jump.
    const one = mixer.clipAction(clip), two = mixer.clipAction(clip.clone());
    one.play(); two.play();
    one.setEffectiveTimeScale(1); two.setEffectiveTimeScale(1);
    const light = it.dim ?? 0.94;
    sun.intensity = 1.95 * light; rim.intensity = 1.1 * light; sky.intensity = 1.3 * light;
    body.rotation.y = it.turn ?? 0;
    scene.add(body);
    mixer.setTime(0);
    const worn = it.props ? dress(body, it.props) : null, fx = start(it.fx ?? []), rest = new Matrix4();
    let head: Object3D | undefined;
    body.traverse((o) => { const s = (o as SkinnedMesh).skeleton, i = s?.bones.findIndex((b) => b.name === "Fin_Bone_Head") ?? -1; if (i >= 0 && !head) { head = s.bones[i]; rest.copy(s.boneInverses[i]); } });
    for (const f of fx) { if (f.fx.on === "head" && head) { f.hold.matrixAutoUpdate = false; body.add(f.hold); } else scene.add(f.hold); }
    const friends = await Promise.all((it.friends ?? []).map(async (f) => {
      const who = await finiBody(f.fini), mix = new AnimationMixer(who), does = await move(f.clip), a = mix.clipAction(does), b = mix.clipAction(does.clone());
      a.play(); b.play(); a.setEffectiveTimeScale(1); b.setEffectiveTimeScale(1);
      who.position.set(f.at[0], 0, f.at[1]); who.scale.multiplyScalar(f.size); who.rotation.y = f.turn ?? 0;
      scene.add(who); mix.setTime(0);
      const things = f.props ? dress(who, f.props) : null;
      return (t: number, u: number, k: number) => {
        a.time = Math.min(does.duration - 0.001, f.from + t * speed); b.time = Math.max(0, f.from + (t - secs) * speed);
        a.setEffectiveWeight(1 - k); b.setEffectiveWeight(k); mix.update(0); who.updateWorldMatrix(true, true);
        if (typeof f.face === "string") wear(who, f.face); else wearLook(who, f.face);
        things?.tick(u, u);
      };
    }));
    const neck = body.getObjectByName("Fin_Bone_Neck"), was = neck?.quaternion.clone();
    const _p = new Quaternion(), _q = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), inv = new Matrix4();
    const turnNeck = (axis: Vector3, by: number) => { if (!neck?.parent) return; neck.parent.getWorldQuaternion(_p); neck.quaternion.premultiply(_p.clone().invert().multiply(_q.setFromAxisAngle(axis, by)).multiply(_p)); neck.updateWorldMatrix(false, true); };

    const arms = (["R", "L"] as const).map((k) => [body.getObjectByName(`Fin_Bone_UpperArm_${k}`), body.getObjectByName(`Fin_Bone_Hand_${k}`)] as const), a = new Vector3(), b = new Vector3(), up = new Vector3();
    /** Turns a whole arm so that its paw lies this way from the shoulder. */
    const reach = (which: 0 | 1, x: number, y: number, z: number) => {
      const [arm, paw] = arms[which];
      if (!arm?.parent || !paw) return;
      paw.getWorldPosition(b).sub(arm.getWorldPosition(a)).normalize();
      _q.setFromUnitVectors(b, up.set(x, y, z).normalize());
      arm.parent.getWorldQuaternion(_p);
      arm.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p));
      arm.updateWorldMatrix(false, true);
    };

    const at = (i: number) => {
      const t = ((i + key) % frames) / FPS, u = t / secs, w = Math.max(0, (t - (secs - BLEND)) / BLEND), k = w * w * (3 - 2 * w);
      if (neck && was) neck.quaternion.copy(was);
      one.time = Math.min(clip.duration - 0.001, it.from + t * speed);
      two.time = Math.max(0, it.from + (t - secs) * speed);
      one.setEffectiveWeight(1 - k);
      two.setEffectiveWeight(k);
      mixer.update(0);
      body.updateWorldMatrix(true, true);
      if (it.nods) turnNeck(X, 0.12 + Math.sin(u * Math.PI * 2 * it.nods) * 0.26);
      if (it.shakes) turnNeck(Y, Math.sin(u * Math.PI * 2 * it.shakes) * 0.55);
      if (it.tilts) turnNeck(Z, Math.sin(u * Math.PI * 2 * it.tilts) * 0.17);
      if (it.point) reach(0, -0.5, 0.85 + Math.sin(u * Math.PI * 8) * 0.22, 0.35);
      if (it.shrug) for (const k of [0, 1] as const) reach(k, k ? 1 : -1, 0.1 + Math.max(0, Math.sin(u * Math.PI * 2)) * 0.6, 0.35);
      let face = it.faces[0][1];
      for (const [from, f] of it.faces) if (t >= from) face = f;
      if (typeof face === "string") wear(body, face); else wearLook(body, face);
      worn?.tick(u, u);
      for (const f of friends) f(t, u, k);
      for (const f of fx) {
        f.fx.tick(f.object, u);
        f.object.traverse((o) => { if (o !== f.object) o.visible = Math.abs(o.scale.x) > 0.25; }); // or a speck would get a white edge of its own
        if (f.fx.on === "head" && head) { f.hold.matrix.multiplyMatrices(inv.copy(body.matrixWorld).invert(), head.matrixWorld).multiply(rest); f.hold.matrixWorldNeedsUpdate = true; f.hold.updateMatrixWorld(true); }
      }
    };

    // Find how much room it takes over the whole move, then fill the sticker with exactly that.
    const LOOK = 160, WIDE = 6, probe = page(LOOK).getContext("2d", { willReadFrequently: true })!;
    let x0 = LOOK, x1 = 0, y0 = LOOK, y1 = 0;
    aim(0, 1, WIDE);
    for (let i = 0; i < frames; i += 2) {
      at(i);
      probe.clearRect(0, 0, LOOK, LOOK);
      probe.drawImage(draw(LOOK), 0, 0);
      const d = probe.getImageData(0, 0, LOOK, LOOK).data;
      for (let y = 0, p = 3; y < LOOK; y++) for (let x = 0; x < LOOK; x++, p += 4) if (d[p] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    const per = WIDE / LOOK, left = (x0 - 1) * per - WIDE / 2, right = (x1 + 2) * per - WIDE / 2, top = 1 + WIDE / 2 - (y0 - 1) * per, bottom = 1 + WIDE / 2 - (y1 + 2) * per;
    const lines = it.words.split("\n"), wordsTall = !it.words ? 0 : lines.length > 1 ? 212 : 140, over = !it.words ? 0 : it.feet ? -8 : 34; // the words stand on its toes
    const across = S - EDGE * 2 - 6, tall = S - EDGE * 2 - 6 - wordsTall + over, unit = Math.max((right - left) / across, (top - bottom) / tall);
    const slack = Math.max(0, tall - (top - bottom) / unit) / 2, under = wordsTall - over + EDGE + 3 + slack; // what is left over goes above and below
    const midX = (left + right) / 2, midY = bottom - under * unit + (S * unit) / 2;
    aim(midX, midY, S * unit);

    /** Its words: fat, with their own white edge. They bob a little. */
    const say = (g: CanvasRenderingContext2D, i: number, edge: string) => {
      if (!it.words) return;
      let px = lines.length > 1 ? 92 : 118;
      const font = () => { g.font = `600 ${px}px Sticker`; };
      font();
      while (lines.some((l) => g.measureText(l).width > S - 62)) { px -= 2; font(); }
      const t = ((i + key) % frames) / frames;
      g.save();
      g.translate(S / 2, S - 44 - ((lines.length > 1 ? 92 : 118) - px) * 0.32 - slack);
      g.rotate(Math.sin(t * Math.PI * 2) * 0.018);
      g.scale(1 + Math.sin(t * Math.PI * 4) * 0.012, 1 + Math.sin(t * Math.PI * 4) * 0.012);
      g.textAlign = "center";
      g.lineJoin = "round";
      g.strokeStyle = edge;
      g.lineWidth = px * 0.17 + EDGE * 1.5;
      lines.forEach((l, k) => g.strokeText(l, 0, (k + 1 - lines.length) * px * 0.96));
      g.fillStyle = it.ink ?? "#2b1f4d";
      lines.forEach((l, k) => g.fillText(l, 0, (k + 1 - lines.length) * px * 0.96));
      g.restore();
    };
    const plain = page(S), edge = page(S), whole = page(S), out = page(OUT);
    const shoot = (i: number, kind: "sticker" | "gif" | "bare") => {
      at(i);
      const p = plain.getContext("2d")!, e = edge.getContext("2d")!, w = whole.getContext("2d")!, o = out.getContext("2d")!;
      p.clearRect(0, 0, S, S);
      p.drawImage(draw(S), 0, 0);
      if (kind === "bare") return plain.toDataURL("image/png"); // no edge at all, and full size
      e.globalCompositeOperation = "source-over";
      e.clearRect(0, 0, S, S);
      for (let a = 0; a < 32; a++) e.drawImage(plain, Math.cos((a / 16) * Math.PI) * EDGE, Math.sin((a / 16) * Math.PI) * EDGE);
      e.globalCompositeOperation = "source-in";
      e.fillStyle = "#fff";
      e.fillRect(0, 0, S, S);
      w.clearRect(0, 0, S, S);
      if (kind === "gif") {
        w.fillStyle = it.sky;
        w.fillRect(0, 0, S, S);
        w.fillStyle = "rgba(255,255,255,.28)";
        w.beginPath();
        w.arc(S / 2, S * 0.46, S * 0.42, 0, Math.PI * 2);
        w.fill();
      }
      for (let k = 0; k < 3; k++) w.drawImage(edge, 0, 0); // three times, so its soft rim is solid white and not grey
      w.drawImage(plain, 0, 0);
      say(w, i, "#fff");
      o.clearRect(0, 0, OUT, OUT);
      o.imageSmoothingQuality = "high";
      o.drawImage(whole, 0, 0, OUT, OUT);
      return out.toDataURL("image/png");
    };
    return { frames, shoot };
  }
  let now: Awaited<ReturnType<typeof load>>;
  Object.assign(window, { __survey: survey, __load: async (id: string) => (now = await load(id)).frames, __shoot: (i: number, kind: "sticker" | "gif" | "bare") => now.shoot(i, kind) });
}
