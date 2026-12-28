/** What every painted battle world is built with: brushes, turned shapes and the shadow that falls on the floor. */
import { useEffect, useMemo } from "react";
import { AdditiveBlending, BufferAttribute, CanvasTexture, Color, LatheGeometry, SRGBColorSpace, type Texture, Vector2, Vector3 } from "three";
import { type DayPart } from "../../lib/dayparts";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const SUN = new Vector3(-0.5, 0.75, 0.6).normalize();

/** Low sun, long shadows; and they fall the other way in the morning. */
const SUN_FROM: Partial<Record<DayPart, [number, number, number]>> = { first: [8.5, 4.4, 3.6], morning: [7, 7, 4.4], golden: [-8.6, 4.4, 3.6], dusk: [-8.6, 5, 3.6] };

export function draw(size: number, paint: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c.getContext("2d")!, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
export function useDrawn(make: () => CanvasTexture) {
  const t = useMemo(make, []);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

/** A soft round light, brightest in the middle. */
export const glow = (hot: string, warm: string) => draw(128, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, hot);
  r.addColorStop(0.3, warm);
  r.addColorStop(1, "#00000000");
  g.fillStyle = r;
  g.fillRect(0, 0, s, s);
});
export function Halo({ map, size, at = [0, 0, 0], opacity = 1 }: { map: Texture; size: number; at?: [number, number, number]; opacity?: number }) {
  return (
    <mesh position={at} scale={size} raycast={() => null}>
      <planeGeometry />
      <meshBasicMaterial map={map} transparent opacity={opacity} depthWrite={false} blending={AdditiveBlending} fog={false} toneMapped={false} />
    </mesh>
  );
}

/** Turned on a lathe, then lit by hand like the trees around it. */
export function turned(profile: [number, number][], tones: [string, string, string], bumps = 0) {
  const g = new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 56);
  const pos = g.attributes.position, nor = g.attributes.normal, n = new Vector3(), c = new Color(), [dark, mid, light] = tones.map((t) => new Color(t)), out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const lit = n.fromBufferAttribute(nor, i).dot(SUN), a = Math.atan2(pos.getZ(i), pos.getX(i));
    const scale = bumps ? Math.sin(a * 14 + pos.getY(i) * 9) * Math.sin(a * 14 - pos.getY(i) * 9) * bumps : 0;
    c.copy(dark).lerp(mid, Math.min(1, Math.max(0, lit * 1.4 + 0.7 + scale))).lerp(light, Math.min(1, Math.max(0, (lit - 0.45) * 2 + scale)));
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(out, 3));
  return g;
}

/** Crisp cast shadows, tinted cool like a painter would. */
export function FloorShadow({ phase, colour, opacity = 0.42 }: { phase: DayPart; colour: string; opacity?: number }) {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} receiveShadow>
        <planeGeometry args={[18, 13]} />
        <shadowMaterial color={colour} opacity={opacity} depthWrite={false} />
      </mesh>
      <directionalLight
        castShadow
        intensity={0.001}
        position={SUN_FROM[phase] ?? [-5, 9, 4.6]}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-far={24}
        shadow-radius={3}
      />
    </>
  );
}

/** The painted sky behind everything, and more of the same colour for pictures that look up past it. */
export function Sky({ painting, top, shade = "#ffffff" }: { painting: Texture; top: string; shade?: string }) {
  return (
    <>
      <mesh position={[0, 9.95, -32]}>
        <planeGeometry args={[136, 34]} />
        <meshBasicMaterial map={painting} color={shade} fog={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 56, -32.5]}>
        <planeGeometry args={[240, 80]} />
        <meshBasicMaterial color={new Color(top).multiply(new Color(shade))} fog={false} toneMapped={false} />
      </mesh>
    </>
  );
}
