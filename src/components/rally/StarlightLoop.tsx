/**
 * Starlight Loop scenery: deep space around a floating ribbon road.
 * A nebula sky and starfield that follow the camera, a ringed candy planet,
 * cratered moons, and slow drifting sparkles. Everything is painted on canvases
 * at load time, so there are no image downloads.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { createRng } from "../../game/rng";
import { courses, hoops, hoopRadius } from "../../game/rally/course";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}
function texture(c: HTMLCanvasElement, wrap = false) {
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  if (wrap) t.wrapS = T.RepeatWrapping;
  return t;
}

/** Soft nebula clouds and a dense, coloured starfield on the inside of a big sphere. */
function paintNebula() {
  const [c, g] = canvas(4096, 2048),
    rng = createRng(905);
  const base = g.createLinearGradient(0, 0, 0, 2048);
  base.addColorStop(0, "#05040f");
  base.addColorStop(0.5, "#0b0820");
  base.addColorStop(1, "#04030b");
  g.fillStyle = base;
  g.fillRect(0, 0, 4096, 2048);
  g.globalCompositeOperation = "lighter";
  const clouds = ["#6b3cff", "#ff5fb4", "#2fd6ff", "#9a5cff", "#ff9a6b", "#3a7bff"];
  for (let i = 0; i < 70; i++) {
    const x = rng.range(0, 4096),
      y = rng.range(500, 1550) + Math.sin(x / 650) * 260,
      r = rng.range(140, 620),
      col = rng.pick(clouds);
    for (const dx of [-4096, 0, 4096]) {
      const grad = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      grad.addColorStop(0, col + "26");
      grad.addColorStop(0.5, col + "10");
      grad.addColorStop(1, col + "00");
      g.fillStyle = grad;
      g.fillRect(x + dx - r, y - r, r * 2, r * 2);
    }
  }
  const tints = ["#ffffff", "#ffffff", "#cfe3ff", "#ffe6f4", "#fff3c4", "#c9fff4"];
  for (let i = 0; i < 9000; i++) {
    const x = rng.range(0, 4096),
      y = rng.range(0, 2048),
      r = rng.next() < 0.96 ? rng.range(0.4, 1.4) : rng.range(1.6, 3.2);
    g.fillStyle = rng.pick(tints);
    g.globalAlpha = rng.range(0.35, 1);
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    if (r > 2.4) {
      // Four-point sparkle on the brightest stars.
      g.globalAlpha = 0.5;
      g.fillRect(x - r * 5, y - 0.6, r * 10, 1.2);
      g.fillRect(x - 0.6, y - r * 5, 1.2, r * 10);
    }
  }
  g.globalAlpha = 1;
  return texture(c, true);
}

/** Banded candy-coloured gas giant. */
function paintPlanet() {
  const [c, g] = canvas(1024, 512),
    rng = createRng(77);
  const bands = ["#ffd3a8", "#ffb3c7", "#e2b8ff", "#ffe6c2", "#f59fb8", "#c9a7ff", "#ffd9b0"];
  let y = 0;
  while (y < 512) {
    const h = rng.range(10, 46);
    g.fillStyle = rng.pick(bands);
    g.fillRect(0, y, 1024, h + 2);
    y += h;
  }
  // Swirly storms and soft streaks.
  for (let i = 0; i < 260; i++) {
    g.fillStyle = rng.pick(["#ffffff22", "#a46bd822", "#ff8fb01c"]);
    g.beginPath();
    g.ellipse(rng.range(0, 1024), rng.range(0, 512), rng.range(20, 140), rng.range(2, 9), 0, 0, 7);
    g.fill();
  }
  g.fillStyle = "#ff8fb0aa";
  g.beginPath();
  g.ellipse(640, 300, 46, 22, 0, 0, 7);
  g.fill();
  g.fillStyle = "#fff0f6cc";
  g.beginPath();
  g.ellipse(636, 296, 26, 11, 0, 0, 7);
  g.fill();
  return texture(c, true);
}

