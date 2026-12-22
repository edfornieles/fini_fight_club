/**
 * Mood faces via face-texture mouth swap.
 *
 * Every Fini GLB has a dedicated "faceMesh" material whose 512×512 texture is
 * the canonical happy face (pixel eyes + smile + blush). The original 2D
 * renders express mood by changing the face — neutral = flat mouth, sad =
 * frown (x_base_anims reference on the Finiliar Storage drive). We redraw ONLY
 * the mouth region on a canvas copy of each Fini's own texture, so per-token
 * eyes, cheeks and palette are preserved.
 */
import { CanvasTexture, type Material, Mesh, MeshStandardMaterial, type Object3D } from "three";
import type { FiniLiveMood } from "./finiMood";
import { FACE_EXPRESSIONS } from "./faceExpressions";

// Mouth zone in the shared 512×512 face UV layout (clear of eyes and cheeks).
const MOUTH = { x: 178, y: 232, w: 156, h: 92 };

/** Temporary mouth shapes for actions (eating). */
export type FaceShape = FiniLiveMood | "open" | "munch";

function drawMouth(ctx: CanvasRenderingContext2D, mood: FaceShape) {
  if (mood === "open") {
    // Wide "aah" — dark mouth with a little pink tongue.
    ctx.fillStyle = "#2a1016";
    ctx.beginPath();
    ctx.ellipse(256, 276, 36, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff7d9c";
    ctx.beginPath();
    ctx.ellipse(256, 292, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.strokeStyle = "#161616";
  ctx.lineWidth = 17;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (mood === "neutral") {
    ctx.moveTo(214, 272);
    ctx.lineTo(298, 272);
  } else if (mood === "sad") {
    // Frown — corners low, middle high (∩), per the x_base_sad reference.
    ctx.moveTo(208, 292);
    ctx.quadraticCurveTo(256, 246, 304, 292);
  } else if (mood === "angry") {
    // Hard downturned scowl — corners pulled down sharply (∨ flipped), tense.
    ctx.moveTo(206, 258);
    ctx.lineTo(256, 286);
    ctx.lineTo(306, 258);
  } else if (mood === "munch") {
    // Chewing — a bumpy closed "w" mouth.
    ctx.moveTo(210, 268);
    ctx.quadraticCurveTo(233, 290, 256, 270);
    ctx.quadraticCurveTo(279, 290, 302, 268);
  } else if (mood === "sick") {
    // Queasy squiggle.
    ctx.moveTo(204, 278);
    ctx.lineTo(230, 262);
    ctx.lineTo(256, 282);
    ctx.lineTo(282, 262);
    ctx.lineTo(308, 278);
  }
  ctx.stroke();
}

// One redrawn texture per (source texture, mood) — shared across mounts.
const texCache = new Map<string, CanvasTexture>();

type FaceMesh = Mesh & { __origFaceMat?: Material | Material[] };

/**
 * Apply (or revert, for "happy") the mood face on a cloned Fini scene.
 * Clones the faceMesh material before touching it so the GLTF cache that
 * other canvases share is never mutated.
 */
export function applyMoodFace(root: Object3D, mood: FaceShape) {
  root.traverse(o => {
    const mesh = o as FaceMesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m, mi) => {
      const mat = m as MeshStandardMaterial;
      if (mat?.name !== "faceMesh") return;

      if (mood === "happy") {
        // The original texture IS the happy face — restore if we swapped.
        if (mesh.__origFaceMat) {
          mesh.material = mesh.__origFaceMat;
          delete mesh.__origFaceMat;
        }
        return;
      }
      const srcMap = (mesh.__origFaceMat
        ? ((Array.isArray(mesh.__origFaceMat) ? mesh.__origFaceMat[mi] : mesh.__origFaceMat) as MeshStandardMaterial).map
        : mat.map);
      const img = srcMap?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
      if (!srcMap || !img?.width) return;

      const key = `${srcMap.uuid}:${mood}`;
      let tex = texCache.get(key);
      if (!tex) {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        ctx.save();
        ctx.scale(canvas.width / 512, canvas.height / 512);
        ctx.clearRect(MOUTH.x, MOUTH.y, MOUTH.w, MOUTH.h);
        drawMouth(ctx, mood);
        ctx.restore();
        tex = new CanvasTexture(canvas);
        tex.flipY = srcMap.flipY;
        tex.colorSpace = srcMap.colorSpace;
        texCache.set(key, tex);
      }
      mesh.__origFaceMat ??= mesh.material;
      const swapped = mat.clone();
      swapped.map = tex;
      if (Array.isArray(mesh.material)) {
        const arr = [...mesh.material];
        arr[mi] = swapped;
        mesh.material = arr;
      } else {
        mesh.material = swapped;
      }
    });
  });
}

/**
 * Show an action face (eating) on a Fini, or pass null to return to its mood face.
 * FiniModel stores the current mood on the root so we know what to restore.
 */
export function setActionFace(root: Object3D, shape: "open" | "munch" | null) {
  applyMoodFace(root, shape ?? ((root.userData.finiMood as FiniLiveMood | undefined) ?? "happy"));
}

// ---- Rig expressions (Blender face panel) --------------------------------
// The rig bakes the chosen expression into the control bones' scale X
// (1 + index/10): EyeL_Ctrl = eyes, Mouth_Ctrl = mouth, EyeBrow_L_Ctrl = brows.
// Sheets come from scripts/anim/face_atlas.py (public/face/*.png).

export type FaceExpression = { eyes: number; mouth: number; brows: number };
type Part = keyof FaceExpression;
const PARTS: Part[] = ["eyes", "mouth", "brows"];
const CTRL: Record<Part, string> = { eyes: "EyeL_Ctrl", mouth: "Mouth_Ctrl", brows: "EyeBrow_L_Ctrl" };

const sheets: Partial<Record<Part, HTMLImageElement>> = {};
function sheet(part: Part): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  let im = sheets[part];
  if (!im) {
    im = new Image();
    im.src = `${import.meta.env.BASE_URL}face/${part}.png`;
    sheets[part] = im;
  }
  return im.complete && im.naturalWidth ? im : null;
}
// Start loading early so the first expression has its sheet ready.
PARTS.forEach((p) => sheet(p));

