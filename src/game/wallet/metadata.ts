/**
 * Fetch + cache Finiliar metadata from the public, keyless metadata API.
 * Browser-safe. One small request per Fini.
 */

import type { OwnedFini } from "./types";
import { metadataToOwnedFini } from "./normalize";

const METADATA_BASE = "https://api-public.finiliar.com/metadata";

const cache = new Map<number, OwnedFini>();

export async function fetchOwnedFini(tokenId: number): Promise<OwnedFini> {
  const cached = cache.get(tokenId);
  if (cached) return cached;

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(`${METADATA_BASE}/${tokenId}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`metadata HTTP ${res.status} for #${tokenId}`);
    const meta = await res.json();
    const owned = metadataToOwnedFini(meta, tokenId);
    cache.set(tokenId, owned);
    return owned;
  } finally {
    clearTimeout(t);
  }
}
