# Fini rig (Blender) — body + face

Open `blender/fini_rig.blend` in Blender 4.4+ (built and tested with 5.2).
When Blender asks, choose **Allow Execution**: that runs the small script that
adds the **Fini** tab to the 3D view sidebar (press `N`).

## What's in it

- **Body**: the shared Fini skeleton (`Fin_Bone_*`). Every Fini has the same
  bones, so a clip made here plays on every Fini.
- **IK handles** (`IK_Hand_*`, `IK_Foot_*`, elbow and knee poles), switched with
  the *Arms IK* and *Legs IK* sliders (0 = FK, 1 = IK). They start in FK.
  The Fini's limb bones aren't joined end to end, so switching IK on at rest
  moves a hand or foot by 2–7 cm. Pose from there, or stay in FK for exact
  poses. (Arms are short stubs, so FK is usually easiest.)
- **Face panel**: *Eyes*, *Mouth* and *Brows* buttons. Click one to set it **and**
  add a keyframe on the current frame. Keys hold until the next one (no fading
  between faces). The face texture shows the choice live in the viewport.
  `own` / `none` keep the Fini's own eyes and mouth.
- **Export clip for site**: saves the current action as a `.glb`, named
  after the action. Put it in `public/anim/`, add it to
  `ALL_MOOD_CLIP_URLS` in `src/lib/finiAssets.ts`, and it shows up in
  `/anim-lab` with its faces.

## How faces reach the site

The expression index is baked into the **scale X** of the face control bones
(`EyeL_Ctrl` = eyes, `Mouth_Ctrl` = mouth, `EyeBrow_L_Ctrl` = brows, scale =
1 + index/10). Official Finiliar clips leave those at 1, so they're
unaffected. `FiniModel` and the Anim Lab read the bones every frame and paint
the matching rows of `public/face/{eyes,mouth,brows}.png` over the Fini's
own face texture.

## Changing or adding expressions

Edit the ASCII pixel art in `scripts/anim/face_atlas.py` (one character = one
9 px face pixel), then run:

```bash
python3 scripts/anim/face_atlas.py
Blender -b --python scripts/anim/build_rig.py -- <any-fini.glb> blender/fini_rig.blend
```

This rewrites the sheets, `src/lib/faceExpressions.ts`, and the rig.
Add new expressions at the **end** of a list so existing clips keep their meaning.