/** Pale cratered moon surface with soft shading in each crater. */
function paintMoon(seed: number, tint: string) {
  const [c, g] = canvas(1024, 512),
    rng = createRng(seed);
  g.fillStyle = tint;
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rng.pick(["#00000010", "#ffffff12", "#00000008"]);
    g.beginPath();
    g.arc(rng.range(0, 1024), rng.range(0, 512), rng.range(4, 60), 0, 7);
    g.fill();
  }
  for (let i = 0; i < 160; i++) {
    const x = rng.range(0, 1024),
      y = rng.range(40, 472),
      r = i < 12 ? rng.range(22, 48) : rng.range(3, 18);
    const grad = g.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r);
    grad.addColorStop(0, "#00000038");
    grad.addColorStop(0.75, "#0000001c");
    grad.addColorStop(0.86, "#ffffff40");
    grad.addColorStop(1, "#ffffff00");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  return texture(c, true);
}

/** Radial gradient for the planet ring: soft pastel bands with gaps. */
function paintRing() {
  const [c, g] = canvas(1024, 8),
    rng = createRng(12);
  for (let x = 0; x < 1024; x++) {
    const t = x / 1024;
    const a = (0.35 + 0.65 * Math.sin(t * 3.14)) * (rng.next() > 0.08 ? 1 : 0.2) * (Math.sin(t * 60) > -0.7 ? 1 : 0.35);
    const hue = 290 - t * 70;
    g.fillStyle = `hsla(${hue}, 90%, 82%, ${a * 0.85})`;
    g.fillRect(x, 0, 1, 8);
  }
  return texture(c);
}

function glowSprite(color: string) {
  const [c, g] = canvas(256, 256);
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, color + "cc");
  grad.addColorStop(0.35, color + "44");
  grad.addColorStop(1, color + "00");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return texture(c);
}

/** Ring geometry whose UVs run from inner to outer edge, so a strip texture becomes bands. */
function ringGeometry(inner: number, outer: number) {
  const geo = new T.RingGeometry(inner, outer, 160, 1);
  const pos = geo.attributes.position,
    uv = geo.attributes.uv;
  const v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5);
  }
  return geo;
}

function Planet({ position, radius, map, tilt = 0, spin = 0.02 }: { position: [number, number, number]; radius: number; map: T.Texture; tilt?: number; spin?: number }) {
  const ref = useRef<T.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * spin;
  });
  return (
    <mesh ref={ref} position={position} rotation={[tilt, 0, tilt * 0.6]}>
      <sphereGeometry args={[radius, 64, 48]} />
      <meshStandardMaterial map={map} roughness={0.9} metalness={0} fog={false} emissive="#2a1a4a" emissiveIntensity={0.35} />
    </mesh>
  );
}

/** Glowing speed hoops standing over the road, each with a soft halo, spinning slowly. */
function Hoops() {
  const group = useRef<T.Group>(null);
  const halo = useMemo(() => glowSprite("#ff8fe0"), []);
  useEffect(() => () => halo.dispose(), [halo]);
  const placed = useMemo(
    () =>
      hoops.map((h, i) => {
        const p = courses.star.road(h.at, h.lane);
        return { ...p, i, color: ["#ff8fe0", "#8fd8ff", "#fff07a"][i % 3] };
      }),
    [],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current?.children.forEach((g, i) => {
      const ring = g.children[0] as T.Mesh;
      ring.rotation.z = t * 0.8 + i;
      const k = 1 + Math.sin(t * 4 + i) * 0.06;
      g.scale.setScalar(k);
    });
  });
  return (
    <group ref={group}>
      {placed.map((p) => (
        <group key={p.i} position={[p.x, p.y + hoopRadius + 0.3, p.z]} rotation={[0, p.yaw, 0]}>
          <mesh>
            <torusGeometry args={[hoopRadius, 0.22, 16, 64]} />
            <meshBasicMaterial color={p.color} toneMapped={false} fog={false} />
          </mesh>
          <mesh>
            <torusGeometry args={[hoopRadius, 0.5, 12, 64]} />
            <meshBasicMaterial color={p.color} transparent opacity={0.22} toneMapped={false} fog={false} depthWrite={false} blending={T.AdditiveBlending} />
          </mesh>
          {Array.from({ length: 8 }, (_, k) => (
            <mesh key={k} position={[Math.cos((k / 8) * 6.283) * hoopRadius, Math.sin((k / 8) * 6.283) * hoopRadius, 0]}>
              <sphereGeometry args={[0.16, 8, 8]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} fog={false} />
            </mesh>
          ))}
          <sprite scale={[hoopRadius * 4, hoopRadius * 4, 1]}>
            <spriteMaterial map={halo} color={p.color} transparent opacity={0.5} fog={false} depthWrite={false} blending={T.AdditiveBlending} />
          </sprite>
        </group>
      ))}
    </group>
  );
}

