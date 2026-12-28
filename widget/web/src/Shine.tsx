/** The light in the air: sun coming down through the leaves, haze over the far woods, bright patches on the grass and dust floating in it.
 *  Only soft pictures laid over the scene, so it costs a phone very little. The widget's photographs are taken with it too. */
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, MultiplyBlending, type Points } from "three";
import { calm, draw, glow, Halo, useDrawn } from "../../../src/components/three/diorama";
import { sunlit } from "../../../src/lib/finiToon";
import type { DayPart } from "../../../src/lib/dayparts";

type Air = { beam: string; deep: string; strength: number; pools: number };
const AIR: Record<DayPart, Air> = {
  first: { beam: "#ffc9b8", deep: "#8a86b8", strength: 0.6, pools: 0.4 }, morning: { beam: "#fff0b4", deep: "#6f9c94", strength: 1, pools: 0.9 }, day: { beam: "#ffe9b0", deep: "#3f7f8c", strength: 0.85, pools: 1 },
  golden: { beam: "#ffc561", deep: "#8f8a80", strength: 1.15, pools: 1 }, dusk: { beam: "#ffa46e", deep: "#7d7f9e", strength: 0.9, pools: 0.6 }, evening: { beam: "#8fa2ff", deep: "#5a62a8", strength: 0.35, pools: 0.25 }, night: { beam: "#9fc0ff", deep: "#4c62a8", strength: 0.45, pools: 0.35 },
};
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Beams that fan out from the top left corner, wide and soft. */
const beams = (colour: string) => draw(512, (g, s) => {
  seed = 41;
  g.filter = "blur(5px)";
  for (let i = 0; i < 8; i++) {
    const a = 0.3 + i * 0.145 + rnd() * 0.06, wide = 0.012 + rnd() * 0.034, far = s * 1.6, l = g.createRadialGradient(0, 0, 0, 0, 0, far * 0.86);
    l.addColorStop(0, colour + "00"); l.addColorStop(0.12, colour + "b0"); l.addColorStop(0.5, colour + "70"); l.addColorStop(1, colour + "00");
    g.fillStyle = l;
    g.globalAlpha = 0.6 + rnd() * 0.4;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - wide) * far, Math.sin(a - wide) * far); g.lineTo(Math.cos(a + wide) * far, Math.sin(a + wide) * far); g.fill();
  }
  // They are gone before they reach the ground, or the grass would show where the picture ends.
  g.filter = "none"; g.globalAlpha = 1; g.globalCompositeOperation = "destination-in";
  const l = g.createLinearGradient(0, s * 0.38, 0, s * 0.67);
  l.addColorStop(0, "#000000"); l.addColorStop(1, "#00000000");
  g.fillStyle = l; g.fillRect(0, 0, s, s);
});
/** Leaf shade round the edges, so the clearing in the middle is where the light is. Multiplied, so white leaves things alone. */
const shade = (deep: string) => draw(256, (g, s) => {
  g.fillStyle = deep;
  g.fillRect(0, 0, s, s);
  const l = g.createRadialGradient(s * 0.46, s * 0.6, s * 0.04, s * 0.46, s * 0.6, s * 0.56);
  l.addColorStop(0, "#ffffff"); l.addColorStop(0.28, "#ffffffc0"); l.addColorStop(0.62, "#ffffff30"); l.addColorStop(1, "#ffffff00");
  g.fillStyle = l;
  g.fillRect(0, 0, s, s);
  const low = g.createLinearGradient(0, s * 0.52, 0, s * 0.72); // none where it meets the grass
  low.addColorStop(0, "#ffffff00"); low.addColorStop(1, "#ffffff");
  g.fillStyle = low;
  g.fillRect(0, 0, s, s);
});
/** The same shade lying on the grass: darkest in a ring around the clearing, and gone by the edge of the picture. */
const under = (deep: string) => draw(256, (g, s) => {
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, s, s);
  const l = g.createRadialGradient(s * 0.48, s * 0.5, 0, s * 0.48, s * 0.5, s * 0.5);
  l.addColorStop(0, deep + "00"); l.addColorStop(0.16, deep + "10"); l.addColorStop(0.42, deep + "a0"); l.addColorStop(0.7, deep + "90"); l.addColorStop(1, deep + "00");
  g.fillStyle = l;
  g.fillRect(0, 0, s, s);
});
/** What the leaves let through, on the grass. */
const dapples = (colour: string) => draw(512, (g, s) => {
  seed = 97;
  const mid = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  mid.addColorStop(0, colour + "88"); mid.addColorStop(0.45, colour + "44"); mid.addColorStop(1, colour + "00");
  g.fillStyle = mid; g.fillRect(0, 0, s, s);
  g.filter = "blur(5px)";
  g.fillStyle = colour;
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.3, r = Math.sqrt(rnd()) * s * 0.44;
    g.globalAlpha = (0.15 + rnd() * 0.4) * (1 - r / (s * 0.5));
    g.beginPath(); g.ellipse(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r, 9 + rnd() * 24, 8 + rnd() * 17, rnd() * 3, 0, 7); g.fill();
  }
});

