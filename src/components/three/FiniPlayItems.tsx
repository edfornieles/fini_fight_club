/**
 * Physical 3D play things on a little picnic blanket in front of the Fini.
 *  - Food (strawberry, cookie): pick it up, drag it to the Fini's mouth, let go → it eats it.
 *  - Ball: grab it and flick it toward the Fini → it flies over and the Fini catches it
 *    (the catch itself is FiniToys + the fin_custom_catch_throw clip). A weak flick just
 *    drops, bounces and rolls back to the blanket.
 * Pointer events on these items never reach the page's own Fini drag/tickle handlers.
 */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { EAT } from "../../lib/finiAssets";
import { setActionFace } from "../../lib/finiFaceMood";
import { Box3, Plane, Raycaster, Vector2, Vector3, type Group, type Object3D } from "three";

export type FoodKind = "strawberry" | "cookie";
export type PlayHandlers = {
  onFeed: (kind: FoodKind) => void;
  /** Ball thrown from this world position; the Fini should catch it. */
  onThrow: (from: [number, number, number]) => void;
  /** True while the ball is with the Fini (caught / flying back). */
  ballAway: boolean;
  /** Filled in by the 3D scene: call from an HTML icon's pointerdown to pick an item up. */
  startRef: MutableRefObject<((kind: FoodKind | "ball", clientX: number, clientY: number) => void) | null>;
};

type Kind = FoodKind | "ball";
type Mode = "rest" | "drag" | "fall" | "return" | "eaten" | "away" | "pop";
type ItemState = { face?: "open" | "munch" | null; bites: number; mode: Mode; pos: Vector3; vel: Vector3; t: number; trail: { p: Vector3; at: number }[] };

const HOME: Record<Kind, Vector3> = {
  strawberry: new Vector3(-1.02, 0.12, 1.25),
  cookie: new Vector3(-0.68, 0.08, 1.35),
  ball: new Vector3(0.92, 0.15, 1.3),
};
const KINDS: Kind[] = ["strawberry", "cookie", "ball"];
const GROUND = 0.08;

const ray = new Raycaster();
const ndc = new Vector2();
const hit = new Vector3();
const head = new Vector3();
const tmp = new Vector3();
const box = new Box3();
const pawL = new Vector3();
const pawR = new Vector3();

