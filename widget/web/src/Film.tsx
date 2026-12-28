/** The home scene with its clock worked by hand, so scripts/film.mjs can take every frame of it, however slow the computer.
 *  `?film=1&fini=1077&sky=rain&mood=happy&phase=day&panel=&pose=&guest=1068&out=pond,gnome&gift=cake`
 *  or `?film=1&fini=1077&move=fin_dance` for one move on a plain ground. Never reached in the app. */
import { useEffect, useMemo, useRef } from "react";
import { advance, Canvas } from "@react-three/fiber";
import { Vector3 } from "three";
import { type DayPart, isDark } from "../../../src/lib/dayparts";
import { Actor, type ActorApi } from "./Actor";
import { Camera } from "./camera";
import { HomeScene, type Panel } from "./HomeScene";
import { move } from "./models";
import { isSoul, type Soul, soulPhase } from "../../../src/components/three/soul/states";
import { DAYS } from "./SoulLife";
import { sound, type Air } from "./sound";
import type { Sport } from "../../../src/components/three/football/sports";
import { gameFor, lifeFor, moneyFor } from "./HomeScene";
import { PLAYING } from "./FootballLife";
import { GAMES } from "./pretend";
import { LIVING } from "./MoneyLife";
import type { Sleep } from "./bedtime";
import type { Season, Special } from "./seasons";
import type { Spell } from "./life";
import type { Mood } from "./native";
import type { Pose } from "./props";
import type { FindId } from "./trips";

const NONE: string[] = [], NUMBERS: number[] = [];

declare global { interface Window { __ready?: () => boolean; __to?: (seconds: number, draw: boolean) => void; __long?: number; __listen?: (seconds: number) => Promise<string>; __shot?: (type?: string, quality?: number) => string } }

/** Plays the film's sounds again with the clock worked by hand, into a WAV file. */
async function listen(seconds: number, air: Air | null) {
  const rate = 44100, a = new OfflineAudioContext(2, seconds * rate, rate), later: { at: number; run: () => void }[] = [], real = { Audio: window.AudioContext, wait: window.setTimeout };
  let now = 0;
  Object.defineProperties(a, { currentTime: { get: () => now }, state: { get: () => "running" } });
  const { sound: again, ambience } = (await import(/* @vite-ignore */ `/src/sound.ts?${"film"}`)) as typeof import("./sound");
  window.AudioContext = function () { return a; } as never;
  window.setTimeout = ((run: () => void, ms: number) => later.push({ at: now + ms / 1000, run })) as never;
  if (air) ambience(air);
  for (const h of heard) later.push({ at: h.at, run: () => (again[h.name] as (...x: unknown[]) => void)(...h.args) });
  while (later.length) {
    later.sort((x, y) => x.at - y.at);
    const next = later.shift()!;
    if (next.at >= seconds) break;
    now = next.at;
    next.run();
  }
  Object.assign(window, { AudioContext: real.Audio, setTimeout: real.wait });
  const b = await a.startRendering(), n = b.length, v = new DataView(new ArrayBuffer(44 + n * 4)), text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, n * 4, true);
  const l = b.getChannelData(0), r = b.getChannelData(1), clip = (x: number) => Math.max(-1, Math.min(1, x)) * 32767;
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, clip(l[i]), true); v.setInt16(46 + i * 4, clip(r[i]), true); }
  return new Promise<string>((ok) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.readAsDataURL(new Blob([v])); });
}
type Sound = keyof typeof sound;
const heard: { at: number; name: Sound; args: unknown[] }[] = [];
let clock = 0;

/** `hand=head`, `tummy`, `paw` or `tap`: someone touches it from the second second to the seventh. */
let down = false;
function hand(what: string | null, s: number, on: HTMLCanvasElement, a: ActorApi | null) {
  if (what === "ball" && s > 3) { if (down) return; down = true; const r = on.getBoundingClientRect(), wide = r.width / r.height > 1; on.dispatchEvent(new PointerEvent("pointerdown", { clientX: r.left + r.width * (wide ? 0.43 : 0.345), clientY: r.top + r.height * (wide ? 0.82 : 0.735), bubbles: true, pointerId: 1 })); return; } // the ball at the ground, once
  if (!what || !a || what === "ball" || s < 2 || (what === "tap" && s > 2.2) || (s > 7 && !down)) return;
  const over = s > 7 || (what === "tap" && down), r = on.getBoundingClientRect(), side = what === "head" || what === "tummy" ? Math.sin((s - 2) * 7) * 0.12 : what === "paw" ? 0.17 : 0;
  const x = r.left + r.width * (0.5 + side), y = r.top + r.height * (what === "head" ? 0.42 : what === "paw" ? 0.6 : 0.6);
  const send = (type: string) => on.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerId: 1 }));
  if (over) { send("pointerup"); down = false; } else { send(down ? "pointermove" : "pointerdown"); down = true; }
}

