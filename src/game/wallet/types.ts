/** Details about one Fini, read from the public Fini details API. */

import type { FiniTraits } from "../types";

/** Resolved artwork + cosmetic info for a Fini (gateway URLs, not ar://). */
export type FiniArtwork = {
  /** Primary https gateway URL for the animated gif. */
  imageUrl: string;
  /** Ordered gateway candidates for the gif (failover). */
  imageUrls: string[];
  /** Primary https gateway URL for the mp4, if available. */
  animationUrl?: string;
  /** Ordered gateway candidates for the mp4 (failover). */
  animationUrls: string[];
  /** Hex background colour from metadata, e.g. "#fae3eb". */
  background?: string;
  /** Finiliar.com discover page. */
  externalUrl?: string;
};

/** One Fini: traits + artwork. */
export type OwnedFini = {
  tokenId: number;
  name: string;
  /** Feeds `traitsToStats()` in the attributes stream. */
  traits: FiniTraits;
  artwork: FiniArtwork;
};