export function FiniPlayItems({ rigRef, play }: { rigRef: MutableRefObject<Object3D | null>; play: PlayHandlers }) {
  const { camera, gl } = useThree();
  const groups = useRef<Record<Kind, Group | null>>({ strawberry: null, cookie: null, ball: null });
  const st = useMemo(
    () => Object.fromEntries(KINDS.map((k) => [k, { mode: "rest", pos: HOME[k].clone(), vel: new Vector3(), t: 0, bites: 0, trail: [] } as ItemState])) as unknown as Record<Kind, ItemState>,
    [],
  );
  const dragging = useRef<Kind | null>(null);
  const plane = useRef(new Plane(new Vector3(0, 0, 1), -1.3));
  const crumbs = useRef<Group>(null);
  const crumbT = useRef(-1);
  const playRef = useRef(play);
  playRef.current = play;

  // When the Fini has thrown the ball back (ballAway → false), pop it onto the blanket again.
  useEffect(() => {
    const b = st.ball;
    if (!play.ballAway && b.mode === "away") b.mode = "rest";
  }, [play.ballAway, st]);


  function headScreen(): Vector2 | null {
    const rig = rigRef.current;
    if (!rig) return null;
    // The face sits ~60% up the Fini's body (bone origins don't line up with the drawn face).
    box.setFromObject(rig);
    if (box.isEmpty()) return null;
    box.getCenter(head);
    head.y = box.min.y + (box.max.y - box.min.y) * 0.6;
    head.z = box.max.z;
    const p = head.clone().project(camera);
    return new Vector2(p.x, p.y);
  }

  function pointerToPlane(clientX: number, clientY: number) {
    const r = gl.domElement.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane.current, hit) ? hit : null;
  }

  function begin(kind: Kind, cx: number, cy: number) {
      const s = st[kind];
      if (s.mode === "eaten" || s.mode === "away") return;
      dragging.current = kind;
      s.mode = "drag";
      s.trail = [];
      plane.current.constant = -HOME[kind].z;
      const p0 = pointerToPlane(cx, cy);
      if (p0) { s.pos.set(p0.x, Math.max(GROUND, p0.y), HOME[kind].z); groups.current[kind]?.position.copy(s.pos); }
      document.body.style.cursor = "grabbing";

      const move = (ev: PointerEvent) => {
        const p = pointerToPlane(ev.clientX, ev.clientY);
        if (!p) return;
        s.pos.set(p.x, Math.max(GROUND, p.y), HOME[kind].z);
        const now = performance.now();
        s.trail.push({ p: s.pos.clone(), at: now });
        while (s.trail.length && now - s.trail[0].at > 120) s.trail.shift();
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        dragging.current = null;
        document.body.style.cursor = "";
        release(kind);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
  }
  useEffect(() => {
    play.startRef.current = begin;
    return () => { play.startRef.current = null; };
  });

  function release(kind: Kind) {
    const s = st[kind];
    if (kind === "ball") {
      const tr = s.trail;
      const v = new Vector3();
      if (tr.length >= 2) {
        const a = tr[0], b = tr[tr.length - 1];
        const dt = Math.max(0.016, (b.at - a.at) / 1000);
        v.subVectors(b.p, a.p).divideScalar(dt);
      }
      // A flick upward (or a fast toss) heads to the Fini → hand over to the catch.
      if (v.y > 1.1 || v.length() > 2.4) {
        s.mode = "away";
        playRef.current.onThrow([s.pos.x, s.pos.y, s.pos.z]);
        return;
      }
      s.mode = "fall";
      s.vel.copy(v).multiplyScalar(0.5);
      s.vel.z = 0;
      return;
    }
    // Food: close enough to the mouth on screen → eaten.
    // Generous for small hands: dropping a treat anywhere on the Fini (or near its face) feeds it.
    const h = headScreen();
    const p = s.pos.clone().project(camera);
    let onFini = false;
    if (h && !box.isEmpty()) {
      let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
      for (let i = 0; i < 8; i++) {
        tmp.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
        x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y);
      }
      const m = 0.06;
      onFini = p.x > x0 - m && p.x < x1 + m && p.y > y0 - m && p.y < y1 + m;
    }
    if (h && (onFini || Math.hypot(p.x - h.x, p.y - h.y) < 0.3)) {
      s.mode = "eaten";
      s.t = 0;
      s.bites = 0;
      s.face = null;
      playRef.current.onFeed(kind);
      return;
    }
    s.mode = "return";
    s.t = 0;
  }

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    for (const k of KINDS) {
      const s = st[k];
      const g = groups.current[k];
      if (!g) continue;
      const home = HOME[k];
      g.visible = s.mode !== "away" && s.mode !== "rest";
      let scale = 1;
      if (s.mode === "rest") {
        s.pos.lerp(home, 0.2);
        const bob = Math.sin(performance.now() / 600 + home.x * 3) * 0.012;
        g.position.set(s.pos.x, s.pos.y + bob, s.pos.z);
        g.rotation.y += d * 0.4;
      } else if (s.mode === "drag") {
        g.position.lerp(s.pos, 0.55);
        g.rotation.z = Math.sin(performance.now() / 120) * 0.12;
        scale = 1.12;
      } else if (s.mode === "fall") {
        s.vel.y -= 9.8 * d;
        s.pos.addScaledVector(s.vel, d);
        if (s.pos.y < GROUND + 0.07) {
          s.pos.y = GROUND + 0.07;
          if (Math.abs(s.vel.y) > 0.6) { s.vel.y *= -0.45; s.vel.x *= 0.7; } else { s.mode = "return"; s.t = 0; }
        }
        g.position.copy(s.pos);
        g.rotation.z -= s.vel.x * d * 6;
      } else if (s.mode === "return") {
        // Dropped without feeding/throwing: shrink away (it goes back in the tray).
        s.t += d;
        g.position.copy(s.pos);
        scale = Math.max(0, 1 - s.t / 0.35);
        if (s.t >= 0.35) s.mode = "rest";
      } else if (s.mode === "eaten") {
        s.t += d;
        // Held in the paws while the Fini eats it: glide in, then a bite at each chomp.
        const rig = rigRef.current;
        const hl = rig?.getObjectByName("Fin_Bone_Hand_L");
        const hr = rig?.getObjectByName("Fin_Bone_Hand_R");
        if (hl && hr) {
          hl.getWorldPosition(pawL);
          hr.getWorldPosition(pawR);
          tmp.addVectors(pawL, pawR).multiplyScalar(0.5);
        } else tmp.copy(head);
        // Hold it just in front of the mouth, not inside the round body.
        if (!box.isEmpty()) {
          tmp.y = head.y - 0.08; // mouth height
          tmp.z = Math.max(tmp.z, box.max.z + 0.16); // clear of the leaning face
        }
        const u = Math.min(1, s.t / 0.45);
        const done = EAT.bites.filter((b) => s.t >= b).length;
        const last = EAT.bites[EAT.bites.length - 1];
        // Mouth: open wide just before each bite, snap shut and munch after it.
        const next = EAT.bites[done];
        const face: "open" | "munch" | null =
          next !== undefined && s.t > next - 0.3 ? "open" : done > 0 && s.t < last + 0.6 ? "munch" : null;
        if (rig && face !== s.face) { s.face = face; setActionFace(rig, face); }
        // On the chomp the treat pushes into the open mouth a little.
        const push = next !== undefined && s.t > next - 0.12 ? 0.06 : 0;
        tmp.z -= push;
        g.position.lerpVectors(s.pos, tmp, u * u * (3 - 2 * u));
        if (done > s.bites) {
          s.bites = done;
          crumbT.current = 0;
          if (crumbs.current) crumbs.current.position.copy(g.position);
        }
        // each bite takes a chunk; a tiny squash on the bite frame
        const sinceBite = done ? s.t - EAT.bites[done - 1] : 1;
        scale = 1.6 * (1 - done / EAT.bites.length) * (sinceBite < 0.12 ? 0.85 : 1);
        g.rotation.z = Math.sin(s.t * 9) * 0.06;
        if (s.t > last + 0.6) { s.mode = "rest"; if (rig && s.face) setActionFace(rig, null); s.face = null; }
      } else if (s.mode === "pop") {
        s.t += d;
        const u = Math.min(1, s.t / 0.45);
        scale = u < 1 ? Math.sin(u * Math.PI * 0.5) * (1 + Math.sin(u * Math.PI) * 0.25) : 1;
        g.position.copy(home);
        if (u >= 1) s.mode = "rest";
      }
      g.scale.setScalar(Math.max(0.0001, scale));
    }
    // Sparkly crumbs when something is eaten.
    if (crumbs.current) {
      const c = crumbs.current;
      if (crumbT.current >= 0) {
        crumbT.current += d;
        const p = crumbT.current / 0.8;
        c.visible = p < 1;
        c.children.forEach((m, i) => {
          const a = (i / c.children.length) * Math.PI * 2;
          m.position.set(Math.cos(a) * p * 0.35, Math.sin(a) * p * 0.3 + p * 0.1 - p * p * 0.3, 0.05);
          m.scale.setScalar(Math.max(0.001, (1 - p) * 0.035));
        });
        if (p >= 1) crumbT.current = -1;
      } else c.visible = false;
    }
  });


  return (
    <group>
      <group ref={(g) => { groups.current.strawberry = g; }}>
        <mesh castShadow scale={[1, 1.15, 1]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.075, 0.13, 18]} />
          <meshStandardMaterial color="#f0435a" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.02, 0]} castShadow>
          <sphereGeometry args={[0.076, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#f0435a" roughness={0.35} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.cos(i * 1.26) * 0.045, 0.085, Math.sin(i * 1.26) * 0.045]} rotation={[0, -i * 1.26, 0.9]}>
            <coneGeometry args={[0.018, 0.06, 4]} />
            <meshStandardMaterial color="#4fb35a" />
          </mesh>
        ))}
        {/* invisible bigger grab target */}
        <mesh visible={false}><sphereGeometry args={[0.15, 8, 6]} /></mesh>
      </group>

      <group ref={(g) => { groups.current.cookie = g; }}>
        <mesh castShadow rotation={[Math.PI / 2.4, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.03, 26]} />
          <meshStandardMaterial color="#d99a52" roughness={0.8} />
        </mesh>
        {[[0.03, 0.02], [-0.04, 0.01], [0.0, -0.04], [0.045, -0.03], [-0.02, 0.05]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.012 + z * 0.4, 0.016 - z * 0.3]}>
            <sphereGeometry args={[0.012, 8, 6]} />
            <meshStandardMaterial color="#5a3417" />
          </mesh>
        ))}
        <mesh visible={false}><sphereGeometry args={[0.15, 8, 6]} /></mesh>
      </group>

      <group ref={(g) => { groups.current.ball = g; }}>
        <mesh castShadow>
          <sphereGeometry args={[0.11, 24, 18]} />
          <meshStandardMaterial color="#ff7ca3" roughness={0.35} metalness={0.05} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 4]}>
          <torusGeometry args={[0.108, 0.013, 10, 28]} />
          <meshBasicMaterial color="#fff8e8" toneMapped={false} />
        </mesh>
        <mesh visible={false}><sphereGeometry args={[0.17, 8, 6]} /></mesh>
      </group>

      <group ref={crumbs} visible={false}>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshBasicMaterial color={i % 2 ? "#ffd36b" : "#ff9fc0"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