/** `much` is how much sun there is: 1 on a clear day, 0 in a storm. */
export function Shine({ phase, much, photo = false, painted = false }: { /** A painted city has its own sunlight in the picture: only whoever stands there still needs some. */ painted?: boolean; phase: DayPart; much: number; /** For the widget, whose pictures are seen small and with the sky behind the words. */ photo?: boolean }) {
  const { beam, deep, pools } = AIR[phase], strength = AIR[phase].strength * (photo ? 1.35 : 1);
  const rays = useDrawn(() => beams(beam)), dark = useDrawn(() => shade(deep)), lawn = useDrawn(() => under(deep)), spots = useDrawn(() => dapples(beam)), sun = useDrawn(() => glow(beam + "ff", beam + "55")), speck = useDrawn(() => glow("#ffffff", beam + "aa"));
  const dust = useRef<Points>(null), at = useMemo(() => { seed = 7; return new Float32Array(Array.from({ length: 34 }, () => [(rnd() - 0.5) * 6.4, 0.3 + rnd() * 3, 1.4 - rnd() * 3.6]).flat()); }, []);
  useFrame(({ clock }) => { if (!dust.current || calm()) return; const t = clock.elapsedTime; dust.current.position.set(Math.sin(t * 0.21) * 0.3, Math.sin(t * 0.33) * 0.16, 0); });
  // Whoever stands here is lit by it too.
  useLayoutEffect(() => {
    sunlit.sun.value = 0.8 * strength * Math.min(1, much);
    sunlit.sunColour.value.set(beam);
    sunlit.grass.value = 0.5 * Math.min(1, much);
    return () => { sunlit.sun.value = sunlit.grass.value = 0; };
  }, [beam, strength, much]);
  if (much <= 0) return null;
  const specks = <points ref={dust} raycast={() => null} renderOrder={4}><bufferGeometry><bufferAttribute attach="attributes-position" args={[at, 3]} /></bufferGeometry><pointsMaterial map={speck} size={0.085} transparent opacity={0.8 * strength * much} depthWrite={false} blending={AdditiveBlending} fog={false} toneMapped={false} /></points>;
  if (painted) return specks;
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0.2, 0.008, 0.2]} raycast={() => null} renderOrder={1}><planeGeometry args={[12, 6.4]} /><meshBasicMaterial map={lawn} transparent premultipliedAlpha depthWrite={false} blending={MultiplyBlending} fog={false} toneMapped={false} /></mesh>
      <mesh position={[0.2, 1.9, -1.9]} raycast={() => null} renderOrder={2}><planeGeometry args={[13, 8.4]} /><meshBasicMaterial map={dark} transparent premultipliedAlpha depthWrite={false} blending={MultiplyBlending} fog={false} toneMapped={false} /></mesh>
      <Halo map={sun} size={7} at={[-3.4, 4.7, -2.6]} opacity={0.12 * strength * much} />
      {([[1.3, 1.3, -1.7, 9.4, 0.78], [1.2, 1, 1.5, 7.4, 0.2]] as const).map(([x, y, z, size, on]) => (
        <mesh key={z} position={[x, y, z]} raycast={() => null} renderOrder={3}><planeGeometry args={[size, size * 0.72]} /><meshBasicMaterial map={rays} transparent opacity={on * strength * much} depthWrite={false} blending={AdditiveBlending} fog={false} toneMapped={false} /></mesh>
      ))}
      <mesh rotation-x={-Math.PI / 2} position={[0.1, 0.012, 0]} raycast={() => null} renderOrder={1}><planeGeometry args={[7.4, 5]} /><meshBasicMaterial map={spots} transparent opacity={0.42 * pools * much} depthWrite={false} blending={AdditiveBlending} fog={false} toneMapped={false} /></mesh>
      {specks}
    </>
  );
}
