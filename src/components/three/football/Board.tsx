/** The scoreboard: painted wood, with numbers on plates that somebody turns by hand. And the last few results, as pennants on a string:
 *  a star for a win, a stripe for a draw, and one with a knot in it for the others. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, DoubleSide, type Group, MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, SRGBColorSpace } from "three";
import type { Gust } from "../PaintedMeadow";
import { useDrawn } from "../weather/kit";
import { type Game, inkOn, notice } from "./days";

const FONT = "'Familjen Grotesk', system-ui, sans-serif";
function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** As big as it can be and still fit. */
function fitted(c: CanvasRenderingContext2D, text: string, x: number, y: number, wide: number, size: number) {
  c.font = `700 ${size}px ${FONT}`;
  const w = c.measureText(text).width;
  if (w > wide) c.font = `700 ${Math.max(size * 0.5, (size * wide) / w)}px ${FONT}`;
  let s = text;
  while (s.length > 3 && c.measureText(s).width > wide) s = s.slice(0, -2).trimEnd() + "…";
  c.fillText(s, x, y);
}

export type Told = { /** Numbers, or not yet. */ shown: boolean };
export function Board({ game, shown, lit, onFlip, onPress }: { game: Game; /** The score is up. */ shown: boolean; lit: string; onFlip: () => void; onPress: () => void }) {
  const rows = useMemo(() => { const us = { name: game.us, c: game.colours[0], goals: game.score?.[0] }, foe = { name: game.foe, c: "#a9b4c4", goals: game.score?.[1] }; return game.home ? [us, foe] : [foe, us]; }, [game]);
  const face = useDrawn(() => canvas(768, 470, (c) => {
    c.fillStyle = "#2f5c50"; c.fillRect(0, 0, 768, 470);
    for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.06)"; c.fillRect(0, i * 94, 768, 94); c.fillStyle = "rgba(0,0,0,.14)"; c.fillRect(0, i * 94, 768, 3); }
    c.textBaseline = "middle";
    rows.forEach((r, i) => {
      const y = 86 + i * 142;
      c.fillStyle = r.c; c.beginPath(); c.roundRect(30, y - 44, 30, 88, 12); c.fill();
      c.fillStyle = "#fff8e6"; c.textAlign = "left"; fitted(c, (r.name || "–").toUpperCase(), 80, y + 4, 482, 66);
    });
    c.fillStyle = "#fff3cf"; c.beginPath(); c.roundRect(24, 354, 720, 92, 20); c.fill();
    c.fillStyle = "#4b3a35"; c.textAlign = "center"; fitted(c, notice(game), 384, 403, 660, 56);
  }), [rows, game]);
  const plate = (text: string) => canvas(128, 128, (c) => { c.fillStyle = "#fffaf0"; c.beginPath(); c.roundRect(0, 0, 128, 128, 22); c.fill(); c.fillStyle = "rgba(75,58,53,.16)"; c.fillRect(0, 62, 128, 4); c.fillStyle = "#3b3040"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 ${text.length > 1 ? 82 : 104}px ${FONT}`; c.fillText(text, 64, 70); });
  const blank = useDrawn(() => plate("–"), []), one = useDrawn(() => plate(String(rows[0].goals ?? "–")), [rows]), two = useDrawn(() => plate(String(rows[1].goals ?? "–")), [rows]);
  const wood = useDrawn(() => new MeshStandardMaterial({ color: "#a87c56", roughness: 0.85 }), []);
  const flat = (t: CanvasTexture) => new MeshBasicMaterial({ map: t, color: lit, toneMapped: false, fog: false, transparent: true });
  const front = useDrawn(() => flat(face), [face, lit]), p1 = useDrawn(() => flat(blank), [blank, lit]), p2 = useDrawn(() => flat(blank), [blank, lit]);
  const turn = useRef<(Group | null)[]>([]), st = useRef({ at: [9, 9], was: false }).current;
  useEffect(() => { // already up when you arrive? then nobody turns anything
    st.at = shown ? [0, -0.55] : [9, 9];
    if (!shown) { p1.map = p2.map = blank; }
  }, [shown, rows, st, p1, p2, blank]);
  useFrame((_, dt) => {
    [p1, p2].forEach((p, i) => {
      const was = st.at[i], g = turn.current[i];
      if (!g) return;
      if (was < 9) st.at[i] = was + Math.min(dt, 0.05);
      const u = st.at[i], half = 0.13;
      if (shown && was < half && u >= half) { p.map = i ? two : one; p.needsUpdate = true; if (rows[i].goals !== undefined) onFlip(); }
      g.rotation.x = u <= 0 || u > half * 6 ? 0 : u < half ? (u / half) * 1.5 : Math.cos(((u - half) / (half * 5)) * Math.PI * 2.5) * -1.5 * Math.exp(-(u - half) * 6);
    });
  });
  return (
    <group position={[1.32, 2.78, -4]} rotation-y={-0.12}>
      {[-0.74, 0.74].map((x) => <mesh key={x} position={[x, -1.35, -0.06]} material={wood} raycast={() => null}><boxGeometry args={[0.1, 3, 0.09]} /></mesh>)}
      <mesh material={wood} onPointerDown={(e) => { e.stopPropagation(); onPress(); }}><boxGeometry args={[2.02, 1.28, 0.08]} /></mesh>
      <mesh position={[0, 0.7, 0.03]} material={wood} raycast={() => null}><boxGeometry args={[2.2, 0.09, 0.26]} /></mesh>
      <mesh position-z={0.045} material={front} raycast={() => null}><planeGeometry args={[1.88, 1.15]} /></mesh>
      {[0, 1].map((i) => (
        <group key={i} ref={(g) => void (turn.current[i] = g)} position={[0.665, 0.365 - i * 0.348, 0.07]}>
          <mesh material={i ? p2 : p1} raycast={() => null}><planeGeometry args={[0.31, 0.31]} /></mesh>
        </group>
      ))}
    </group>
  );
}

const kite = (w: number, h: number) => { const s = new Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, -h); return new ShapeGeometry(s); };
export function Pennants({ form, colours, lit, gust }: { form: string; colours: [string, string]; lit: string; gust: Gust }) {
  const all = useRef<Group>(null), list = [...form].slice(-5), [a] = colours;
  const cloth = useDrawn(() => kite(0.36, 0.5), []), limp = useDrawn(() => kite(0.3, 0.38), []);
  const mark = (is: string) => canvas(96, 128, (c) => {
    const base = is === "W" ? a : is === "D" ? "#fff6df" : "#8f9ab4";
    c.fillStyle = base; c.fillRect(0, 0, 96, 128);
    c.fillStyle = "rgba(255,255,255,.28)"; c.fillRect(0, 0, 96, 12);
    if (is === "W") { c.fillStyle = inkOn(base) === "#ffffff" ? "#ffe27a" : "#e8553f"; c.beginPath(); for (let i = 0; i < 10; i++) c.lineTo(48 + Math.sin((i * Math.PI) / 5) * (i % 2 ? 9 : 21), 40 - Math.cos((i * Math.PI) / 5) * (i % 2 ? 9 : 21)); c.fill(); }
    if (is === "D") { c.fillStyle = a; c.fillRect(0, 32, 96, 15); }
  });
  const skins = useDrawn(() => {
    const m = Object.fromEntries(["W", "D", "L"].map((k) => { const map = mark(k), uvs = map; uvs.repeat.set(2.7, 2); uvs.offset.set(0.5, 1); return [k, new MeshBasicMaterial({ map, color: lit, side: DoubleSide, toneMapped: false, fog: false })]; })) as Record<string, MeshBasicMaterial>;
    return Object.assign(m, { dispose: () => { for (const k of ["W", "D", "L"]) { m[k].map?.dispose(); m[k].dispose(); } } }) as unknown as Record<string, MeshBasicMaterial> & { dispose(): void };
  }, [a, lit]);
  const rope = useDrawn(() => new MeshBasicMaterial({ color: "#7a6a58", toneMapped: false, fog: false }), []);
  useFrame(({ clock }) => all.current?.children.forEach((f, i) => { const t = clock.elapsedTime; f.rotation.x = Math.sin(t * 2.1 + i * 0.8) * 0.16 + gust.value * 0.5; f.rotation.z = Math.sin(t * 1.3 + i) * 0.05 + (list[i] === "L" ? 0.22 : 0) + gust.value * 0.25; }));
  if (!list.length) return null;
  const from = -2.55, to = 0.36, high = (x: number) => { const u = (x - from) / (to - from); return 3.3 - Math.sin(u * Math.PI) * 0.22; };
  return (
    <group position-z={-4.1}>
      {Array.from({ length: 14 }, (_, i) => { const x = from + ((i + 0.5) / 14) * (to - from), w = (to - from) / 14, k = (high(x + w / 2) - high(x - w / 2)) / w; return <mesh key={i} position={[x, high(x), 0]} rotation-z={Math.atan(k)} material={rope} raycast={() => null}><planeGeometry args={[w * 1.06, 0.016]} /></mesh>; })}
      <group ref={all}>
        {list.map((is, i) => {
          const x = from + 0.55 + (i + 0.5 - list.length / 2 + 2.5 - 0.5) * 0.5, last = i === list.length - 1;
          return (
            <group key={i} position={[x, high(x), 0.01]} scale={last ? 1.25 : 1}>
              <mesh geometry={is === "L" ? limp : cloth} material={skins[is] ?? skins.D} raycast={() => null} />
              {is === "L" && <mesh position={[0, -0.13, 0.01]} material={rope} raycast={() => null}><planeGeometry args={[0.24, 0.035]} /></mesh>}
            </group>
          );
        })}
      </group>
    </group>
  );
}
