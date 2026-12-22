import { Suspense, useEffect, useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { BoneAttached } from "./BoneAttached";
import { useGLTF, useAnimations, useVideoTexture } from "@react-three/drei";
import { Color, Mesh, MeshStandardMaterial } from "three";
import { PaintedButterfly, PaintedFoliage } from "./ForestDressing";
import type { Group, Object3D } from "three";
import type { FiniLiveMood } from "../../lib/finiMood";
import { asset } from "../../lib/assetUrl";

/**
 * Procedural emote/seasonal props that stand beside a Fini in the 3D stage —
 * Super Auto Pets-style accessories that amplify the Fini's emotional or
 * seasonal state (a festive Fini gets a tree, a celebrating one a balloon, a
 * match-day Fini a football). Built from primitives (no GLB needed) so they
 * render anywhere the Fini does and stay tiny in the bundle.
 *
 * The Fini rig has its origin at the feet (~1.8 units tall), so props sit on
 * the ground at y=0 and to one side so they never occlude the face.
 */

export type FiniPropKind =
  | "football" | "christmas_tree" | "trophy" | "balloon" | "gift"
  // GLB props extracted from the source animations (Route B — hand-placed).
  | "tv" | "remote" | "phone" | "mushroom" | "flower" | "cushion";

/** Gentle idle spin/bob so props feel alive next to the animated Fini. */
function useIdleSpin(speed = 0.6, bob = 0) {
  const ref = useRef<Group>(null);
  useFrame((s) => {
    const g = ref.current;
    if (!g) return;
    g.rotation.y = s.clock.elapsedTime * speed;
    if (bob) {
      // Capture the group's authored height once, then bob around it.
      if (g.userData.baseY == null) g.userData.baseY = g.position.y;
      g.position.y = g.userData.baseY + Math.sin(s.clock.elapsedTime * 1.6) * bob;
    }
  });
  return ref;
}

/** Classic black-and-white soccer ball: white sphere with dark pentagon patches. */
function Football() {
  const ref = useIdleSpin(0.9);
  // Patch directions roughly at icosahedral points — enough to read as a ball.
  const patches: [number, number, number][] = [
    [0, 0.34, 0], [0, -0.34, 0],
    [0.32, 0.1, 0], [-0.32, 0.1, 0],
    [0.16, -0.14, 0.28], [-0.16, -0.14, -0.28],
    [0.2, 0.12, -0.26], [-0.2, 0.12, 0.26],
  ];
  return (
    <group ref={ref} position={[0.8, 0.34, 0.25]} scale={0.34}>
      <mesh castShadow>
        <sphereGeometry args={[1, 24, 24]} />
        <meshStandardMaterial color="#fafafa" roughness={0.55} />
      </mesh>
      {patches.map((p, i) => (
        <mesh key={i} position={[p[0], p[1], p[2]]} scale={[1.02, 1.02, 1.02]}>
          {/* a flattened dark disc hugging the surface */}
          <cylinderGeometry args={[0.3, 0.3, 0.04, 5]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/** Stacked-cone Christmas tree with a star, trunk and a few baubles. */
function ChristmasTree() {
  const ref = useIdleSpin(0.35);
  const baubles: [number, number, number, string][] = [
    [0.18, 0.5, 0.1, "#ef4444"],
    [-0.2, 0.34, 0.05, "#f59e0b"],
    [0.12, 0.2, 0.18, "#3b82f6"],
    [-0.14, 0.62, -0.08, "#ec4899"],
  ];
  return (
    <group ref={ref} position={[0.95, 0, 0.15]} scale={0.78}>
      {/* trunk */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.16, 8]} />
        <meshStandardMaterial color="#7c4a21" roughness={0.9} />
      </mesh>
      {/* three foliage tiers */}
      <mesh position={[0, 0.34, 0]}>
        <coneGeometry args={[0.42, 0.5, 10]} />
        <meshStandardMaterial color="#1f7a3d" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <coneGeometry args={[0.32, 0.42, 10]} />
        <meshStandardMaterial color="#23914a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.88, 0]}>
        <coneGeometry args={[0.22, 0.34, 10]} />
        <meshStandardMaterial color="#2aa657" roughness={0.8} />
      </mesh>
      {/* star topper */}
      <mesh position={[0, 1.12, 0]} rotation={[0, 0, Math.PI / 5]}>
        <octahedronGeometry args={[0.1, 0]} />
        <meshStandardMaterial color="#ffd84a" emissive="#ffb300" emissiveIntensity={0.6} roughness={0.3} />
      </mesh>
      {baubles.map((b, i) => (
        <mesh key={i} position={[b[0], b[1], b[2]]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshStandardMaterial color={b[3] as string} roughness={0.25} metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

/** Gold winner's trophy — cup, stem, base, handles. */
function Trophy() {
  const ref = useIdleSpin(0.7);
  const gold = <meshStandardMaterial color="#ffcf3f" metalness={0.85} roughness={0.25} emissive="#7a5a00" emissiveIntensity={0.15} />;
  return (
    <group ref={ref} position={[0.82, 0, 0.2]} scale={0.6}>
      <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.34, 0.1, 0.34]} />{gold}</mesh>
      <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.06, 0.1, 0.16, 12]} />{gold}</mesh>
      <mesh position={[0, 0.34, 0]}><cylinderGeometry args={[0.22, 0.12, 0.28, 16]} />{gold}</mesh>
      <mesh position={[0.24, 0.36, 0]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.08, 0.02, 8, 16, Math.PI]} />{gold}</mesh>
      <mesh position={[-0.24, 0.36, 0]} rotation={[0, 0, -Math.PI / 2]}><torusGeometry args={[0.08, 0.02, 8, 16, Math.PI]} />{gold}</mesh>
    </group>
  );
}

/** A floating party balloon on a string — celebration. */
function Balloon() {
  const ref = useIdleSpin(0.4, 0.06);
  return (
    <group ref={ref} position={[0.85, 1.35, 0.1]} scale={0.6}>
      <mesh scale={[1, 1.18, 1]}>
        <sphereGeometry args={[0.28, 20, 20]} />
        <meshStandardMaterial color="#ff5d8f" roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.34, 0]}>
        <coneGeometry args={[0.05, 0.08, 8]} />
        <meshStandardMaterial color="#ff5d8f" roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.74, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.7, 4]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

/** A wrapped gift box — lid, ribbon cross, and a little bow. For a celebrating
 *  Fini (the gen-2 gift clip's box mesh isn't recoverable, so this stands in). */
function GiftBox() {
  const ref = useIdleSpin(0.5, 0.05);
  return (
    <group ref={ref} position={[0.85, 0.3, 0.25]} scale={0.6}>
      <mesh castShadow><boxGeometry args={[0.6, 0.55, 0.6]} /><meshStandardMaterial color="#e0457b" roughness={0.5} /></mesh>
      {/* ribbon cross */}
      <mesh position={[0, 0.01, 0]}><boxGeometry args={[0.64, 0.57, 0.12]} /><meshStandardMaterial color="#ffd34d" roughness={0.4} /></mesh>
      <mesh position={[0, 0.01, 0]}><boxGeometry args={[0.12, 0.57, 0.64]} /><meshStandardMaterial color="#ffd34d" roughness={0.4} /></mesh>
      {/* bow */}
      <mesh position={[-0.1, 0.32, 0]} rotation={[0, 0, 0.5]}><sphereGeometry args={[0.1, 12, 8]} /><meshStandardMaterial color="#ffd34d" roughness={0.4} /></mesh>
      <mesh position={[0.1, 0.32, 0]} rotation={[0, 0, -0.5]}><sphereGeometry args={[0.1, 12, 8]} /><meshStandardMaterial color="#ffd34d" roughness={0.4} /></mesh>
    </group>
  );
}

const PROPS: Partial<Record<FiniPropKind, () => JSX.Element>> = {
  football: Football,
  christmas_tree: ChristmasTree,
  trophy: Trophy,
  balloon: Balloon,
  gift: GiftBox,
};

// GLB props extracted from the source animations (Route B). Each is normalized
// (max dim = 1, base at origin), so scale = real height; position places it
// beside / in front of / in the hand of the Fini. Hand-tuned for the look.
type GlbSpec = { url: string; scale: number; pos: [number, number, number]; rotY?: number; rotX?: number };
const GLB_PROPS: Partial<Record<FiniPropKind, GlbSpec>> = {
  tv:       { url: asset("/props/tv.glb"),       scale: 1.5, pos: [1.7, 0, -0.4], rotY: -0.5 },
  remote:   { url: asset("/props/remote.glb"),   scale: 0.4, pos: [0.55, 0.45, 0.45], rotY: 0.4 },
  phone:    { url: asset("/props/phone.glb"),    scale: 0.32, pos: [0.5, 0.55, 0.45], rotY: 0.3 },
  mushroom: { url: asset("/props/mushroom.glb"), scale: 0.55, pos: [0.9, 0, 0.25] },
  flower:   { url: asset("/props/flower.glb"),   scale: 0.45, pos: [0.85, 0, 0.35] },
  cushion:  { url: asset("/props/cushion.glb"),  scale: 0.85, pos: [0.7, 0, 0.45] },
};

function GlbProp({ spec }: { spec: GlbSpec }) {
  const { scene } = useGLTF(spec.url);
  const obj = useMemo(() => (scene.clone(true) as Object3D), [scene]);
  return (
    <primitive
      object={obj}
      scale={spec.scale}
      position={spec.pos}
      rotation={[spec.rotX ?? 0, spec.rotY ?? 0, 0]}
    />
  );
}

/** Render the named prop beside the Fini, or nothing. */
export function FiniProp({ kind }: { kind?: FiniPropKind | null }) {
  if (!kind) return null;
  const glb = GLB_PROPS[kind];
  // GLB props load async (useGLTF suspends) — needs its own Suspense boundary
  // since FiniProp is rendered outside the stage's main Suspense.
  if (glb) return <Suspense fallback={null}><GlbProp spec={glb} /></Suspense>;
  const C = PROPS[kind];
  return C ? <C /> : null;
}

/**
 * Pick a contextual prop from the Fini's live mood + the calendar. Seasonal
 * props win (a December Fini is festive regardless of mood); otherwise a strong
 * happy mood gets a celebratory balloon. `month` is 0-indexed (pass a real date
 * in; the engine avoids Date.now() so callers supply it).
 */
export function propForContext(mood: FiniLiveMood | undefined, month: number): FiniPropKind | null {
  if (month === 11) return "christmas_tree"; // December — festive season
  if (mood === "happy") return "balloon";    // strong upside → celebrate
  return null;
}

// ── Full clip SCENES: recreate a clip's original prop arrangement ────────────

/** Plays a props GLB scene (props + their baked animation) under one group.
 *  `tint` recolours meshes whose name matches (e.g. the grey sofa cushions) —
 *  materials are cloned first so other scenes sharing the GLB are untouched. */
function ScenePropsGlb({ url, tint, hide }: { url: string; tint?: { match: RegExp; color: string }; hide?: RegExp }) {
  const { scene, animations } = useGLTF(url);
  const ref = useRef<Group>(null);
  const cloned = useMemo(() => {
    const c = scene.clone(true) as Object3D;
    if (hide) c.traverse((o) => { if (hide.test(o.name)) o.visible = false; });
    if (tint) {
      const col = new Color(tint.color);
      c.traverse((o) => {
        const m = o as Mesh;
        if ((m as Mesh).isMesh && tint.match.test(m.name)) {
          const src = m.material as MeshStandardMaterial;
          const mat = src.clone();
          mat.color = col.clone();
          m.material = mat;
        }
      });
    }
    return c;
  }, [scene, tint, hide]);
  const { actions, names } = useAnimations(animations, ref);
  useEffect(() => {
    names.forEach((n) => actions[n]?.reset().play());
    return () => { names.forEach((n) => actions[n]?.stop()); };
  }, [actions, names]);
  return <group ref={ref}><primitive object={cloned} /></group>;
}

/** The "TV" in the original watching-tv scene was never geometry — the source
 *  FBX only carries a `PointHelper_TV` locator, and a SEMI-TRANSPARENT VIDEO was
 *  played floating in the air at that spot. This recreates exactly that: a video
 *  panel that hovers (gentle bob), unlit + transparent, auto-facing the Fini. */
function FloatingScreen({ src, position, width = 1.7, opacity = 0.82 }: { src: string; position: [number, number, number]; width?: number; opacity?: number }) {
  const tex = useVideoTexture(src, { muted: true, loop: true, start: true, crossOrigin: "anonymous" });
  const ref = useRef<Group>(null);
  const height = (width * 3) / 4; // 4:3 screen
  // Face the Fini at the origin (locator sits front-right of it).
  const rotationY = Math.atan2(-position[0], -position[2]);
  useFrame((s) => {
    if (ref.current) ref.current.position.y = position[1] + Math.sin(s.clock.elapsedTime * 1.1) * 0.05;
  });
  return (
    <group ref={ref} position={position} rotation={[0, rotationY, 0]}>
      {/* soft glow halo behind the panel */}
      <mesh position={[0, 0, -0.02]} scale={1.12}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={tex} transparent opacity={opacity * 0.4} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* the floating video itself */}
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Where the source `PointHelper_TV` empty sits, in app space (front-right of the
// reclining Fini, low, angled toward it). Extracted from the original FBX.
const TV_LOCATOR: [number, number, number] = [1.89, 0.7, 2.06];

type SceneProps = { rigRef?: MutableRefObject<Object3D | null> };

/** "Fini watches TV" — cushion nest (scenery, tinted) + the remote HELD in the
 *  left hand (PointHelper_remote → Fin_Bone_Hand_L in the source) + the floating
 *  video at the TV locator. */
function WatchTvScene({ rigRef }: SceneProps) {
  return (
    <>
      <ScenePropsGlb
        url={asset("/anim/fin_happy_watchingtv_cushions.props.glb")}
        tint={{ match: /Cushion/i, color: "#6f86b0" }}
      />
      <BoneAttached rigRef={rigRef} bone="Fin_Bone_Hand_L" url={asset("/props/remote.glb")} scale={0.3} offset={[0, 0.04, 0.04]} />
      <FloatingScreen src={asset("/anim/tv_screen_happy.mp4")} position={TV_LOCATOR} />
    </>
  );
}

/** "Fini in a forest" (butterfly clip) — soil patch + plants, flowers,
 *  mushrooms, grass in their original world layout. */
const FOREST_HIDE = /^(Plant|Plant001|Cellphone_LowPoly|Butterfly|Soil)$/;
function ForestScene(_props: SceneProps) {
  return (
    <>
      <ScenePropsGlb url={asset("/anim/fin_happy_butterfly.props.glb")} hide={FOREST_HIDE} />
      <PaintedFoliage />
      <PaintedButterfly />
    </>
  );
}

/** "Texting on a walk" — the cellphone is held two-handed while messaging, so
 *  sit it at the MIDPOINT between both hands (centred), tracking them. */
function WalkScene({ rigRef }: SceneProps) {
  return <BoneAttached rigRef={rigRef} bone="Fin_Bone_Hand_L" bone2="Fin_Bone_Hand_R" url={asset("/props/phone.glb")} scale={0.2} offset={[0, 0.04, 0.05]} />;
}

const CLIP_SCENE_COMPONENTS: Record<string, (props: SceneProps) => JSX.Element> = {
  fin_happy_watchingtv: WatchTvScene,
  fin_neutral_watchingtv: WatchTvScene,
  fin_happy_butterfly: ForestScene,
  fin_neutral_butterfly: ForestScene,
  fin_happy_walk: WalkScene,
  fin_neutral_walk: WalkScene,
};

/** Recreate a clip's full prop scene (scenery + bone-attached held items). */
export function FiniClipScene({ clip, rigRef }: { clip?: string | null; rigRef?: MutableRefObject<Object3D | null> }) {
  const Comp = clip ? CLIP_SCENE_COMPONENTS[clip] : undefined;
  if (!Comp) return null;
  return <Suspense fallback={null}><Comp rigRef={rigRef} /></Suspense>;
}

/** True if a clip has a recreate-able prop scene (for auto-attach UI). */
export function clipHasScene(clip?: string | null): boolean {
  return !!clip && clip in CLIP_SCENE_COMPONENTS;
}
