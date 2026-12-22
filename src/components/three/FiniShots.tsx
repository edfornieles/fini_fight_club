/**
 * What Finis throw. Each family has its own attack (see ATTACKS): the shapes,
 * colours and flight here are the look of it, and never change the damage.
 */
import { useMemo, useRef, type MutableRefObject, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import { BackSide, DoubleSide, Shape, ShapeGeometry, Vector3, type Group, type Mesh, type MeshBasicMaterial, type Object3D } from "three";
import { FIRE_AT, LAND_AT, MEGA_WIND, type AttackKind } from "../../game/dojo/beats";

export type Shooter = { group: Object3D; rig: MutableRefObject<Object3D | null>; tokenId: number };
export type Shooters = Map<string, Shooter>;

const shape = (draw: (s: Shape) => void) => { const s = new Shape(); draw(s); return new ShapeGeometry(s, 8); };
const spikes = (points: number, inner: number) => shape((s) => {
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? inner : 1;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
});
export const STAR = spikes(5, 0.45);
const HEART = shape((s) => { s.moveTo(0, -0.95); s.bezierCurveTo(-1.5, 0.15, -0.75, 1.25, 0, 0.45); s.bezierCurveTo(0.75, 1.25, 1.5, 0.15, 0, -0.95); });
const LEAF = shape((s) => { s.moveTo(0, -1.25); s.quadraticCurveTo(0.85, -0.3, 0, 1.2); s.quadraticCurveTo(-0.85, -0.3, 0, -1.25); });
const SPARK = shape((s) => { s.moveTo(0.35, 1); s.lineTo(-0.5, -0.1); s.lineTo(-0.02, -0.1); s.lineTo(-0.35, -1); s.lineTo(0.5, 0.2); s.lineTo(0.02, 0.2); });
const DOT = shape((s) => { s.absarc(0, 0, 0.75, 0, Math.PI * 2, false); });

type Look = { main: string; bits: string[]; bit: ShapeGeometry; swarm?: { n: number; size: number; twist: number; spread: number; gap: number } };
const LOOK: Record<AttackKind, Look> = {
  shield: { main: "#f6b53c", bits: ["#ffd76a", "#f08a2c", "#fff3cc"], bit: STAR },
  zap: { main: "#7a6bff", bits: ["#9fe8ff", "#7a6bff", "#ffffff"], bit: SPARK },
  ring: { main: "#19c9b2", bits: ["#19c9b2", "#a4fff0", "#c58bff"], bit: DOT },
  ball: { main: "#cfe64a", bits: ["#cfe64a", "#fff8d6", "#c2a633"], bit: STAR },
  breath: { main: "#ffb14a", bits: ["#ff6f91", "#ffa652", "#ffe066", "#6fdc8c", "#66c7ff", "#a98bff"], bit: DOT },
  star: { main: "#ffd84a", bits: ["#ffd84a", "#fff6c9", "#ffb347"], bit: STAR, swarm: { n: 11, size: 0.13, twist: 5, spread: 0.15, gap: 0.1 } },
  spore: { main: "#b48cf0", bits: ["#c9a6ff", "#ffe9a8", "#8f6be0", "#f3e6ff"], bit: DOT, swarm: { n: 26, size: 0.12, twist: 4, spread: 0.24, gap: 0.05 } },
  heart: { main: "#ff8fc4", bits: ["#ff7fb6", "#ffd84a", "#8fd8ff", "#c79bff"], bit: HEART, swarm: { n: 15, size: 0.14, twist: 8, spread: 0.17, gap: 0.085 } },
  bubble: { main: "#ff9ecb", bits: ["#ffb3dd", "#c9b6ff", "#ffffff"], bit: DOT },
  leaf: { main: "#3fb874", bits: ["#3fb874", "#8fdc6a", "#1f8f5c", "#d9ef7c"], bit: LEAF, swarm: { n: 18, size: 0.15, twist: 11, spread: 0.2, gap: 0.08 } },
};
const KINKS = 9;
/** Dragon breath: puffs streaming out in rainbow bands. */
const PUFFS = 60, BANDS = 6;
const UP = new Vector3(0, 1, 0);

/** Throws leave from between the hands, breath from the mouth, magic from the horn. */
function muzzle({ group, rig }: Shooter, kind: AttackKind, out: Vector3) {
  const root = rig.current, fwd = root && new Vector3(0, 0, 1).transformDirection(root.matrixWorld);
  if (root && fwd && (kind === "breath" || kind === "heart")) {
    const head = root.getObjectByName("Fin_Bone_Head");
    if (head) { head.getWorldPosition(out).addScaledVector(fwd, kind === "breath" ? 0.5 : 0.42).setY(out.y + (kind === "breath" ? 0.24 : 0.68)); return; }
  }
  const l = root?.getObjectByName("Fin_Bone_Hand_L"), r = root?.getObjectByName("Fin_Bone_Hand_R");
  if (!fwd || !l || !r) { group.getWorldPosition(out).setY(0.7); return; }
  l.getWorldPosition(out);
  out.lerp(r.getWorldPosition(new Vector3()), 0.5).addScaledVector(fwd, 0.22);
}

const Flat = ({ color, opacity = 1 }: { color: string; opacity?: number }) =>
  <meshBasicMaterial color={color} transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} side={DoubleSide} toneMapped={false} />;

