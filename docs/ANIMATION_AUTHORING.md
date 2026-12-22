# Fini Animation Authoring Guide (For Agents & Artists)

Every Fini shares **one canonical 42-node glTF 2.0 skeleton** (`public/anim/fin_neutral_idle.glb`). You can author genuine, expressive, looping or one-shot `.glb` animations **with zero Blender required** using the pipeline in `tools/fini-anim/`.

## Quick Start

```bash
# 1. Compile a recipe into a spec-compliant GLB matching all 42 bones
node tools/fini-anim/build-glb.mjs tools/fini-anim/recipes/fin_dojo_bow.mjs

# 2. Run the strict automated quality gate
node tools/fini-anim/validate.mjs public/anim/fin_dojo_bow.glb --loop
```

## The 42-Node Rig Summary
- **Root:** `CHAR` → `Fin_Root` (Z-up to Y-up rotation `[-0.707, 0, 0, 0.707]`)
- **Core:** `Fin_Bone_Pelvis` (`t=[0, 0, 0.224]`) → `Fin_Bone_Spine001` → `Fin_Bone_Spine002` → `Fin_Bone_Neck` → `Fin_Bone_Head`
- **Belly (squash & stretch!):** `Fin_Bone_Belly_001` → `Fin_Bone_Belly_002`
- **Arms:** `Fin_Bone_Shoulder_{L,R}` → `Fin_Bone_UpperArm_{L,R}` → `Fin_Bone_ForeArm_{L,R}` → `Fin_Bone_Hand_{L,R}`
- **Legs:** `Fin_Bone_Pelvic_{L,R}` → `Fin_Bone_Thigh_{L,R}` → `Fin_Bone_Leg_{L,R}` → `Fin_Bone_Ankle_{L,R}` → `Fin_Bone_Foot_{L,R}`
- **Face Rig (`Face_Board`):** `EyeL_Ctrl`, `EyeR_Ctrl`, `EyeBrow_L_Ctrl`, `EyeBrow_R_Ctrl`, `Mouth_Ctrl`, `Sweat_L_Ctrl`, `Sweat_R_Ctrl`

## Quality Bar (Disney 12 Principles for Cute Plush Finis)
1. **Anticipation before action:** Lead big bows, jumps, or tosses with a 0.2–0.4s small opposite coil.
2. **Overlapping follow-through:** Offset `Spine002` and `Head` 0.08–0.15s behind `Spine001` so motion feels soft and alive, never robotic.
3. **Belly squash-and-stretch:** Use gentle `0.94–1.08` scale pulses on `Fin_Bone_Belly_001` for plush Jellycat weight.
4. **Quaternion continuity:** Always author through `build-glb.mjs` — it enforces shortest-arc hemisphere continuity so Three.js never spins bones 360°.
5. **Exact loop closure:** Set `loop: true` on idle/breathing/walk clips and always pass `--loop` to `validate.mjs`.
6. **Zero teleport pops:** Keep per-frame rotation deltas under ~42° (the validator warns on snaps).

## Adding a Finished Clip to the App
1. Export to `public/anim/<clip_name>.glb`.
2. Verify with `node tools/fini-anim/validate.mjs public/anim/<clip_name>.glb --loop`.
3. Register the clip URL in `src/lib/finiAssets.ts` so `FiniModel` preloads and plays it seamlessly on any token ID.
4. Visually inspect it in `/anim-lab` or `/fini/:tokenId` with a browser capture before deploying.
