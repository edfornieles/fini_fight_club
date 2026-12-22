import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import type { Race } from "../../game/rally/race";
import { courses } from "../../game/rally/course";
import { altitude } from "./Kart";

// Paint one brush stamp with a broken outer ring and tapered petals.
function bloom() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  c.translate(128, 128);
  const g = c.createRadialGradient(0, 0, 5, 0, 0, 120);
  g.addColorStop(0, "white");
  g.addColorStop(0.4, "#ffffff60");
  g.addColorStop(1, "#ffffff00");
  c.fillStyle = g;
  c.fillRect(-128, -128, 256, 256);
  c.fillStyle = "white";
  for (let j = 0; j < 15; j++) {
    c.rotate((2 * Math.PI) / 15);
    const length = j % 3 === 0 ? 124 : j % 2 ? 83 : 99;
    c.beginPath();
    c.moveTo(22, 0);
    c.bezierCurveTo(57, -15, length - 13, -6, length, 7);
    c.quadraticCurveTo(71, -2, 22, 0);
    c.fill();
    c.beginPath();
    c.arc(0, 0, 66 + (j % 3) * 3, 0.12, 0.46);
    c.arc(0, 0, 64 + (j % 3) * 3, 0.46, 0.12, true);
    c.fill();
  }
  return new T.CanvasTexture(canvas);
}

const white = new T.Color(0xffffff);
const count = 24;
function ribbon() {
  const g = new T.BufferGeometry(),
    indices: number[] = [];
  for (let j = 0; j < count; j++) {
    for (let k = 0; k < 3; k++) {
      if (j && k < 2) {
        const i = j * 3 + k;
        indices.push(i - 3, i, i + 1, i + 1, i - 2, i - 3);
      }
    }
  }
  g.setAttribute(
    "position",
    new T.BufferAttribute(new Float32Array(count * 9), 3).setUsage(T.DynamicDrawUsage),
  );
  g.setAttribute("color", new T.BufferAttribute(new Float32Array(count * 12), 4).setUsage(T.DynamicDrawUsage));
  g.setIndex(indices);
  return g;
}
export function SpellLight({ race }: { race: Race }) {
  const stamp = useMemo(bloom, []);
  useEffect(() => () => stamp.dispose(), [stamp]);
  const flowers = useRef<T.Group>(null);
  const tails = useMemo(() => [ribbon(), ribbon()], []);
  const history = useMemo(() => Array.from({ length: count }, () => ({ d: 0, lane: 0, h: 0, t: -1 })), []);
  useFrame(() => {
    const c = race.cars[0],
      t = race.elapsed;
    if (t < history[0].t) for (const p of history) p.t = -1;
    if (t > history[0].t) {
      const p = history.pop()!;
      p.d = c.distance - 0.94;
      p.lane = c.lane;
      p.h = altitude(c);
      p.t = t;
      history.unshift(p);
    }
    tails.forEach((g, i) => {
      const pos = g.attributes.position;
      let j = 0;
      if (race.boost || c.soaring)
        for (const p of history) {
          const age = (t - p.t) / 0.16;
          if (p.t < 0 || age > 1) break;
          const q = courses[race.track].road(p.d, p.lane + (i ? 1 : -1) * 0.45);
          for (let k = -1; k <= 1; k++) {
            const w = k * 0.23 * (1 - age);
            g.attributes.color.setXYZW(
              j * 3 + k + 1,
              0.11 + age * 0.4,
              0.96 - age * 0.73,
              1,
              k ? 0 : 0.87 * (1 - age),
            );
            pos.setXYZ(j * 3 + k + 1, q.x - w * q.dz, q.y + p.h + 0.4, q.z + w * q.dx);
          }
          j++;
        }
      g.setDrawRange(0, Math.max(0, j - 1) * 12);
      pos.needsUpdate = true;
      g.attributes.color.needsUpdate = true;
    });
    flowers.current!.children.forEach((o, i) => {
      const p = race.pulses[i];
      o.visible = !!p;
      if (!p) return;
      const q = courses[race.track].road(p.distance, p.lane),
        f = p.life / 0.48;
      o.position.set(q.x, q.y + 1.3 - f * 0.55, q.z);
      o.scale.setScalar(Math.min(5, p.radius * 1.75) * (1 - f * f));
      const m = (o as T.Sprite).material;
      m.opacity = f * 0.93;
      m.rotation = f * 0.87;
      m.color.set(p.color).lerp(white, f * 0.48);
    });
  });
  return (
    <>
      <group ref={flowers}>
        {Array.from({ length: 10 }, (_, i) => (
          <sprite key={i}>
            <spriteMaterial map={stamp} depthWrite={false} transparent blending={T.AdditiveBlending} />
          </sprite>
        ))}
      </group>
      {tails.map((g, i) => (
        <mesh key={i} geometry={g} frustumCulled={false}>
          <meshBasicMaterial transparent depthWrite={false} side={T.DoubleSide} vertexColors />
        </mesh>
      ))}
    </>
  );
}