/** The solid thing being thrown, if the attack has one. */
function Body({ kind }: { kind: AttackKind }): ReactNode {
  if (kind === "bubble") return [0.34, 0.13, 0.09, 0.06].map((r, i) => (
    <group key={i}>
      <mesh><sphereGeometry args={[r, 28, 20]} /><Flat color={i % 2 ? "#c9b0ff" : "#ff9ecb"} opacity={0.78} /></mesh>
      <mesh position={[-r * 0.35, r * 0.4, r * 0.75]} scale={r * 0.2}><sphereGeometry args={[1, 12, 8]} /><Flat color="#ffffff" /></mesh>
    </group>
  ));
  if (kind === "ball") return (
    <group>
      <mesh castShadow><sphereGeometry args={[0.2, 28, 20]} /><meshStandardMaterial color="#cfe64a" emissive="#7d8c1c" emissiveIntensity={0.5} roughness={0.9} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.11, 0, 0]} rotation-y={Math.PI / 2}><torusGeometry args={[0.168, 0.014, 8, 36]} /><Flat color="#fffdf0" /></mesh>)}
    </group>
  );
  if (kind === "shield") return (
    <group>
      <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.3, 0.3, 0.07, 36]} /><meshStandardMaterial color="#f6b53c" emissive="#a85f10" emissiveIntensity={0.45} roughness={0.5} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s} position-z={s * 0.04}>
          <mesh scale={0.235}><circleGeometry args={[1, 36]} /><Flat color="#fff3cc" /></mesh>
          <mesh position-z={s * 0.004} scale={0.17} geometry={STAR}><Flat color="#ef6a5b" /></mesh>
        </group>
      ))}
    </group>
  );
  if (kind === "star") return <Billboard scale={0.3}><mesh geometry={STAR}><Flat color="#fff2a8" /></mesh><mesh geometry={STAR} scale={0.62} position-z={0.02}><Flat color="#ffc93a" /></mesh></Billboard>;
  return null;
}

