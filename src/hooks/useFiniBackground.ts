import { useEffect, useState } from "react";
import { finiCharacterInfoUrl, type FiniCharacterInfo } from "../lib/finiAssets";

/**
 * The background colour baked into each Fini's metadata
 * (characters_info/<id>.json → `background`, a hex string). Fetched once per
 * token and cached, so loading a Fini can tint its stage to its own colour.
 */
const cache = new Map<string, string | null>();

export function useFiniBackground(tokenId: string | number | null | undefined): string | null {
  const key = tokenId == null ? null : String(tokenId);
  const [bg, setBg] = useState<string | null>(key && cache.has(key) ? cache.get(key)! : null);

  useEffect(() => {
    if (!key) { setBg(null); return; }
    if (cache.has(key)) { setBg(cache.get(key)!); return; }
    let alive = true;
    fetch(finiCharacterInfoUrl(key))
      .then((r) => (r.ok ? (r.json() as Promise<FiniCharacterInfo>) : null))
      .then((info) => {
        const c = info?.background ?? null;
        cache.set(key, c);
        if (alive) setBg(c);
      })
      .catch(() => { if (alive) setBg(null); });
    return () => { alive = false; };
  }, [key]);

  return bg;
}

/**
 * Classify a background colour (or any hex) as "light" or "dark" by perceived
 * brightness, so VFX/UI can pick a contrasting variant. Unknown → "dark"
 * (matches the default dark stage). Threshold 0.55 keeps mid-greys on the
 * light side (where pale VFX still need the dark, high-contrast variant).
 */
export function surfaceTone(hex: string | null | undefined): "light" | "dark" {
  if (!hex) return "dark";
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "dark";
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const brightness = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return brightness > 0.55 ? "light" : "dark";
}
