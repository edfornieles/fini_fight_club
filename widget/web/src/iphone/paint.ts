/** The place behind the widget's Finiboo, as a short list of things to draw: World.java for the iPhone. Working it out here means it can be
 *  tested on any computer, and Painter.swift only has to know how to draw a picture, a line, an oval and a fade. */
import type { DayPhase } from "../../../../src/lib/daylight";
import type { Reading } from "../native";
import { placeFor } from "../placeFor";
import type { Look } from "./plan";

/** The photographs, and where in them a Fini stands: a third of the way across. */
const WIDE = 1200, HIGH = 800, STAND = 400, FEET = 696;
export type Box = [x: number, y: number, w: number, h: number];
/** Colours are "#rrggbb" or "#rrggbbaa". `lit` pictures take the light of the place. */
export type Mark =
  | { do: "picture"; name: string; /** When there is no such picture. */ or?: string; box: Box; lit?: boolean }
  | { do: "find"; name: string; box: Box }
  | { do: "line"; points: number[]; wide: number; colour: string }
  | { do: "oval"; box: Box; colour: string; /** Fades to this from a point: x, y and how far. */ to?: string; from?: [number, number, number] }
  | { do: "slip"; box: Box; turn: number; round: number; colour: string }
  | { do: "fade"; from: [number, number]; to: [number, number]; stops: [number, string][] };
export type Painting = { sky: string; /** The part of the photograph that is seen. */ view: Box; /** Placed on the photograph. */ far: Mark[]; /** Placed on the widget, which is `size`. */ near: Mark[]; size: [number, number] };
export type Light = [number, number, number];

/** Which photograph: the place, and what the weather or the money is doing there. */
export function sceneOf(source: string, r: Reading | null): string {
  const place = placeFor(source), sky = r?.sky ?? "", pose = r?.pose ?? "";
  if (place === "meadow" && /^(clear|cloud|fog|rain|storm|tornado|snow|wind|hot|frost)$/.test(sky)) return `${place}-${sky}`;
  if (place === "garden" && pose === "tears") return `${place}-bigdown`; // the same garden, with somebody crying in it
  if (place === "garden" && /^(bigup|up|level|down|bigdown|rebound|swing|shut)$/.test(pose)) return `${place}-${pose}`;
  if (place === "pitch" && /^(matchday|playing|bigwin|win|draw|loss|bigloss|match|rest)$/.test(pose)) {
    const sport = r!.game?.sport ?? "soccer"; // only football has a photograph for every kind of day
    return sport === "soccer" ? `${place}-${pose}` : `${sport}-${pose.includes("loss") ? "loss" : /win|playing/.test(pose) ? "win" : "match"}`;
  }
  return place;
}
/** What is moving in the air, or nothing. */
export const airOf = (scene: string, phase: DayPhase) => (/-(rain|storm)$/.test(scene) ? "rain" : scene.endsWith("-snow") ? "snow" : phase === "day" || /-(cloud|fog|tornado|wind)$/.test(scene) ? "" : "glow");
/** How much red, green and blue there is, so whoever stands there belongs there. */
export function lightOf(scene: string, phase: DayPhase): Light {
  const l = { day: [1, 1, 1], dusk: [1, 0.9, 0.86], night: [0.7, 0.74, 0.96] }[phase];
  const by = phase === "night" && /^(pitch-(playing|bigwin|win|draw|loss|bigloss)|(gridiron|basketball|baseball|hockey)-(win|loss))$/.test(scene) ? [1.2, 1.18, 1.02] // floodlights
    : scene.endsWith("-rain") ? [0.88, 0.94, 0.96] : /-(storm|tornado)$/.test(scene) ? [0.96, 0.84, 0.74] : scene.endsWith("-bigdown") ? [0.8, 0.78, 0.88] : scene.endsWith("-down") ? [0.92, 0.92, 0.95] : [1, 1, 1];
  return l.map((x, i) => x * by[i]) as Light;
}
/** Which part of the photograph fits a widget this shape. In a long one the Fini stands on the left and the words have the right. */
export function viewOf(w: number, h: number): Box {
  const shape = w / h;
  let high = shape > 1.4 ? 590 : shape > 0.95 ? 680 : HIGH, wide = high * shape;
  if (wide > WIDE) { wide = WIDE; high = wide / shape; }
  return [Math.max(0, Math.min(WIDE - wide, STAND - wide * (shape > 1.4 ? 0.26 : 0.5))), Math.max(0, Math.min(HIGH - high, FEET - high * 0.88)), wide, high];
}

