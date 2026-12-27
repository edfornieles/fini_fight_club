import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { View, PerspectiveCamera, Sparkles } from "@react-three/drei";
import { CanvasTexture, SRGBColorSpace } from "three";
import type { RarityId } from "../../lib/packRarity";
import { FiniFighter } from "./FiniFighter";
import { ArenaErrorBoundary } from "./ArenaErrorBoundary";

// Cached procedural Gold Star–style cosmos foil backdrops (painted once, zero downloads).
const backdropCache = new Map<string, CanvasTexture>();

type ThemeKind =
  | "painter"
  | "bakery"
  | "citadel"
  | "wind"
  | "spiral"
  | "dragon_sky"
  | "cyber"
  | "forest"
  | "celestial"
  | "candy";

function themeForFini(clan?: string, family?: string): ThemeKind {
  const c = (clan ?? "").toLowerCase();
  if (/breezy/.test(c)) return "wind";
  if (/beat/.test(c)) return "spiral";
  if (/artist|splat/.test(c)) return "painter";
  if (/cook|feeder/.test(c)) return "bakery";
  if (/soldier|richie/.test(c)) return "citadel";
  if (/student/.test(c)) return "celestial";
  if (/dragon|flame|splash/.test(c)) return "dragon_sky";
  if (/sark|ginza|matri|crytelli/.test(c)) return "cyber";
  if (/leaf|reed|stick|coral/.test(c)) return "forest";
  if (/cloud|suntran|inner seer|tulip|pinken|twinkle/.test(c)) return "celestial";
  if (/sweet|candy|rainbow|funsie|choccie/.test(c)) return "candy";
  // Family fallback so every Rare+ Fini still feels unmistakably its own family
  switch (family) {
    case "BTC": return "citadel";
    case "ETH": return "cyber";
    case "SOL": return "cyber";
    case "DOGE": return "spiral";
    case "BNB": return "dragon_sky";
    case "UNI": return "candy";
    case "LINK": return "celestial";
    case "AVAX": return "candy";
    case "MATIC": return "forest";
    case "XTZ": return "forest";
    default: return "celestial";
  }
}

