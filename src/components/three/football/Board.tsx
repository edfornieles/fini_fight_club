/** The scoreboard: painted wood, with numbers on plates that somebody turns by hand. And the last few results, as pennants on a string:
 *  a star for a win, a stripe for a draw, and one with a knot in it for the others. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CanvasTexture, DoubleSide, type Group, MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, SRGBColorSpace, Vector3 } from "three";
import type { Gust } from "../PaintedMeadow";
import { useDrawn } from "../weather/kit";
import { type Colours, type Game, inkOn, notice } from "./days";
import { FACTS } from "./sports";
import { tabOf } from "./teams";

/** Where it hangs, how tall it is, and how far down it each team is (of 520). */
const BOARD: [number, number, number] = [1.06, 2.95, -4], TALL = 1.2, ROW = [208, 398];
/** On a wide screen it stands further over, clear of what the Finiboo says. On a narrow one it goes up instead. */
export const useRoom = () => (useThree((s) => s.size.width > s.size.height * 1.3) ? 0.5 : 0);

/** Its nearest corner to whoever stands in the middle, roof and all: where a speech bubble has to stop. */
export const cornerOf = (room: number, at: Vector3) => at.set(-(TALL * 1.923 + 0.34) / 2, 0, 0.16).applyAxisAngle(UP, TURN).add(where.set(BOARD[0] + room, BOARD[1] + (room ? 0 : 0.3), BOARD[2]));
const UP = new Vector3(0, 1, 0), TURN = -0.12, where = new Vector3();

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
/** As big as it can be and still fit, on two lines if that lets it be bigger. Nobody's name is ever cut short. */
function fitted(c: CanvasRenderingContext2D, text: string, x: number, y: number, wide: number, size: number, small = size) {
  const at = (px: number, s: string) => { c.font = `700 ${px}px ${FONT}`; return c.measureText(s).width; };
  const one = Math.min(size, (size * wide) / at(size, text)), words = text.split(" ");
  let best = { px: one, lines: [text], uneven: 0 };
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")], long = lines.map((l) => at(small, l)), px = Math.min(small, (small * wide) / Math.max(...long)), uneven = Math.abs(long[0] - long[1]) + (lines[1].startsWith("CITY ") ? 9999 : 0); // Kansas City is one place
    if (small < size && (px > best.px + 0.5 || (best.lines.length > 1 && px > best.px - 0.5 && uneven < best.uneven))) best = { px, lines, uneven };
  }
  c.font = `700 ${best.px}px ${FONT}`;
  best.lines.forEach((l, i) => c.fillText(l, x, y + (i - (best.lines.length - 1) / 2) * best.px * 1.02));
}

