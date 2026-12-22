import { SeaMist } from "./SeaMist";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { courses, length, island, elevation } from "../../game/rally/course";
import type { Place } from "./landmarks";
import { createRng } from "../../game/rng";

const { road, bend } = courses.cove;
const flags = ["#ff564c", "#ffbf3c", "#fff9dd", "#34e0c5"];
export function harbour(put: Place) {
  const rng = createRng(705);
  function palm(x: number, y: number, z: number, h: number) {
    put("pole", x, y + h / 2, z, 0.24, h, 0.24, "#b57042");
    for (let i = 1; i < 9; i++) put("drum", x, y + (h * i) / 9, z, 0.259, 0.105, 0.259, "#845437");
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = h * 0.26;
      put("frond", x, y + h, z, r * 2.1, 1.44, 0.74, i % 2 ? "#95cd45" : "#35a474", a, i % 2 ? 0.22 : -0.21);
    }
    for (const n of [-1, 1]) put("round", x + n * 0.34, y + h - 0.45, z, 0.37, 0.42, 0.37, "#ac5932");
  }
  function tower(x: number, z: number) {
    put("leaf", x, -2, z, 10, 3, 10, "#a87e66");
    put("leaf", x, -0.25, z, 8, 2, 8, "#93b84a");
    for (let i = 0; i < 6; i++) {
      const w = 3.6 - i * 0.3;
      put("pole", x, 2.5 + i * 3, z, w, 3.05, w, i % 2 ? "#fff7d8" : "#fb443e");
    }
    for (let i = 0; i < 5; i++) {
      const r = 3.73 - i * 0.3;
      put("drum", x, 1 + i * 3, z, r, 0.25, r, "#af604b");
      for (let j = 0; j < 4; j++) {
        const a = j * 1.57 + (i % 2) * 0.785;
        for (const [radius, depth, col] of [
          [0.64, 0, "#994632"],
          [0.5, 0.12, "#ffd77d"],
          [0.36, 0.2, "#247391"],
        ] as const)
          put(
            "round",
            x + (r + depth - 0.28) * Math.cos(a),
            2.5 + i * 3,
            z - (r + depth - 0.28) * Math.sin(a),
            0.19,
            radius,
            radius,
            col,
            a,
          );
      }
    }
    put("drum", x, 19, z, 3, 0.7, 3, "#28436b");
    put("light", x, 20.6, z, 2.2, 2, 2.2, "#ffec87");
    for (let i = 0; i < 8; i++)
      put("pole", x + 2 * Math.cos(i * 0.785), 20.7, z + 2 * Math.sin(i * 0.785), 0.1, 3, 0.1, "#353453");
    put("cone", x, 23, z, 3, 2.8, 3, "#e74244");
    put("round", x, 24.6, z, 0.47, 0.47, 0.47, "#ffbe32");
  }
  const flowers = createRng(725);
  tower(12, 58);
  tower(-135, -54);
  for (let s = 0; s < length; s++) {
    if (s % 2 === 0 && island(s)) {
      const p = road(s);
      put("round", p.x, p.y + 0.16, p.z, island(s), 0.51, 1.6, "#23ab91", p.yaw);
      put("light", p.x, p.y + 0.68, p.z, 0.22, 0.22, 0.22, "#fff8be");
    }
    for (const n of [-1, 1]) {
      const p = road(s, n * 7.27);
      if (s % 3 === 0) {
        put("pole", p.x, p.y + 0.23, p.z, 0.19, 1.5, 0.19, "#184a61");
        put("light", p.x, p.y + 0.96, p.z, 0.22, 0.21, 0.22, "#ffdc75");
        const q = road(s + 1.5, n * 7.27);
        put("box", q.x, q.y + 0.55, q.z, 0.19, 0.21, 3.28 * (1 - bend(s) * n * 7.27), "#fff3cc", q.yaw);
      }
      if (s % 6 === 0 && bend(s) * n < -0.02) {
        const a = p.yaw - n * 0.8;
        put("box", p.x, p.y + 1.67, p.z, 2.4, 1.25, 0.16, "#ef3f4f", a);
        for (const j of [-1, 1])
          put(
            "box",
            p.x - 0.15 * Math.sin(a),
            p.y + 1.67 + j * 0.21,
            p.z - 0.15 * Math.cos(a),
            0.85,
            0.22,
            0.07,
            "#fffada",
            a,
            -n * j * 0.61,
          );
      }
      const town = (s > 98 && s < 205) || (s < 55 && n === 1);
      // Hibiscus spilling over the stone walls.
      if ((town || (s > 450 && s < 556)) && s % 4 === 0) {
        const q = road(s, n * 8.22);
        put("leaf", q.x, q.y + 0.22, q.z, 0.65, 0.6, 1.38, "#2b966d", q.yaw);
        for (let k = 0; k < 5; k++) {
          const b = road(s + flowers.range(-1, 1), n * flowers.range(7.76, 8.2));
          const y = q.y + flowers.range(0.59, 0.87);
          const color = flowers.pick(["#ff5886", "#ff8b80", "#fff5c0"]);
          for (let j = 0; j < 5; j++) {
            const a = j * 1.257;
            put(
              "round",
              b.x + 0.126 * Math.cos(a),
              y + 0.04 * Math.sin(a),
              b.z + 0.126 * Math.sin(a),
              0.122,
              0.113,
              0.086,
              color,
              -a,
            );
          }
          put("light", b.x, y + 0.084, b.z, 0.08, 0.085, 0.08, "#ffe260");
        }
      }
      const cave = s > 392 && s < 450;
      if (s % 4 === 0 && (town || cave || (s > 204 && s < 331 && n === 1))) {
        const q = road(s, 14 * n);
        put("leaf", q.x, p.y * 0.5 - 2, q.z, 6.5, p.y * 0.5 + 2, 6.5, "#ce8763");
        put("leaf", q.x, p.y - 0.65, q.z, 6.2, 1.2, 6.2, "#95ba49");
        if (cave) put("leaf", q.x, p.y + 1, q.z, 4.3, 10 + rng.range(0, 5), 6, "#746685");
      }
      if (town && s % 10 === 0 && n * bend(s) < 0.036) {
        const q = road(s, 14 * n),
          h = rng.pick([7, 10, 13]),
          a = q.yaw;
        const facade = rng.pick(["#ffe19e", "#f89e83", "#fff6da", "#8adbd8"]);
        put("box", q.x, p.y + h / 2, q.z, 7, h, 7.7, facade, a);
        const trim = (
          d: number,
          u: number,
          y: number,
          w: number,
          b: number,
          l: number,
          color: string,
          lean = 0,
        ) =>
          put(
            "box",
            q.x + n * d * Math.cos(a) + u * Math.sin(a),
            p.y + y,
            q.z - n * d * Math.sin(a) + u * Math.cos(a),
            w,
            b,
            l,
            color,
            a,
            lean,
          );
        const accent = rng.pick(["#008782", "#f94258", "#ff923c", "#2875a1"]);
        trim(3.56, 0, 0.43, 0.28, 1, 7.8, "#ca8158");
        trim(3.67, 0, 3.41, 0.38, 0.18, 7.99, "#fff8d7");
        for (let k = -5; k <= 5; k++) {
          const col = k % 2 ? accent : "#fff5d6";
          trim(4.23, k * 0.67, 3.18, 1.79, 0.16, 0.68, col, -n * 0.28);
          trim(5.05, k * 0.67, 2.85, 0.16, 0.41, 0.68, col);
        }
        for (const k of [-1, 1]) trim(3.56, k * 3.73, h / 2, 0.27, h, 0.21, "#ffecc5");
        for (let j = 0; j < 6; j++) {
          const x = 4 - j * 0.66;
          trim(x, 0, h + 0.17 + j * 0.32, 0.81, 0.25, 8.39, j % 2 ? "#de5739" : "#fb8952", -n * 0.45);
        }
        trim(0, 0, h + 1.7, 0.42, 0.45, 8.65, "#ad4535");
        put("box", q.x, p.y + h, q.z, 7.65, 0.6, 8.4, "#bf5340", a);
        for (const side of [-1, 1])
          put(
            "box",
            q.x + side * Math.cos(a) * 1.87,
            p.y + h + 0.94,
            q.z - side * Math.sin(a) * 1.87,
            4.3,
            0.36,
            8.25,
            "#f47343",
            a,
            -side * 0.46,
          );
        for (let floor = 2; floor < h; floor += 3)
          for (let j = -1; j <= 1; j++) {
            const x = q.x + n * 3.56 * Math.cos(a) + j * 2.36 * Math.sin(a),
              z = q.z - n * 3.56 * Math.sin(a) + j * 2.36 * Math.cos(a);
            put("box", x, p.y + floor, z, 0.18, 1.68, 1.35, "#25597a", a);
            trim(3.68, j * 2.36, floor, 0.08, 1.57, 0.09, "#fff3bb");
            trim(3.68, j * 2.36, floor + 0.21, 0.08, 0.09, 1.36, "#fff3bb");
            for (const edge of [-1, 1]) {
              trim(3.63, j * 2.36 + edge * 0.844, floor, 0.18, 1.64, 0.32, accent);
              trim(3.64, j * 2.36 + edge * 0.686, floor, 0.15, 1.62, 0.09, "#fff8c4");
            }
            put("box", x, p.y + floor + 0.82, z, 0.64, 0.24, 1.73, "#fff4bc", a);
            put("box", x, p.y + floor - 0.85, z, 0.7, 0.26, 1.68, "#b74a36", a);
            if ((j + floor + s) % 3 === 0) {
              put(
                "leaf",
                x + n * 0.38 * Math.cos(a),
                p.y + floor - 0.65,
                z - n * 0.38 * Math.sin(a),
                0.36,
                0.29,
                0.94,
                "#328653",
                a,
              );
              for (const f of [-0.55, 0, 0.55])
                put(
                  "round",
                  x + n * 0.61 * Math.cos(a) + f * Math.sin(a),
                  p.y + floor - 0.48,
                  z - n * 0.61 * Math.sin(a) + f * Math.cos(a),
                  0.18,
                  0.18,
                  0.18,
                  f ? "#ff4580" : "#fff499",
                );
            }
          }
      }
      if (s % 14 === 0 && (town || (s > 446 && s < 565) || s < 68)) {
        const q = road(s, n * 9.3);
        put("leaf", q.x, p.y - 2, q.z, 2.5, 2.4, 2.5, "#ffda84");
        palm(q.x, p.y, q.z, rng.range(4.4, 7.6));
      }
      if (s > 446 && s < 560 && s % 4 === 0) {
        const q = road(s, n * 13);
        put("round", q.x, p.y * 0.5 - 3, q.z, 6.5, p.y * 0.5 + 3, 7, "#ffdc8a");
        if (s % 12 === 0) {
          put("pole", q.x, p.y + 1, q.z, 0.085, 3, 0.085, "#fff3cd");
          put("cone", q.x, p.y + 2.5, q.z, 2, 0.92, 2, flags[(s / 12) % 4]);
          put("cone", q.x, p.y + 2.73, q.z, 1.25, 0.65, 1.25, "#fff7df");
        }
      }
    }
    if (s % 5 === 0 && s > 208 && s < 330) {
      const p = road(s, 10);
      for (let i = 0; i < 7; i++) {
        const q = road(s + i * 0.74, 9.36 + rng.range(0, 3.33));
        const w = rng.range(0.5, 1.6);
        put("leaf", q.x, p.y + 0.62, q.z, w, w * 0.89, w, rng.pick(["#377969", "#93bd58", "#5e9d54"]));
        put("leaf", q.x, p.y + 0.76 + w * 0.57, q.z, w * 0.75, w * 0.43, w * 0.78, "#96c652");
        for (let k = 0; k < 5; k++)
          put(
            "round",
            q.x + w * 0.6 * Math.sin(k),
            p.y + 0.76 + w * 0.7,
            q.z + w * 0.6 * Math.cos(k),
            0.16,
            0.17,
            0.16,
            rng.pick(["#fd7d8f", "#fff5d1", "#ffc746"]),
          );
      }
    }
    if (s % 6 === 0 && s > 188 && s < 376) {
      const q = road(s);
      put("leaf", q.x, q.y * 0.4 - 3, q.z, 8.8, q.y * 0.59 + 2.2, 8, "#a25b53", q.yaw);
    }
    if ([18, 110, 157, 483, 556].includes(s)) {
      for (let k = -7; k <= 7; k++) {
        const q = road(s, k),
          y = 6.2 + k * k * 0.028 + elevation(road(s).x);
        put("box", q.x, y, q.z, 1.13, 0.068, 0.08, "#4d4858", q.yaw, k * -0.055);
        if (Math.abs(k) === 7) put("pole", q.x, (q.y + y) / 2, q.z, 0.13, y - q.y, 0.13, "#97503a");
        else put("pennant", q.x, y - 0.45, q.z, 0.48, 0.95, 0.12, flags[(k + 8) % 4], q.yaw, Math.PI);
      }
    }
  }
  for (const [x, z] of [
    [-37, 113],
    [-135, 96],
    [-203, -15],
    [42, -80],
    [9, -128],
  ]) {
    put("leaf", x, -3, z, 22, 12, 17, "#c57f62");
    put("leaf", x, 0.5, z, 20, 10, 16, "#85a75a");
    for (let j = 0; j < 22; j++) {
      const a = j * 2.4,
        r = rng.range(2, 15),
        px = x + r * Math.sin(a),
        pz = z + r * 0.75 * Math.cos(a);
      const h = 18 - r * 0.54 + rng.range(-2, 4);
      put("box", px, h / 2, pz, 4.4, h, 4.4, rng.pick(["#fbd894", "#f5ae86", "#ffe9be"]), a);
      put("cone", px, h + 1, pz, 3.49, 3.1, 3.49, "#e65e41");
    }
    put("drum", x, 14, z, 3, 21, 3, "#fff6d6");
    put("round", x, 24, z, 3.55, 4, 3.55, "#30a6b8");
    put("pole", x, 28, z, 0.135, 4, 0.135, "#ffc031");
  }
  for (let i = 0; i < 48; i++) {
    const a = i * 0.131,
      x = -72 + 218 * Math.cos(a),
      z = 172 * Math.sin(a),
      h = rng.range(8, 38);
    put("leaf", x, -6, z, 32, h, 38, "#937981");
    put("leaf", x, h * 0.57, z, 21, h * 0.4, 26, "#599878");
  }
}