/** A huge blue world far below the road, with cloud swirls and a glowing atmosphere rim. */
function paintWorld() {
  const [c, g] = canvas(2048, 1024),
    rng = createRng(222);
  const sea = g.createLinearGradient(0, 0, 0, 1024);
  sea.addColorStop(0, "#1b4fa8");
  sea.addColorStop(0.5, "#2a74d6");
  sea.addColorStop(1, "#163f8c");
  g.fillStyle = sea;
  g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = rng.pick(["#3f9a6bcc", "#6fb36acc", "#c9b37dbb"]);
    g.beginPath();
    g.ellipse(rng.range(0, 2048), rng.range(200, 824), rng.range(40, 190), rng.range(30, 120), rng.range(0, 3), 0, 7);
    g.fill();
  }
  for (let i = 0; i < 1100; i++) {
    g.fillStyle = "#ffffff" + rng.pick(["50", "80", "b0"]);
    g.beginPath();
    g.ellipse(rng.range(0, 2048), rng.range(0, 1024), rng.range(20, 160), rng.range(4, 18), rng.range(-0.3, 0.3), 0, 7);
    g.fill();
  }
  return texture(c, true);
}

/** Glowing spiky gem-stars floating all around the course. */
function Gems() {
  const ref = useRef<T.InstancedMesh>(null);
  const n = 40;
  const data = useMemo(() => {
    const rng = createRng(909);
    const cols = ["#ff7ac8", "#7fb8ff", "#7dffb0", "#ffe27a", "#c49bff"];
    return Array.from({ length: n }, () => ({
      p: new T.Vector3(rng.range(-260, 90), rng.range(-30, 90), rng.range(-200, 170)),
      r: rng.range(1.4, 3.6),
      c: new T.Color(rng.pick(cols)),
      w: rng.range(0.2, 0.8),
    }));
  }, []);
  const geo = useMemo(() => {
    // A chunky 3D star: an icosahedron with every other vertex pushed out.
    const g = new T.IcosahedronGeometry(1, 0);
    const a = g.attributes.position as T.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(a, i);
      v.multiplyScalar(i % 3 === 0 ? 1.7 : 0.9);
      a.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => {
    data.forEach((d, i) => ref.current!.setColorAt(i, d.c));
    ref.current!.instanceColor!.needsUpdate = true;
  }, [data]);
  const o = useMemo(() => new T.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    data.forEach((d, i) => {
      o.position.copy(d.p).setY(d.p.y + Math.sin(t * d.w + i) * 1.5);
      o.rotation.set(t * d.w, t * d.w * 0.7, 0);
      o.scale.setScalar(d.r);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geo, undefined, n]} frustumCulled={false}>
      <meshBasicMaterial toneMapped={false} fog={false} transparent opacity={0.9} />
    </instancedMesh>
  );
}

/** Our own start arch: a crescent moon gate topped with stars. */
function StartArch() {
  const p = courses.star.road(0, 0);
  const yaw = Math.atan2(p.dx, p.dz);
  const cols = ["#ff8fd0", "#8fd8ff", "#fff08f", "#9dffb8", "#c9a8ff"];
  return (
    <group position={[p.x, p.y, p.z]} rotation={[0, yaw, 0]}>
      <mesh position={[0, 0, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[9, 0.55, 16, 64, Math.PI]} />
        <meshBasicMaterial color="#ffd6f3" toneMapped={false} />
      </mesh>
      <mesh>
        <torusGeometry args={[9.9, 0.18, 8, 64, Math.PI]} />
        <meshBasicMaterial color="#8fe8ff" toneMapped={false} />
      </mesh>
      {cols.map((c, i) => {
        const a = 0.35 + (i / 4) * (Math.PI - 0.7);
        return (
          <mesh key={i} position={[Math.cos(a) * 9, Math.sin(a) * 9 + 1.4, 0]} rotation={[0, 0, i]}>
            <octahedronGeometry args={[i === 2 ? 1.8 : 1.2, 0]} />
            <meshBasicMaterial color={c} toneMapped={false} />
          </mesh>
        );
      })}
      <pointLight position={[0, 6, 0]} intensity={3} distance={40} color="#ffe8fb" />
    </group>
  );
}

/** Lumpy grey asteroids drifting and tumbling around the course. */
function Asteroids() {
  const ref = useRef<T.InstancedMesh>(null);
  const rocks = useMemo(() => {
    const rng = createRng(61);
    return Array.from({ length: 70 }, () => ({
      p: new T.Vector3(rng.range(-190, 60), rng.range(-40, 70), rng.range(-140, 130)),
      s: rng.range(1.2, 5.5),
      spin: new T.Vector3(rng.range(-0.4, 0.4), rng.range(-0.4, 0.4), rng.range(-0.4, 0.4)),
      phase: rng.range(0, 6.3),
    }));
  }, []);
  const geo = useMemo(() => {
    const g = new T.IcosahedronGeometry(1, 2);
    const rng = createRng(9);
    const v = new T.Vector3();
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).multiplyScalar(rng.range(0.78, 1.12));
      g.attributes.position.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const o = useMemo(() => new T.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    rocks.forEach((r, i) => {
      o.position.copy(r.p).setY(r.p.y + Math.sin(t * 0.4 + r.phase) * 2);
      o.rotation.set(r.spin.x * t, r.spin.y * t, r.spin.z * t);
      o.scale.setScalar(r.s);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geo, undefined, rocks.length]} frustumCulled={false}>
      <meshStandardMaterial color="#8d8494" roughness={0.95} flatShading fog={false} />
    </instancedMesh>
  );
}

export function StarlightLoop() {
  const sky = useRef<T.Mesh>(null);
  const nebula = useMemo(paintNebula, []);
  const giant = useMemo(paintPlanet, []);
  const moonA = useMemo(() => paintMoon(31, "#c9c2d8"), []);
  const moonB = useMemo(() => paintMoon(58, "#d8c7b8"), []);
  const moonC = useMemo(() => paintMoon(84, "#b8d4e0"), []);
  const ring = useMemo(paintRing, []);
  const world = useMemo(paintWorld, []);
  const rim = useMemo(() => glowSprite("#6fc3ff"), []);
  useEffect(() => () => { world.dispose(); rim.dispose(); }, [world, rim]);
  const ringGeo = useMemo(() => ringGeometry(58, 104), []);
  const pinkGlow = useMemo(() => glowSprite("#ff8fd0"), []);
  const blueGlow = useMemo(() => glowSprite("#7fb6ff"), []);
  useEffect(
    () => () => {
      for (const t of [nebula, giant, moonA, moonB, moonC, ring, pinkGlow, blueGlow]) t.dispose();
      ringGeo.dispose();
    },
    [nebula, giant, moonA, moonB, moonC, ring, ringGeo, pinkGlow, blueGlow],
  );

  // Close drifting sparkles that give a sense of speed.
  const dust = useMemo(() => {
    const rng = createRng(4);
    const pos = new Float32Array(2400 * 3);
    for (let i = 0; i < 2400; i++) {
      pos[i * 3] = rng.range(-230, 70);
      pos[i * 3 + 1] = rng.range(-60, 70);
      pos[i * 3 + 2] = rng.range(-170, 150);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    return geo;
  }, []);
  useEffect(() => () => dust.dispose(), [dust]);
  const dustRef = useRef<T.Points>(null);

  useFrame(({ camera, clock }) => {
    sky.current!.position.copy(camera.position);
    const m = dustRef.current?.material as T.PointsMaterial | undefined;
    if (m) m.opacity = 0.65 + Math.sin(clock.elapsedTime * 2.2) * 0.2;
  });

  return (
    <>
      <color attach="background" args={["#05040f"]} />
      <mesh ref={sky} renderOrder={-1}>
        <sphereGeometry args={[300, 64, 32]} />
        <meshBasicMaterial map={nebula} side={T.BackSide} fog={false} toneMapped={false} depthWrite={false} />
      </mesh>
      <ambientLight intensity={0.5} color="#b9a8ff" />
      <pointLight position={[-80, 60, 40]} intensity={2.2} distance={0} decay={0} color="#ffe6f2" />

      {/* Scenery is laid out around the ring's centre. */}
      <group position={[121, 0, 0]}>
      {/* Ringed candy giant, high on the horizon */}
      <group position={[-60, 55, -230]} rotation={[0.35, 0, -0.25]}>
        <Planet position={[0, 0, 0]} radius={52} map={giant} spin={0.015} />
        <mesh geometry={ringGeo} rotation-x={-Math.PI / 2 + 0.12}>
          <meshBasicMaterial map={ring} transparent side={T.DoubleSide} fog={false} toneMapped={false} depthWrite={false} />
        </mesh>
        <sprite scale={[190, 190, 1]}>
          <spriteMaterial map={pinkGlow} transparent opacity={0.45} fog={false} depthWrite={false} blending={T.AdditiveBlending} />
        </sprite>
      </group>

      {/* Big cratered moon below the road, close enough to feel huge */}
      <Planet position={[-55, -120, 0]} radius={62} map={moonA} tilt={0.3} spin={0.01} />
      <sprite position={[-55, -120, 0]} scale={[170, 170, 1]}>
        <spriteMaterial map={blueGlow} transparent opacity={0.35} fog={false} depthWrite={false} blending={T.AdditiveBlending} />
      </sprite>
      {/* Two smaller moons */}
      <Planet position={[70, 25, 90]} radius={16} map={moonB} tilt={0.5} spin={0.03} />
      <Planet position={[-200, 30, -110]} radius={22} map={moonC} tilt={-0.2} spin={0.02} />

      {/* A huge world below, its glowing rim curving across the view */}
      <mesh position={[-60, -560, 0]} rotation={[0.3, 0, 0.1]}>
        <sphereGeometry args={[470, 128, 80]} />
        <meshStandardMaterial map={world} emissiveMap={world} roughness={0.8} emissive="#ffffff" emissiveIntensity={0.55} fog={false} />
      </mesh>
      <mesh position={[-60, -560, 0]}>
        <sphereGeometry args={[492, 96, 64]} />
        <meshBasicMaterial color="#7fd0ff" transparent opacity={0.3} side={T.BackSide} fog={false} depthWrite={false} blending={T.AdditiveBlending} />
      </mesh>
      <Asteroids />
      <Gems />
      <points ref={dustRef} geometry={dust}>
        <pointsMaterial size={0.35} color="#e9e2ff" transparent opacity={0.7} sizeAttenuation fog={false} depthWrite={false} blending={T.AdditiveBlending} />
      </points>
      </group>
      <StartArch />
      <Hoops />
    </>
  );
}
