/** A 3D thing somebody made, standing next to a real Finiboo so you can see how big it is. */
import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, Group, LoadingManager, Mesh, Vector3, type Material, type Object3D } from "three";
import { GLTFLoader } from "three-stdlib";
import { ArenaErrorBoundary } from "./ArenaErrorBoundary";
import { FiniModel } from "./FiniModel";
import { FiniLighting } from "./FiniLighting";

/** Opens it without letting it fetch anything: a file from a stranger only gets what is inside it. */
export async function openThing(bytes: ArrayBuffer): Promise<Object3D> {
  const manager = new LoadingManager();
  manager.setURLModifier((url) => (url.startsWith("blob:") ? url : "data:,"));
  const { scene } = await new GLTFLoader(manager).parseAsync(bytes.slice(0), "");
  const box = new Box3().setFromObject(scene), size = box.getSize(new Vector3()), longest = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(longest) || longest <= 0) throw new Error("empty");
  const middle = box.getCenter(new Vector3()), root = new Group();
  scene.position.sub(new Vector3(middle.x, box.min.y, middle.z));
  root.add(scene);
  root.scale.setScalar(1 / longest);
  const holder = new Group();
  holder.add(root);
  return holder;
}
function letGo(o: Object3D) {
  o.traverse((m) => {
    if (!(m instanceof Mesh)) return;
    m.geometry.dispose();
    for (const mat of [m.material].flat() as Material[]) {
      Object.values(mat).forEach((t) => t?.isTexture && t.dispose());
      mat.dispose();
    }
  });
}

/** `size`: its longest side. The Finiboo is about 1.5. */
export default function ThingStage({ bytes, size, tokenId, onWrong }: { bytes: ArrayBuffer; size: number; tokenId: number; onWrong?: () => void }) {
  const [thing, setThing] = useState<Object3D | null>(null);
  useEffect(() => {
    let live = true, mine: Object3D | null = null;
    setThing(null);
    openThing(bytes).then((o) => { mine = o; if (live) setThing(o); else letGo(o); }, () => live && onWrong?.());
    return () => { live = false; if (mine) letGo(mine); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bytes]);
  const wide = useMemo(() => (thing ? new Box3().setFromObject(thing).getSize(new Vector3()) : new Vector3(1, 1, 1)), [thing]);
  const x = 0.6 + (Math.hypot(wide.x, wide.z) * size) / 2, across = 0.7 + x + (Math.hypot(wide.x, wide.z) * size) / 2, tall = Math.max(1.75, wide.y * size);
  return (
    <Canvas camera={{ fov: 34, position: [0, 1.4, 6] }} dpr={[1, 2]} style={{ width: "100%", height: "100%" }}>
      <Framing across={across} tall={tall} />
      <FiniLighting shadowScale={Math.max(5, across * 1.6)} />
      <group position={[0.7 - across / 2, 0, 0]}>
        {/* On a bad connection the thing stands alone, and what you have typed is still there. */}
        <ArenaErrorBoundary fallback={null} resetKey={tokenId}><Suspense fallback={null}><FiniModel tokenId={tokenId} clip="fin_happy_idle" /></Suspense></ArenaErrorBoundary>
        {thing && <group position={[x, 0, 0]} scale={size}><primitive object={thing} /></group>}
      </group>
      <OrbitControls makeDefault enablePan={false} enableZoom={false} target={[0, tall * 0.47, 0]} minPolarAngle={0.5} maxPolarAngle={Math.PI * 0.52} enableDamping />
    </Canvas>
  );
}

/** Steps back until both fit. */
function Framing({ across, tall }: { across: number; tall: number }) {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    const t = Math.tan((17 * Math.PI) / 180), far = Math.max((tall * 0.62) / t, (across * 0.56) / (t * (size.width / size.height))) + across * 0.2;
    camera.position.set(0, tall * 0.47 + far * 0.16, far);
    camera.lookAt(0, tall * 0.47, 0);
    invalidate();
  }, [across, tall, camera, size, invalidate]);
  return null;
}
