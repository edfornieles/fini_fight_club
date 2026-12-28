/**
 * Painterly Ni no Kuni / Studio Ghibli material treatment for cloned Fini rigs.
 *
 * Runs on SkeletonUtils-cloned scenes inside FiniModel so the shared GLTF cache
 * is never mutated and zero .glb files need re-exporting.
 *
 * - Leaves `faceMesh` completely untouched so `applyMoodFace` keeps working.
 * - Converts non-metallic plush/cloth meshes to soft-stepped MeshToonMaterial
 *   using a gentle 3-band gouache ramp (warm luminous shadows, never black).
 * - Preserves metallic accessories (crowns, coins, weapons) as soft-satin PBR
 *   so procedural `<Lightformer>` panels still glint off them.
 * - Adds a subtle view-angle Fresnel rim glow to separate silhouettes from
 *   pastel skies.
 */
import {
  CanvasTexture,
  Color,
  LinearFilter,
  type Material,
  type Mesh,
  MeshStandardMaterial,
  MeshToonMaterial,
  NoColorSpace,
  type Object3D,
  ShaderChunk,
} from "three";
import { currentPhase, PHASE_LIGHT } from "./daylight";

let cachedRamp: CanvasTexture | null = null;

/**
 * Shared 1D painterly lighting ramp (soft 3-band Ghibli wrap).
 * Higher shadow floor prevents muddy black faces/limbs against bright skies.
 */
function getGhibliRamp(): CanvasTexture {
  if (cachedRamp) return cachedRamp;
  const w = 64;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Soft feathered 3-band gouache ramp so rounded faces wrap silky smooth.
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0.0, "#b6b3cf"); // warm soft lavender shadow floor
    grad.addColorStop(0.22, "#bfb9d4");
    grad.addColorStop(0.56, "#e8e2ee"); // wide feathered midtone wrap
    grad.addColorStop(0.84, "#fff8f0"); // creamy sunlit highlight
    grad.addColorStop(1.0, "#ffffff");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, 1);
  }
  const tex = new CanvasTexture(canvas);
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.colorSpace = NoColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedRamp = tex;
  return tex;
}

/** Warm cream by day, lilac at dusk, moon-blue at night. */
const RIM_COLOR = new Color(PHASE_LIGHT[currentPhase()].glow);

/** A low sun behind its left shoulder, and light coming back up off the grass. The app turns these up; at 0 nothing changes. */
export const sunlit = { sun: { value: 0 }, sunColour: { value: new Color("#ffe2a0") }, grass: { value: 0 }, grassColour: { value: new Color("#b9e07a") } };

function addSoftRim(mat: MeshToonMaterial, strength = 0.24) {
  mat.customProgramCacheKey = () => `fini-ghibli-rim-${strength.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: RIM_COLOR };
    shader.uniforms.uRimStrength = { value: strength };
    Object.assign(shader.uniforms, { uSun: sunlit.sun, uSunColour: sunlit.sunColour, uGrass: sunlit.grass, uGrassColour: sunlit.grassColour });
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength, uSun, uGrass;\nuniform vec3 uSunColour, uGrassColour;\n` + shader.fragmentShader;
    // three's toon chunk reads only the ramp's red channel, which turns the
    // lavender shadow grey. Read all three.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <gradientmap_pars_fragment>",
      ShaderChunk.gradientmap_pars_fragment.replace(
        "vec3( texture2D( gradientMap, coord ).r )",
        "texture2D( gradientMap, coord ).rgb",
      ),
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      `
      float finiNdotV = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
      float finiRim = pow(1.0 - finiNdotV, 2.7) * uRimStrength;
      gl_FragColor.rgb += uRimColor * finiRim;
      vec3 finiN = normalize(vNormal);
      float finiSun = smoothstep(.1, .8, dot(finiN, normalize(vec3(-.72, .68, -.12)))) * smoothstep(.3, .72, 1. - finiNdotV) * uSun;
      gl_FragColor.rgb = 1. - (1. - clamp(gl_FragColor.rgb, 0., 1.)) * (1. - uSunColour * finiSun);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * uGrassColour * 1.12, smoothstep(.1, 1., -finiN.y) * uGrass);
      #include <dithering_fragment>
      `,
    );
  };
}

type StyledMat = Material & { __finiGhibli?: boolean };

function stylizeMaterial(m: Material, ramp: CanvasTexture): Material {
  const mat = m as MeshStandardMaterial & StyledMat;
  if (mat.__finiGhibli) return mat;
  // Never touch the face — applyMoodFace clones & redraws its mouth canvas.
  if (mat.name === "faceMesh") return mat;

  // Keep strongly metallic trinkets (crowns, gold rings, blades) as soft satin PBR.
  if (mat.isMeshStandardMaterial && mat.metalness > 0.45) {
    const satin = mat.clone() as MeshStandardMaterial & StyledMat;
    satin.roughness = Math.max(0.28, Math.min(0.62, satin.roughness));
    satin.envMapIntensity = 1.05;
    satin.__finiGhibli = true;
    return satin;
  }

  // Convert matte/plush materials to soft-stepped Ghibli toon + gentle rim light.
  if (mat.isMeshStandardMaterial) {
    const toon = new MeshToonMaterial({
      name: mat.name,
      color: mat.color.clone(),
      map: mat.map ?? null,
      emissive: mat.emissive ? mat.emissive.clone() : new Color(0x000000),
      emissiveMap: mat.emissiveMap ?? null,
      emissiveIntensity: mat.emissiveIntensity ?? 1,
      normalMap: mat.normalMap ?? null,
      normalScale: mat.normalScale ? mat.normalScale.clone() : undefined,
      alphaMap: mat.alphaMap ?? null,
      transparent: mat.transparent,
      opacity: mat.opacity,
      alphaTest: mat.alphaTest,
      side: mat.side,
      depthWrite: mat.depthWrite,
      vertexColors: mat.vertexColors,
      gradientMap: ramp,
    }) as MeshToonMaterial & StyledMat;
    addSoftRim(toon, 0.22);
    toon.__finiGhibli = true;
    return toon;
  }

  return mat;
}

/** Apply the painterly Ni no Kuni / Ghibli material pass to a cloned Fini root. */
export function applyGhibliToon(root: Object3D): void {
  const ramp = getGhibliRamp();
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => stylizeMaterial(m, ramp));
    } else {
      mesh.material = stylizeMaterial(mesh.material, ramp);
    }
  });
}

/** Some Finis (Cocoa, Floss…) are partly or wholly made of a see-through candy material
 *  ("transparent_flat"). Drawn see-through it sorts badly against itself and looks like shattered
 *  glass, and hiding it can make the whole Fini vanish, so draw it solid instead. */
export function hideGlazeShell(root: Object3D): void {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (m.name !== "transparent_flat") continue;
      m.transparent = false;
      m.opacity = 1;
      m.depthWrite = true;
      m.needsUpdate = true;
    }
  });
}