export function paint(o: Pick<Look, "source" | "scene" | "phase" | "news" | "series" | "finds" | "hung">, w: number, h: number): Painting {
  const { scene, phase } = o, place = placeFor(o.source), view = viewOf(w, h), far: Mark[] = [], near: Mark[] = [];
  far.push({ do: "picture", name: `${scene}-${phase}`, or: `${place}-${phase}`, box: [0, 0, WIDE, HIGH] });
  if (place === "garden") flowers(far, o.series, o.news);
  if (!/garden|pitch/.test(place) && o.hung) lights(far, phase !== "day", view);
  if (!/-(storm|tornado)$/.test(scene)) o.finds.slice(0, SPOTS.length).map((name, i) => ({ name, at: SPOTS[i] })).reverse().forEach(({ name, at: [x, y, s] }) => far.push({ do: "find", name, box: [x - s / 2, y - s, s, s] }));
  if (/^(win|bigwin|cake)$/.test(o.news)) confetti(near, w, h);
  if (phase === "dusk" && !/-(rain|storm|tornado|fog|bigdown)$/.test(scene)) near.push({ do: "fade", from: [0, 0], to: [0, h], stops: [[0.1, "#ff9a5c00"], [0.5, "#ffa86052"], [1, "#ffb45c2e"]] }); // low sun, so the grass is gold and not brown
  // White words can be read over anything, even snow. The sky only gets deeper, never grey, and a pale one more than a blue one.
  const wide = w > h * 1.4, deep = phase === "dusk" ? "#4a2a6e" : phase === "night" ? "#182444" : "#1f5490", full = deep + (wide || /-(snow|fog|cloud|frost|tornado)$/.test(scene) ? "94" : "68"), none = `${deep}00`;
  near.push(wide ? { do: "fade", from: [w * 0.36, 0], to: [w * 0.72, 0], stops: [[0, none], [1, full]] } : { do: "fade", from: [0, 0], to: [0, h * 0.44], stops: [[0, full], [1, none]] });
  return { sky: phase === "night" ? "#33509a" : phase === "dusk" ? "#eda8b4" : "#8fd0f4", view, far, near, size: [w, h] };
}

/** What it brought home, standing either side of it and a little behind: across, down to its feet, and how big. */
const SPOTS = [[168, 660, 250], [640, 655, 250], [282, 600, 190], [530, 596, 190]];
/** Where the six days before today grow, across and down. They are a graph: oldest on the left, taller when the price was higher. Today's is the one it has with it. */
const BEDS = [[112, 664], [158, 660], [204, 664], [250, 660], [590, 660], [642, 664]];
function flowers(out: Mark[], all: number[], news: string) {
  const v = all.slice(-7), n = v.length, lo = Math.min(...v), hi = Math.max(...v), span = Math.max(hi - lo, Math.abs(hi) * 0.02); // a week that hardly moved looks like one
  if (n < 2 || !span) return;
  const mood = /^(bigdown|tears)$/.test(news) ? "bigdown" : /^(down|shut)$/.test(news) ? news : "up"; // they all feel the same thing at once
  v.slice(0, -1).forEach((p, i) => {
    const [across, y] = BEDS[7 - n + i], x = across + (mood.endsWith("down") ? 22 : 0); // a bowed head reaches to the left, and has to stay in the picture
    out.push({ do: "picture", name: `flower-${mood}-${Math.round((0.5 + (p - (hi + lo) / 2) / span) * 4)}`, box: [x - 142, y - 451, 285, 513], lit: true });
  });
}
/** The coloured lights, strung across whatever part can be seen. */
function lights(out: Mark[], dark: boolean, [left, up, across, high]: Box) {
  const wide = across > high * 1.4, spans = wide ? 4 : 3, top = up + high * (wide ? 0.03 : 0.25), step = (across * 1.04) / spans / 20, sag = high * 0.075;
  const wire = Array.from({ length: spans * 20 + 1 }, (_, i) => { const u = (i % 20) / 20; return [left - across * 0.02 + step * i, top + sag * 4 * u * (1 - u)]; });
  out.push({ do: "line", points: wire.flat(), wide: 3, colour: "#3f4a45" });
  wire.forEach(([x, y], i) => {
    if (i % 4 !== 2) return;
    const colour = ["#ffd36b", "#ff8f8f", "#8fe0ff", "#a8f0a0", "#ffb0e0"][Math.floor(i / 4) % 5];
    if (dark) out.push({ do: "oval", box: [x - 40, y - 29, 80, 80], colour: `${colour}90`, to: `${colour}00`, from: [x, y + 11, 40] });
    out.push({ do: "oval", box: [x - 9, y, 18, 22], colour });
  });
}
function confetti(out: Mark[], w: number, h: number) {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, unit = Math.min(w, h) / 100;
  for (let i = 0; i < 44; i++) {
    const x = rnd() * w, y = rnd() * h * 0.85, far = 0.5 + rnd() * 0.6;
    out.push({ do: "slip", box: [x, y, 2.6 * far * unit, 1.4 * far * unit], turn: rnd() * 180, round: 0.5 * unit, colour: ["#ff7eb6", "#ffd84d", "#6fd3ff", "#8be08b", "#b79bff"][i % 5] });
  }
}
