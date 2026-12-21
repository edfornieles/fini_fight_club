import { useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Vector3, Quaternion, type Group, type Object3D } from "three";

/**
 * Attaches a prop GLB to a rig BONE so it moves + rotates exactly with it — for
 * HELD items. In the source FBX a prop whose `PointHelper_*` is parented to a
 * bone (e.g. PointHelper_Cellphone → Fin_Bone_Hand_L) is held in the hand; the
 * faithful treatment is to follow that bone, NOT world-bake it (which makes it
 * float off the hand and collapses its near-zero rest scale).
 *
 * `offset` / `rotation` place the prop in the bone's local frame (the palm).
 * `rigRef` is the cloned character scene (threaded from FiniModel / LabModel);
 * we look the bone up by name once it's available.
 */
export function BoneAttached({ rigRef, bone, bone2, url, scale = 1, offset = [0, 0, 0], rotation = [0, 0, 0] }: {
  rigRef?: MutableRefObject<Object3D | null>;
  bone: string;
  /** Optional second bone — when set, the prop sits at the MIDPOINT of the two
   *  (e.g. between both hands for a two-handed phone grip). */
  bone2?: string;
  url: string;
  scale?: number;
  offset?: [number, number, number];
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(url);
  const cloned = useMemo(() => scene.clone(true) as Object3D, [scene]);
  const ref = useRef<Group>(null);
  const boneObj = useRef<Object3D | null>(null);
  const boneObj2 = useRef<Object3D | null>(null);
  const tmpP = useMemo(() => new Vector3(), []);
  const tmpQ = useMemo(() => new Quaternion(), []);
  const tmpP2 = useMemo(() => new Vector3(), []);
  const tmpQ2 = useMemo(() => new Quaternion(), []);

  useFrame(() => {
    if (!boneObj.current) boneObj.current = rigRef?.current?.getObjectByName(bone) ?? null;
    if (bone2 && !boneObj2.current) boneObj2.current = rigRef?.current?.getObjectByName(bone2) ?? null;
    const b = boneObj.current;
    const g = ref.current;
    if (b && g) {
      b.getWorldPosition(tmpP);
      b.getWorldQuaternion(tmpQ);
      const b2 = boneObj2.current;
      if (b2) {
        b2.getWorldPosition(tmpP2);
        tmpP.lerp(tmpP2, 0.5);   // centre between the two bones (both hands)
        b2.getWorldQuaternion(tmpQ2);
        tmpQ.slerp(tmpQ2, 0.5);  // blended orientation
      }
      g.position.copy(tmpP);
      g.quaternion.copy(tmpQ);
    }
  });

  return (
    <group ref={ref}>
      <group position={offset} rotation={rotation}>
        <primitive object={cloned} scale={scale} />
      </group>
    </group>
  );
}