export function getCosmosBackdrop(rarity: RarityId, clan?: string, family?: string): CanvasTexture | null {
  if (rarity !== "rare" && rarity !== "ultra" && rarity !== "mythic") return null;
  const theme = themeForFini(clan, family);
  const key = `${rarity}:${theme}`;
  const cached = backdropCache.get(key);
  if (cached) return cached;

  const c = document.createElement("canvas");
  const W = (c.width = 512);
  const H = (c.height = 512);
  const g = c.getContext("2d")!;

  const themePalettes: Record<ThemeKind, { inner: string; mid: string; outer: string; dots: string[] }> = {
    painter: {
      inner: "#fff8eb",
      mid: "#f4d8ff",
      outer: "#312e59",
      dots: ["#ff6b9d", "#ffd166", "#4cc9f0", "#7ae582", "#c77dff", "#ffffff"],
    },
    bakery: {
      inner: "#fffbeb",
      mid: "#fbbf24",
      outer: "#78350f",
      dots: ["#ffffff", "#fde68a", "#fdba74", "#fef3c7"],
    },
    citadel: {
      inner: "#fef9c3",
      mid: "#d97706",
      outer: "#3b1d2a",
      dots: ["#fffbeb", "#fde047", "#fca5a5", "#ffffff"],
    },
    wind: {
      inner: "#e0f7ff",
      mid: "#7dd3fc",
      outer: "#1d4f7a",
      dots: ["#ffffff", "#bae6fd", "#e0f2fe", "#ccfbf1"],
    },
    spiral: {
      inner: "#fff8e7",
      mid: "#7c3aed",
      outer: "#1e1038",
      dots: ["#ff6b9d", "#ffd166", "#38bdf8", "#a78bfa", "#fff8e7"],
    },
    dragon_sky: {
      inner: "#fef3c7",
      mid: "#38bdf8",
      outer: "#172554",
      dots: ["#ffffff", "#fde047", "#7dd3fc", "#fb923c"],
    },
    cyber: {
      inner: "#e0f2fe",
      mid: "#0ea5e9",
      outer: "#0c1445",
      dots: ["#ffffff", "#67e8f9", "#a5f3fc", "#c084fc"],
    },
    forest: {
      inner: "#ecfccb",
      mid: "#34d399",
      outer: "#064e3b",
      dots: ["#fef08a", "#bbf7d0", "#ffffff", "#6ee7b7"],
    },
    celestial: {
      inner: "#fef9c3",
      mid: "#818cf8",
      outer: "#1e1b4b",
      dots: ["#ffffff", "#fde047", "#e0e7ff", "#f9a8d4"],
    },
    candy: {
      inner: "#fff1f2",
      mid: "#f472b6",
      outer: "#581c87",
      dots: ["#ffffff", "#fde68a", "#a5f3fc", "#fbcfe8"],
    },
  };
  const p = themePalettes[theme];

  const grad = g.createRadialGradient(W * 0.5, H * 0.46, 20, W * 0.5, H * 0.5, W * 0.64);
  grad.addColorStop(0, p.inner);
  grad.addColorStop(0.45, p.mid);
  grad.addColorStop(1, p.outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  let seed = (rarity === "mythic" ? 77 : rarity === "ultra" ? 42 : 19) + theme.length * 13;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (theme === "painter") {
    // Expressive gouache brush strokes & vivid paint splatters radiating behind Artists!
    for (let i = 0; i < 22; i++) {
      g.save();
      g.translate(rand() * W, rand() * H);
      g.rotate((rand() - 0.5) * Math.PI);
      g.globalAlpha = 0.35 + rand() * 0.42;
      g.fillStyle = p.dots[Math.floor(rand() * p.dots.length)];
      g.beginPath();
      g.ellipse(0, 0, 26 + rand() * 56, 8 + rand() * 14, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    for (let i = 0; i < 60; i++) {
      g.globalAlpha = 0.55 + rand() * 0.4;
      g.fillStyle = p.dots[Math.floor(rand() * p.dots.length)];
      g.beginPath();
      g.arc(rand() * W, rand() * H, 2 + rand() * 9, 0, Math.PI * 2);
      g.fill();
    }
  } else if (theme === "wind") {
    // Soft swirling sky wind ribbons & fluffy drifting clouds (Breezy Dragons)
    g.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const y = 78 + i * 74;
      g.strokeStyle = i % 2 === 0 ? "rgba(255,255,255,0.58)" : "rgba(204,251,241,0.48)";
      g.lineWidth = 6 + (i % 3) * 3;
      g.beginPath();
      g.moveTo(-20, y);
      g.bezierCurveTo(150, y - 34, 340, y + 34, 532, y - 16);
      g.stroke();
    }
    // Fluffy painted cloud puffs around the edges
    const clouds = [
      [96, 130, 56],
      [410, 118, 62],
      [84, 396, 68],
      [426, 384, 60],
      [256, 446, 54],
    ];
    for (const [cx, cy, r] of clouds) {
      g.fillStyle = "rgba(255,255,255,0.78)";
      g.beginPath();
      g.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
      g.arc(cx - r * 0.42, cy + 8, r * 0.4, 0, Math.PI * 2);
      g.arc(cx + r * 0.42, cy + 10, r * 0.38, 0, Math.PI * 2);
      g.fill();
    }
  } else if (theme === "spiral") {
    // Beatnik psychedelic spiral arms radiating behind Bongo!
    const arms = 6;
    g.save();
    g.translate(W * 0.5, H * 0.48);
    for (let a = 0; a < arms; a++) {
      g.save();
      g.rotate((a * Math.PI * 2) / arms);
      g.strokeStyle = p.dots[a % p.dots.length];
      g.globalAlpha = 0.58;
      g.lineWidth = 18;
      g.lineCap = "round";
      g.beginPath();
      for (let t = 0; t < 44; t++) {
        const ang = t * 0.14;
        const rad = t * 7.8;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        if (t === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      g.restore();
    }
    g.restore();
  } else if (theme === "candy") {
    // Peppermint pastel diagonal candy stripes + colorful sprinkles (Minty / Candy Kids!)
    g.save();
    g.translate(W * 0.5, H * 0.5);
    g.rotate(-Math.PI / 6);
    const stripeColors = ["#ff9ec7", "#fff0f6", "#a7f3d0", "#fffbeb", "#fde68a", "#fff0f6"];
    for (let i = -14; i <= 14; i++) {
      g.fillStyle = stripeColors[((i % stripeColors.length) + stripeColors.length) % stripeColors.length];
      g.globalAlpha = 0.68;
      g.fillRect(i * 34, -460, 34, 920);
    }
    g.restore();
    // Playful floating candy sprinkles & frosting dots
    const spr = ["#ec4899", "#10b981", "#f59e0b", "#60a5fa", "#a855f7", "#ffffff"];
    for (let i = 0; i < 64; i++) {
      g.save();
      g.translate(rand() * W, rand() * H);
      g.rotate(rand() * Math.PI);
      g.globalAlpha = 0.78;
      g.fillStyle = spr[Math.floor(rand() * spr.length)];
      g.beginPath();
      g.roundRect(-8, -3, 16, 6, 3);
      g.fill();
      g.restore();
    }
  } else if (theme === "cyber") {
    // Clean radiant prism grid behind Sarks / Ginza / Matri / Crytelli
    g.strokeStyle = "rgba(165, 243, 252, 0.24)";
    g.lineWidth = 2;
    for (let i = 0; i <= 512; i += 48) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, H);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(W, i);
      g.stroke();
    }
    for (let i = 0; i < 65; i++) {
      g.globalAlpha = 0.32 + rand() * 0.58;
      g.fillStyle = p.dots[Math.floor(rand() * p.dots.length)];
      g.beginPath();
      g.arc(rand() * W, rand() * H, 2 + rand() * 11, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    // Subtle radial starburst streaks (Gold Star card energy behind the character)
    g.save();
    g.translate(W * 0.5, H * 0.48);
    for (let i = 0; i < 16; i++) {
      g.rotate((Math.PI * 2) / 16);
      const sg = g.createLinearGradient(0, 0, 0, -280);
      sg.addColorStop(0, "rgba(255,255,255,0.22)");
      sg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = sg;
      g.beginPath();
      g.moveTo(-8, 0);
      g.lineTo(0, -280);
      g.lineTo(8, 0);
      g.closePath();
      g.fill();
    }
    g.restore();

    // Cosmos bokeh foil dots
    for (let i = 0; i < 85; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const r = 3 + rand() * 14;
      g.globalAlpha = 0.25 + rand() * 0.6;
      g.fillStyle = p.dots[Math.floor(rand() * p.dots.length)];
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalAlpha = 1;

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  backdropCache.set(key, tex);
  return tex;
}

// Share one context for the entire shop, including the opponent preview.
export function PortraitCanvas() {
  return (
    <div className="portrait-layer">
      <ArenaErrorBoundary>
        <Canvas dpr={[1, 1.5]} gl={{ alpha: true, antialias: true }}>
          <View.Port />
        </Canvas>
      </ArenaErrorBoundary>
    </div>
  );
}

export function Portrait({
  f,
  dance = false,
  rarity,
}: {
  f: { tokenId: number; clan?: string; family?: string };
  dance?: boolean;
  rarity?: RarityId;
}) {
  const isRare = rarity === "rare";
  const isUltra = rarity === "ultra";
  const isMythic = rarity === "mythic";
  const theme = themeForFini(f.clan, f.family);
  const backdrop = useMemo(
    () => (rarity ? getCosmosBackdrop(rarity, f.clan, f.family) : null),
    [rarity, f.clan, f.family],
  );
  const rimColor =
    theme === "painter" && (isRare || isUltra || isMythic)
      ? "#f9a8d4"
      : isMythic
        ? "#fde047"
        : isUltra
          ? "#67e8f9"
          : isRare
            ? "#bae6fd"
            : "#fff5c3";
  const rimIntensity = isMythic ? 4.4 : isUltra ? 4.0 : isRare ? 3.1 : 2.0;

  return (
    <View className="portrait">
      <PerspectiveCamera makeDefault fov={35} position={[0, 1.02, 4.1]} />
      <hemisphereLight args={["#fffafa", "#e3eada", isUltra || isMythic ? 1.55 : 1.7]} />
      <directionalLight position={[3, 6, 5]} intensity={2.35} />
      <directionalLight position={[-3.2, 2.8, -3.5]} color={rimColor} intensity={rimIntensity} />
      {(isUltra || isMythic) && (
        <directionalLight position={[3.2, 1.2, -3.2]} color={isMythic ? "#f59e0b" : "#f0abfc"} intensity={2.4} />
      )}

      {/* Gold Star cosmos holo backdrop BEHIND the 3D Fini */}
      {backdrop && (
        <mesh position={[0, 0.95, -1.6]}>
          <planeGeometry args={[5.2, 5.2]} />
          <meshBasicMaterial map={backdrop} toneMapped={false} />
        </mesh>
      )}

      {/* Real 3D bokeh sparkles drifting behind the character (never over their face) */}
      {(isRare || isUltra || isMythic) && (
        <Sparkles
          position={[0, 1.0, -0.75]}
          scale={[3.2, 3.0, 0.5]}
          count={isMythic ? 28 : isUltra ? 24 : 14}
          size={isMythic ? 5.2 : isUltra ? 4.8 : 3.6}
          speed={0.35}
          opacity={0.9}
          color={isMythic ? "#fde047" : isUltra ? "#a5f3fc" : "#e0f2fe"}
        />
      )}

      <ArenaErrorBoundary resetKey={f.tokenId}>
        <Suspense fallback={null}>
          <FiniFighter
            tokenId={f.tokenId}
            rotation={[0, 0.24, 0]}
            scale={1.24}
            fit
            clip={dance ? "fin_dance" : undefined}
          />
        </Suspense>
      </ArenaErrorBoundary>
    </View>
  );
}