/** Reads the expression a rig-made clip is showing (all 0 = none). */
export function readExpression(root: Object3D): FaceExpression {
  const out = { eyes: 0, mouth: 0, brows: 0 };
  for (const p of PARTS) {
    const b = root.getObjectByName(CTRL[p]);
    if (b) out[p] = Math.max(0, Math.round((b.scale.x - 1) * 10));
  }
  return out;
}

const exprCache = new Map<string, CanvasTexture>();
/** Paint an expression over the Fini's own face (index 0 keeps its own part). */
export function applyExpression(root: Object3D, ex: FaceExpression): boolean {
  let ok = true;
  root.traverse((o) => {
    const mesh = o as FaceMesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m, mi) => {
      const mat = m as MeshStandardMaterial;
      if (mat?.name !== "faceMesh") return;
      const orig = (mesh.__origFaceMat
        ? ((Array.isArray(mesh.__origFaceMat) ? mesh.__origFaceMat[mi] : mesh.__origFaceMat) as MeshStandardMaterial)
        : mat).map;
      const img = orig?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
      if (!orig || !img?.width) return;
      const key = `${orig.uuid}:x${ex.eyes}.${ex.mouth}.${ex.brows}`;
      let tex = exprCache.get(key);
      if (!tex) {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        ctx.save();
        ctx.scale(canvas.width / 512, canvas.height / 512);
        ctx.imageSmoothingEnabled = false;
        for (const p of PARTS) {
          const idx = ex[p];
          if (!idx) continue;
          const sh = sheet(p);
          if (!sh) { ok = false; continue; }
          const [x, y, w, h] = FACE_EXPRESSIONS.bands[p];
          ctx.clearRect(x, y, w, h);
          ctx.drawImage(sh, 0, idx * h, w, h, x, y, w, h);
        }
        ctx.restore();
        if (!ok) return; // sheet still loading — try again next frame
        tex = new CanvasTexture(canvas);
        tex.flipY = orig.flipY;
        tex.colorSpace = orig.colorSpace;
        exprCache.set(key, tex);
      }
      mesh.__origFaceMat ??= mesh.material;
      const swapped = mat.clone();
      swapped.map = tex;
      if (Array.isArray(mesh.material)) {
        const arr = [...mesh.material];
        arr[mi] = swapped;
        mesh.material = arr;
      } else mesh.material = swapped;
    });
  });
  return ok;
}