export function Shot({ from, to, kind, at, start, blocked, mega = false }: {
  from?: Shooter; to?: Shooter; kind: AttackKind;
  /** Seconds into the beat. */
  at: number;
  start: MutableRefObject<number>; blocked: boolean; mega?: boolean;
}) {
  const root = useRef<Group>(null), charge = useRef<Group>(null), body = useRef<Group>(null), swarm = useRef<Group>(null), rings = useRef<Group>(null), bolt = useRef<Group>(null), breath = useRef<Group>(null);
  const big = mega ? 1.9 : 1;
  const shield = useRef<Mesh>(null), ring = useRef<Mesh>(null), burst = useRef<Group>(null);
  const look = LOOK[kind];
  const v = useMemo(() => ({ m: new Vector3(), hit: new Vector3(), a: new Vector3(), b: new Vector3(), d: new Vector3(), side: new Vector3(), tick: -1, kinks: Array.from({ length: (KINKS + 1) * 2 }, () => new Vector3()) }), []);

  /** Where a thrown thing is, `p` of the way there. */
  const path = (p: number, out: Vector3) => {
    out.lerpVectors(v.m, v.hit, p);
    if (kind === "ball") {
      // One bounce on the grass on the way.
      const q = p < 0.55 ? p / 0.55 : (p - 0.55) / 0.45;
      out.y = p < 0.55 ? v.m.y + 0.3 * Math.sin(q * Math.PI) - (v.m.y - 0.2) * q * q : 0.2 + (v.hit.y - 0.2) * q + 0.35 * Math.sin(q * Math.PI);
    } else out.y += Math.sin(p * Math.PI) * (kind === "shield" ? 0.15 : 0.42);
    if (kind === "shield") out.addScaledVector(v.side, Math.sin(p * Math.PI) * 0.45);
    return out;
  };

  useFrame(({ clock }) => {
    const g = root.current!;
    const t = (performance.now() - start.current) / 1000 - at, wind = mega ? MEGA_WIND : 0;
    g.visible = t > 0.05 - wind && t < LAND_AT + 0.75 && !!from && !!to;
    if (!g.visible || !from || !to) return;
    const time = clock.elapsedTime;
    // Follow the hands until release, then keep the flight path fixed.
    if (t < FIRE_AT + 0.05) muzzle(from, kind, v.m);
    to.group.getWorldPosition(v.hit).setY(0.82);
    v.d.copy(v.hit).sub(v.m).setY(0).normalize();
    v.hit.addScaledVector(v.d, -0.42);
    v.side.crossVectors(v.d, UP);

    const p = Math.min(1, Math.max(0, (t - FIRE_AT) / (LAND_AT - FIRE_AT)));
    const k = (t - LAND_AT) / 0.7, flying = p > 0 && p < 1;
    const grow = Math.min(1, (t + wind) / (FIRE_AT + wind));

    // Charging: little bits swirl in towards the hands.
    const c = charge.current!;
    c.visible = t < FIRE_AT + 0.06;
    if (c.visible) {
      c.position.copy(v.m);
      c.children.forEach((o, i) => {
        if (!i) { o.scale.setScalar(0.17 * big * grow * (1 + 0.16 * Math.sin(time * 34))); return; }
        const a = time * 7 + (i / (c.children.length - 1)) * Math.PI * 2, r = 0.55 * big * (1 - grow * 0.75);
        o.position.set(Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 1.3) * 0.15);
        o.scale.setScalar((0.05 + 0.05 * grow) * big);
      });
    }

    const f = body.current!;
    f.visible = flying;
    if (flying) {
      path(p, f.position);
      f.scale.setScalar(1);
      if (kind === "bubble") {
        f.scale.set(1 + 0.1 * Math.sin(time * 26), 1 - 0.1 * Math.sin(time * 26), 1);
        f.children.forEach((o, i) => { if (i) o.position.copy(v.d).multiplyScalar(-0.3 * i * Math.min(1, p * 3)).setY(0.08 * Math.sin(time * 12 + i * 2)); });
      } else if (kind === "ball") {
        const flat = Math.max(0, 1 - Math.abs(p - 0.55) * 14) * 0.35;
        f.scale.set(1 + flat * 0.6, 1 - flat, 1 + flat * 0.6); f.rotation.z = -time * 14;
      } else if (kind === "shield") { f.rotation.set(-1.05, 0, 0); f.children[0].rotation.z = -time * 20; }
      else if (kind === "star") f.children[0].scale.setScalar(0.3 + 0.03 * Math.sin(time * 30));
      f.scale.multiplyScalar(big);
    }

    const s = swarm.current!, sw = look.swarm;
    s.visible = !!sw && flying;
    if (sw && s.visible) s.children.forEach((o, i) => {
      const q = Math.max(0, p - (i * sw.gap) / Math.max(0.8, v.m.distanceTo(v.hit)));
      const a = time * sw.twist + i * 2.1, r = sw.spread * (mega ? 1.6 : 1) * (0.6 + (i % 4) * 0.35) * Math.min(1, p * 4);
      path(q, o.position).addScaledVector(v.side, Math.cos(a) * r);
      o.position.y += Math.sin(a) * r;
      o.rotation.set(a * 0.6, a * 0.8, a);
      o.scale.setScalar(sw.size * (mega ? 1.6 : 1) * (1 - 0.4 * (i / sw.n)) * (0.8 + (i % 3) * 0.2));
    });

    const rs = rings.current!;
    rs.visible = kind === "ring" && t > FIRE_AT && t < LAND_AT + 0.2;
    if (rs.visible) rs.children.forEach((o, i) => {
      const q = (t - FIRE_AT - i * 0.075) / (LAND_AT - FIRE_AT - 0.05);
      o.visible = q > 0 && q < 1;
      if (!o.visible) return;
      o.position.lerpVectors(v.m, v.hit, q);
      o.lookAt(v.a.copy(o.position).add(v.d));
      o.scale.setScalar((0.16 + 0.42 * q) * (mega ? 1.6 : 1) * (1 + 0.05 * Math.sin(time * 40 + i)));
      ((o as Mesh).material as MeshBasicMaterial).opacity = Math.min(1, (1 - q) * 4) * 0.9;
    });

    // Lightning: a jagged arc that redraws itself, with a thinner twin.
    const bo = bolt.current!;
    bo.visible = kind === "zap" && p > 0 && t < LAND_AT + 0.2;
    if (bo.visible) {
      const tick = Math.floor(time * 22), lead = Math.min(1, p * 1.7), tail = Math.max(0, (t - LAND_AT + 0.02) / 0.18);
      if (tick !== v.tick) {
        v.tick = tick;
        v.kinks.forEach((o, i) => { const twin = i > KINKS, e = i % (KINKS + 1), amp = e === 0 || e === KINKS ? 0.02 : twin ? 0.34 : 0.2; o.set((Math.random() - 0.5) * amp * 1.6, (Math.random() - 0.5) * amp * 2, 0).multiplyScalar(mega ? 1.5 : 1); });
      }
      const node = (line: number, i: number, out: Vector3) => {
        const q = tail + (lead - tail) * (i / KINKS), kink = v.kinks[line * (KINKS + 1) + i];
        out.lerpVectors(v.m, v.hit, q).addScaledVector(v.side, kink.x);
        out.y += kink.y + Math.sin(q * Math.PI) * 0.12;
        return out;
      };
      bo.children.forEach((o, i) => {
        const line = i < KINKS ? 0 : 1, n = i % KINKS;
        node(line, n, v.a); node(line, n + 1, v.b);
        const len = Math.max(0.001, v.a.distanceTo(v.b));
        o.position.lerpVectors(v.a, v.b, 0.5);
        o.quaternion.setFromUnitVectors(UP, v.b.sub(v.a).normalize());
        const w = (line ? 0.45 : 1) * big * (0.8 + 0.35 * Math.sin(time * 60 + i));
        o.scale.set(w, len * 1.08, w);
      });
    }

    const br = breath.current!;
    br.visible = kind === "breath" && t > FIRE_AT - 0.04 && t < LAND_AT + 0.4;
    if (br.visible) br.children.forEach((o, i) => {
      // Each puff leaves the mouth in turn, swelling as the bands fan out.
      const q = (t - FIRE_AT + 0.04 - (i / PUFFS) * 0.46) / 0.36;
      o.visible = q > 0 && q < 1;
      if (!o.visible) return;
      const band = (BANDS - 1) / 2 - (i % BANDS), wob = Math.sin(i * 12.9 + time * 9);
      o.position.lerpVectors(v.m, v.hit, q).addScaledVector(v.side, wob * 0.07 * q * big);
      o.position.y += (band * 0.115 * q + wob * 0.02) * big;
      o.scale.setScalar((0.035 + 0.1 * Math.min(1, q * 1.6)) * big * Math.min(1, (1 - q) * 5));
    });

    shield.current!.visible = blocked && t > FIRE_AT && k < 0.8;
    if (shield.current!.visible) {
      to.group.getWorldPosition(shield.current!.position).setY(0.82);
      shield.current!.scale.setScalar(0.98 + (k > 0 ? 0.12 * Math.exp(-k * 6) * Math.cos(k * 30) : 0));
      (shield.current!.material as MeshBasicMaterial).opacity = 0.34 * (1 - Math.max(0, k) / 0.8);
    }
    ring.current!.visible = k > 0 && k < 0.9;
    if (ring.current!.visible) {
      to.group.getWorldPosition(ring.current!.position).setY(0.03);
      ring.current!.scale.setScalar(0.5 + (mega ? 3 : 1.5) * (1 - (1 - k) ** 3));
      (ring.current!.material as MeshBasicMaterial).opacity = 0.75 * (1 - k / 0.9);
    }
    const bu = burst.current!;
    bu.visible = k > 0 && k < 1;
    if (bu.visible) {
      bu.position.copy(v.hit);
      const out = 1 - (1 - k) ** 3, floaty = kind === "leaf" || kind === "heart" || kind === "spore";
      bu.children.forEach((o, i) => {
        if (i === 0) { o.scale.setScalar(k < 0.28 ? (0.25 + out * 0.6) * (mega ? 1.7 : 1) : 0.0001); return; }
        const a = (i / (bu.children.length - 1)) * Math.PI * 2 + (i % 3) * 0.4, r = (0.55 + (i % 4) * 0.2) * out * (mega ? 1.7 : 1);
        const fall = floaty ? 0.35 * k - 0.6 * k * k : 0.5 * k - 1.1 * k * k;
        o.position.set(Math.cos(a) * r + (floaty ? 0.1 * Math.sin(k * 9 + i) : 0), Math.sin(a) * r * 0.75 + fall, Math.sin(a * 2) * 0.25);
        o.children[0].rotation.z = a + k * (i % 2 ? 4 : -4);
        o.scale.setScalar((0.085 + (i % 3) * 0.035) * (mega ? 1.6 : 1) * (1 - k * k));
      });
    }
  });

  return (
    <group ref={root} visible={false}>
      <group ref={charge}>
        <mesh><sphereGeometry args={[1, 20, 14]} /><Flat color={look.main} opacity={0.6} /></mesh>
        {Array.from({ length: mega ? 14 : 6 }, (_, i) => <Billboard key={i}><mesh geometry={look.bit}><Flat color={look.bits[i % look.bits.length]} /></mesh></Billboard>)}
      </group>
      <group ref={body}><Body kind={kind} /></group>
      <group ref={swarm}>
        {look.swarm && Array.from({ length: look.swarm.n }, (_, i) => (
          <mesh key={i} geometry={look.bit}><Flat color={look.bits[i % look.bits.length]} /></mesh>
        ))}
      </group>
      <group ref={rings}>
        {kind === "ring" && [0, 1, 2, 3].map((i) => <mesh key={i}><torusGeometry args={[1, 0.11, 10, 40]} /><Flat color={look.bits[i % 3]} opacity={0.9} /></mesh>)}
      </group>
      <group ref={bolt}>
        {kind === "zap" && Array.from({ length: KINKS * 2 }, (_, i) => (
          <group key={i}>
            <mesh><cylinderGeometry args={[0.1, 0.1, 1, 10]} /><meshBasicMaterial color="#6a5cff" side={BackSide} transparent opacity={0.5} depthWrite={false} toneMapped={false} /></mesh>
            <mesh><cylinderGeometry args={[0.055, 0.055, 1, 10]} /><meshBasicMaterial color="#7fe3ff" side={BackSide} toneMapped={false} /></mesh>
            <mesh><cylinderGeometry args={[0.03, 0.03, 1, 8]} /><Flat color="#ffffff" /></mesh>
          </group>
        ))}
      </group>
      <group ref={breath}>
        {kind === "breath" && Array.from({ length: PUFFS }, (_, i) => <mesh key={i}><sphereGeometry args={[1, 14, 10]} /><Flat color={look.bits[i % BANDS]} /></mesh>)}
      </group>
      <mesh ref={shield} visible={false}><sphereGeometry args={[1, 32, 20]} /><Flat color="#8fd0ff" opacity={0.3} /></mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false}><ringGeometry args={[0.72, 1, 48]} /><Flat color={look.main} opacity={0.01} /></mesh>
      <group ref={burst}>
        {Array.from({ length: 15 }, (_, i) => (
          <Billboard key={i}><mesh geometry={i ? look.bit : STAR}><Flat color={i ? look.bits[i % look.bits.length] : "#fffdf0"} /></mesh></Billboard>
        ))}
      </group>
    </group>
  );
}