function Sailboat({ x, z, index }: { x: number; z: number; index: number }) {
  const ref = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    ref.current!.rotation.z = 0.09 * Math.sin(clock.elapsedTime * 1.5 + index);
  });
  const sail = useMemo(() => {
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute([0, 1, 0, 0, 6.2, 0, 3, 1, 0, -0.3, 1, 0, -0.3, 5, 0, -2.3, 1, 0], 3),
    );
    return g;
  }, []);
  return (
    <group ref={ref} position={[x, -2.15, z]} rotation-y={index * 0.74}>
      <mesh scale={[3.5, 0.85, 1.25]}>
        <sphereGeometry />
        <meshLambertMaterial color="#fff8df" />
      </mesh>
      <mesh position-y={3}>
        <cylinderGeometry args={[0.065, 0.09, 6.4]} />
        <meshBasicMaterial color="#593e34" />
      </mesh>
      <mesh geometry={sail}>
        <meshBasicMaterial color={flags[index % 4]} side={T.DoubleSide} />
      </mesh>
    </group>
  );
}
export function Lagoon() {
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);
  useFrame(({ clock }) => {
    uniforms.time.value = clock.elapsedTime;
  });
  return (
    <>
      <SeaMist />
      <mesh rotation-x={-Math.PI / 2} position-y={-2.35}>
        <planeGeometry args={[620, 620]} />
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={`varying vec2 p;
 void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={`uniform float time; varying vec2 p;
 void main(){
 float ripples=sin(p.y*3.3+sin(p.x*.82+time)+time*1.6)+sin(p.x*.33-p.y*2.7+time*.65);
 float glint=smoothstep(1.73,1.97,ripples);
 vec3 c=mix(vec3(.018,.67,.68),vec3(.012,.32,.62),.48+.22*sin(p.x*.1+p.y*.15)+ripples*.14);
 float tide=sin(p.x*.14+sin(p.y*.3+time*.5))+cos(p.y*.16+time*.34);
 c=mix(c,vec3(.27,.94,.82),smoothstep(.64,1.9,tide)*.67);
 float foam=abs(sin(p.y*1.23+sin(p.x*.65+time*.56)+tide*1.6));
 c+=vec3(.22,.19,.16)*(1.-smoothstep(.01,.1,foam))*smoothstep(.1,1.5,tide);
 c=mix(c,vec3(1.,.96,.83),glint*.95);
 gl_FragColor=vec4(mix(c,vec3(.69,.81,.94),smoothstep(40.,176.,gl_FragCoord.z/gl_FragCoord.w)),1.);
 #include <colorspace_fragment>
 }`}
        />
      </mesh>
      {[
        [18, 24],
        [25, 43],
        [-12, 105],
        [-52, 97],
        [-50, 24],
        [-72, 2],
        [-177, -15],
        [-137, -33],
        [-23, -113],
        [23, -59],
        [14, -16],
        [-24, -33],
      ].map(([x, z], i) => (
        <Sailboat key={i} index={i} x={x} z={z} />
      ))}
    </>
  );
}
