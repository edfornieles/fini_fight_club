import { Suspense, useEffect, useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Group, type Object3D } from "three";
import { SkeletonUtils } from "three-stdlib";
import { useGLTF, useAnimations } from "@react-three/drei";
import { finiModelUrl } from "../../lib/finiAssets";
import { applyMoodFace, applyExpression, readExpression } from "../../lib/finiFaceMood";
import type { FiniLiveMood } from "../../lib/finiMood";
import { FiniProp, FiniClipScene, type FiniPropKind } from "./FiniProps";
import { FiniRain } from "./FiniRain";
import { FiniFireworks } from "./FiniFireworks";
import { FiniSunbeams } from "./FiniSunbeams";
import { FiniCold } from "./FiniCold";
import { FiniStorm } from "./FiniStorm";
import { FiniMoneyRain } from "./FiniMoneyRain";
import { FiniVomit } from "./FiniVomit";
import { surfaceTone } from "../../hooks/useFiniBackground";

const LOOK_AT: [number, number, number] = [0, 0.85, 0];

/**
 * Deliberately standalone — does NOT import FiniModel/FiniStage. Loads exactly
 * one character + one experimental clip GLB and plays it. The whole point is
 * that a broken clip is contained here.
 */
function LabModel({ tokenId, clipUrl, clipName, mood, rigRef }: { tokenId: string; clipUrl: string; clipName: string; mood: FiniLiveMood; rigRef?: MutableRefObject<Object3D | null> }) {
  const groupRef = useRef<Group>(null);
  const char = useGLTF(finiModelUrl(tokenId), true);
  const extra = useGLTF(clipUrl);

  const sceneClone = useMemo(() => SkeletonUtils.clone(char.scene), [char.scene]);

  // Coordinate the face with the body: a moping Fini gets a sad mouth, etc.
  useEffect(() => { applyMoodFace(sceneClone, mood); }, [sceneClone, mood]);

  // Rig-made clips carry facial expressions in the face control bones.
  const shownExpr = useRef("0.0.0");
  useFrame(() => {
    const ex = readExpression(sceneClone);
    const key = `${ex.eyes}.${ex.mouth}.${ex.brows}`;
    if (key === shownExpr.current) return;
    if (key === "0.0.0") { applyMoodFace(sceneClone, mood); shownExpr.current = key; }
    else if (applyExpression(sceneClone, ex)) shownExpr.current = key;
  });

  // Expose the cloned rig root so bone-attached props / VFX can follow any bone.
  useEffect(() => {
    if (rigRef) rigRef.current = sceneClone;
  }, [sceneClone, rigRef]);

  const clips = useMemo(
    () => [...char.animations, ...extra.animations],
    [char.animations, extra.animations],
  );
  const { actions, names } = useAnimations(clips, groupRef);

  useEffect(() => {
    if (!actions || names.length === 0) return;
    const target = actions[clipName] ? clipName : names[0];
    const action = actions[target];
    if (!action) return;
    action.reset().fadeIn(0.2).play();
    return () => { action.fadeOut(0.2); };
  }, [actions, names, clipName]);

  return (
    <group ref={groupRef}>
      <primitive object={sceneClone} />
    </group>
  );
}

export default function AnimLabStage({ tokenId, clipUrl, clipName, mood, prop, rain, background, fireworks, sunny, cold, storm, money, vomit }: { tokenId: string; clipUrl: string; clipName: string; mood: FiniLiveMood; prop?: FiniPropKind | null; rain?: boolean; background?: string | null; fireworks?: boolean; sunny?: boolean; cold?: boolean; storm?: boolean; money?: boolean; vomit?: boolean }) {
  const rigRef = useRef<Object3D | null>(null);
  return (
    <Canvas camera={{ fov: 40, position: [0, 1.0, 4.2] }} dpr={[1, 1.5]} style={{ width: "100%", height: "100%" }}
      onCreated={({ camera }) => camera.lookAt(...LOOK_AT)}>
      {background && <color attach="background" args={[background]} />}
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 5, 4]} intensity={1.1} />
      <directionalLight position={[-4, 2, -3]} intensity={0.6} />
      <Suspense fallback={null}>
        {/* key remounts the whole rig when token or clip changes, so no stale
            mixer state leaks between experiments. */}
        <LabModel key={`${tokenId}:${clipName}`} tokenId={tokenId} clipUrl={clipUrl} clipName={clipName} mood={mood} rigRef={rigRef} />
      </Suspense>
      <FiniProp kind={prop} />
      <FiniClipScene clip={clipName} rigRef={rigRef} />
      {rain && <FiniRain surface={surfaceTone(background)} />}
      {fireworks && <FiniFireworks />}
      {sunny && <FiniSunbeams />}
      {cold && <FiniCold />}
      {storm && <FiniStorm />}
      {money && <FiniMoneyRain />}
      {vomit && <FiniVomit rigRef={rigRef} />}
      <OrbitControls makeDefault enablePan={false} enableZoom target={LOOK_AT} />
    </Canvas>
  );
}