export function Film() {
  const p = new URLSearchParams(location.search), actor = useRef<ActorApi | null>(null), other = useRef<ActorApi | null>(null), only = p.get("move"), fini = Number(p.get("fini") ?? 1077), mood = (p.get("mood") ?? "happy") as Mood;
  /** Add us=, foe=, sport=, score=2,1 and away=1 to see real names and colours. */
  const acted = useMemo(() => { const g = GAMES[p.get("game") ?? ""]?.game, n = p.get("score")?.split(",").map(Number); return g && { ...g, us: p.get("us") ?? g.us, foe: p.get("foe") ?? g.foe, sport: (p.get("sport") ?? g.sport) as Sport | undefined, home: !p.has("away"), score: n ? ([n[0], n[1]] as [number, number]) : g.score }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const series = useMemo(() => new URLSearchParams(location.search).get("series")?.split(",").map(Number) ?? NUMBERS, []);
  useEffect(() => { if (only) void move(only).then((c) => { window.__long = c.duration; }); }, [only]);
  useEffect(() => { for (const name of Object.keys(sound) as Sound[]) sound[name] = ((...args: unknown[]) => { heard.push({ at: clock, name, args }); }) as never; }, []);
  return (
    <Canvas flat shadows="soft" dpr={1} frameloop="never" gl={{ preserveDrawingBuffer: true, antialias: true }} style={{ position: "fixed", inset: 0 }} camera={{ position: [0, 1.5, 6.6], fov: 40 }}
      onCreated={({ gl }) => {
        window.__ready = () => !!actor.current?.paw("R", new Vector3());
        // A frame nobody will look at still has to happen, but needn't be drawn: that is nearly all of the time it takes.
        const draw = gl.render.bind(gl);
        let drawing = true;
        gl.render = (scene, camera) => { if (drawing) draw(scene, camera); else scene.updateMatrixWorld(); };
        window.__to = (s, d) => { hand(p.get("hand"), s, gl.domElement, actor.current); drawing = d; clock = s; advance(s); };
        const phase = (p.get("phase") ?? "day") as DayPart, money = moneyFor(p.get("source") ?? "", p.get("sky") ?? "rain", p.get("pose") ?? undefined, series), game = gameFor(p.get("source") ?? "", p.get("sky") ?? "rain", acted);
        const soul = isSoul(p.get("pose") ?? undefined) ? (p.get("pose") as Soul) : null;
        window.__listen = (s) => listen(s, soul ? DAYS[soul].air ?? (isDark(soulPhase(soul, phase)) ? "stars" : "sun") : game ? PLAYING[game.kind].air : money ? LIVING[money].air[isDark(phase) ? 1 : 0] : lifeFor("weather", p.get("sky") ?? "rain", phase));
        window.__shot = (type = "image/jpeg", quality = 0.9) => gl.domElement.toDataURL(type, quality);
      }}>
      {only ? (
        <>
          <color attach="background" args={["#e9eef5"]} />
          <Camera at={[0, 1.7, 7]} look={[0, 1.15, 0]} across={3.7} sway={0} snap />
          <hemisphereLight args={["#eef6ff", "#f7e1d4", 1.3]} />
          <directionalLight position={[-3, 6.5, 6]} intensity={1.95} color="#fff6e8" />
          <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[1.25, 48]} /><meshBasicMaterial color="#cfd8e6" toneMapped={false} /></mesh>
          <Actor ref={actor} fini={fini} mood={mood} stance={only} />
        </>
      ) : <HomeScene fini={fini} mood={mood} source={p.get("source") ?? "weather"} sky={p.get("sky") ?? "rain"} spell={(p.get("spell") ?? "") as Spell} series={series} game={acted} year={{ season: (p.get("season") ?? null) as Season | null, special: (p.get("special") ?? "") as Special }} panel={(p.get("panel") ?? "") as Panel} phase={(p.get("phase") ?? "day") as DayPart} lift={0}
        actor={actor} onStroke={() => {}} treats={[]} onFeed={() => true} guest={Number(p.get("guest") ?? 0)} guestMood="happy" guestActor={other} onPoke={() => {}} ball="star" onBall={() => {}} out={(p.get("out")?.split(",") ?? NONE) as FindId[]} sleep={(p.get("sleep") ?? "") as Sleep} visit={String(fini)} onSees={() => {}} onUp={() => {}} gift={(p.get("gift") ?? null) as FindId | null} pose={(p.get("pose") ?? undefined) as Pose | Soul | undefined} />}
    </Canvas>
  );
}