export type Told = { /** Numbers, or not yet. */ shown: boolean };
export function Board({ game, shown, lit, onFlip, onPress }: { game: Game; /** The score is up. */ shown: boolean; lit: string; onFlip: () => void; onPress: () => void }) {
  const sport = game.sport ?? "soccer", three = sport === "basketball", room = useRoom(); // scores in the hundreds
  const rows = useMemo(() => {
    const us = { name: game.us, c: [game.colours[0], game.colours[1]], goals: game.score?.[0] }, foe = { name: game.foe, c: tabOf(game.foe, sport), goals: game.score?.[1] };
    return game.home !== FACTS[sport].visitorsFirst ? [us, foe] : [foe, us];
  }, [game, sport]);
  const face = useDrawn(() => canvas(1000, 520, (c) => {
    c.fillStyle = "#2f5c50"; c.fillRect(0, 0, 1000, 520);
    for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.06)"; c.fillRect(0, i * 104, 1000, 104); c.fillStyle = "rgba(0,0,0,.14)"; c.fillRect(0, i * 104, 1000, 3); }
    c.textBaseline = "middle";
    c.fillStyle = "#fff3cf"; c.beginPath(); c.roundRect(24, 20, 952, 92, 22); c.fill();
    c.fillStyle = "#4b3a35"; c.textAlign = "center"; fitted(c, notice(game), 500, 70, 880, 62);
    rows.forEach((r, i) => {
      const y = ROW[i];
      c.save(); c.beginPath(); c.roundRect(26, y - 72, 44, 144, 14); c.clip();
      c.fillStyle = r.c[0]; c.fillRect(26, y - 72, 44, 144); c.fillStyle = r.c[1]; c.fillRect(56, y - 72, 14, 144); c.restore();
      c.strokeStyle = "rgba(255,248,230,.55)"; c.lineWidth = 3; c.beginPath(); c.roundRect(26, y - 72, 44, 144, 14); c.stroke();
      c.fillStyle = "#fff8e6"; c.textAlign = "left"; fitted(c, (r.name || "–").toUpperCase(), 92, y + 4, three ? 650 : 705, 78, 68);
    });
  }), [rows, game]);
  const across = three ? 210 : 158;
  const plate = (text: string) => canvas(across, 158, (c) => { c.fillStyle = "#fffaf0"; c.beginPath(); c.roundRect(0, 0, across, 158, 26); c.fill(); c.fillStyle = "rgba(75,58,53,.16)"; c.fillRect(0, 77, across, 4); c.fillStyle = "#3b3040"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 ${text.length > 1 ? 112 : 130}px ${FONT}`; c.fillText(text, across / 2, 87, across - 14); });
  const blank = useDrawn(() => plate("–"), [across]), one = useDrawn(() => plate(String(rows[0].goals ?? "–")), [rows]), two = useDrawn(() => plate(String(rows[1].goals ?? "–")), [rows]);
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
    <group position={[BOARD[0] + room, BOARD[1] + (room ? 0 : 0.3), BOARD[2]]} rotation-y={TURN}>
      {[-0.86, 0.86].map((x) => <mesh key={x} position={[x, -1.4, -0.06]} material={wood} raycast={() => null}><boxGeometry args={[0.1, 3, 0.09]} /></mesh>)}
      <mesh material={wood} onPointerDown={(e) => { e.stopPropagation(); onPress(); }}><boxGeometry args={[TALL * 1.923 + 0.14, TALL + 0.14, 0.08]} /></mesh>
      <mesh position={[0, TALL / 2 + 0.11, 0.03]} material={wood} raycast={() => null}><boxGeometry args={[TALL * 1.923 + 0.34, 0.09, 0.26]} /></mesh>
      <mesh position-z={0.045} material={front} raycast={() => null}><planeGeometry args={[TALL * 1.923, TALL]} /></mesh>
      {[0, 1].map((i) => (
        <group key={i} ref={(g) => void (turn.current[i] = g)} position={[((976 - across / 2) / 520) * TALL - TALL * 0.9615, (0.5 - ROW[i] / 520) * TALL, 0.07]}>
          <mesh material={i ? p2 : p1} raycast={() => null}><planeGeometry args={[(across / 520) * TALL, (158 / 520) * TALL]} /></mesh>
        </group>
      ))}
    </group>
  );
}

const kite = (w: number, h: number) => { const s = new Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, -h); return new ShapeGeometry(s); };
export function Pennants({ form, colours, lit, gust }: { form: string; colours: Colours; lit: string; gust: Gust }) {
  const all = useRef<Group>(null), list = [...form].slice(-5), [a] = colours, room = useRoom();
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
  const from = -2.55, to = 0.06 + room, high = (x: number) => { const u = (x - from) / (to - from); return 3.3 - Math.sin(u * Math.PI) * 0.22; };
  return (
    <group position-z={-4.1}>
      {Array.from({ length: 14 }, (_, i) => { const x = from + ((i + 0.5) / 14) * (to - from), w = (to - from) / 14, k = (high(x + w / 2) - high(x - w / 2)) / w; return <mesh key={i} position={[x, high(x), 0]} rotation-z={Math.atan(k)} material={rope} raycast={() => null}><planeGeometry args={[w * 1.06, 0.016]} /></mesh>; })}
      <group ref={all}>
        {list.map((is, i) => {
          const x = from + 0.32 + (i + 0.5 - list.length / 2 + 2.5 - 0.5) * 0.49, last = i === list.length - 1;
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
