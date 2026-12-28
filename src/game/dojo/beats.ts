/**
 * How a resolved battle is played back. The engine trades blows at the same
 * moment; on screen the shots go one at a time so each one can be read.
 */
import { SNACKS } from "./items";
import type { DojoFrame, DojoHit, DojoUnit, ItemUse } from "./types";

export type AttackKind =
  "shield" | "zap" | "ring" | "ball" | "breath" | "star" | "spore" | "heart" | "bubble" | "leaf";
/** Two-handed push, a one-armed throw, or from the head (dragon breath, unicorn horn). */
export type Gesture = "push" | "sweep" | "head";
export type Attack = { name: string; icon: string; kind: AttackKind; gesture: Gesture };

/** Every family has its own attack. Looks only: see matchups.ts for who beats who. */
export const ATTACKS: Record<DojoUnit["family"], Attack> = {
  BTC: { name: "Shield Spin", icon: "🛡️", kind: "shield", gesture: "sweep" },
  ETH: { name: "Space Zap", icon: "⚡", kind: "zap", gesture: "push" },
  SOL: { name: "Bleep Wave", icon: "📡", kind: "ring", gesture: "push" },
  DOGE: { name: "Fetch!", icon: "🎾", kind: "ball", gesture: "sweep" },
  BNB: { name: "Rainbow Breath", icon: "🐲", kind: "breath", gesture: "head" },
  LINK: { name: "Star Shower", icon: "🌟", kind: "star", gesture: "sweep" },
  AVAX: { name: "Bubblegum Pop", icon: "🫧", kind: "bubble", gesture: "push" },
  UNI: { name: "Horn Sparkle", icon: "💖", kind: "heart", gesture: "head" },
  MATIC: { name: "Spore Puff", icon: "🍄", kind: "spore", gesture: "push" },
  XTZ: { name: "Leaf Whirl", icon: "🍃", kind: "leaf", gesture: "sweep" },
};

/** Battle playback speed (1×, 2× or 3×), kept between visits. Every clock that plays a
 *  beat reads time through beatClock so the whole battle speeds up together. */
const SPEED_KEY = "fini.dojo.speed";
let speed = (() => { try { const n = Number(localStorage.getItem(SPEED_KEY)); return n === 2 || n === 3 ? n : 1; } catch { return 1; } })();
/** Below 1 while a moment is shown again slowly. */
let slow = 1;
export const setSlow = (n: number) => { slow = n; };
/** Two people watching the same battle see it at the same pace. */
let steady = false;
export const setSteady = (on: boolean) => { steady = on; };
export const playbackSpeed = () => (steady ? 1 : speed) * slow;
export const chosenSpeed = () => speed;
export function setPlaybackSpeed(n: number) {
  speed = n === 2 || n === 3 ? n : 1;
  try { localStorage.setItem(SPEED_KEY, String(speed)); } catch { /* private mode */ }
}
/** Seconds of battle time since `start` (a performance.now() mark). */
export const beatClock = (start: number) => ((performance.now() - start) / 1000) * playbackSpeed();

/** Seconds. Each shot charges, flies, then lands before the next one starts. */
export const SHOT = 1.4;
export const FIRE_AT = 0.52;
export const LAND_AT = 0.9;
/** A Mega powers up for this long first. */
export const MEGA_WIND = 0.95;
/** A Mega, or everything they have: it powers up before it goes. */
export const windsUp = (h: { mega?: boolean; big?: string }) => !!h.mega || h.big === "strike";
/** When shot `i` of a beat starts. A Mega pushes itself and everything after it back. */
export const shotAt = (hits: DojoHit[], i: number) =>
  i * SHOT + MEGA_WIND * hits.slice(0, i + 1).filter(windsUp).length;
/** Walk in, face each other, bow. */
export const WALK_IN = 1.7;
export const BOW_AT = 1.95;
export const BOW = 1.05;
export const INTRO = 3.3;

/** A team-up has done its work by the first, and is over by the second. */
export const TEAM_UP_AT = 1.25;
export const TEAM_UP_TIME = 2.6;

const standing = (f: DojoFrame) => [...f.you, ...f.them].filter((u) => u.hp > 0).length;

/** When every shot of a beat has landed and knockouts can show. */
export const settleAt = (frame: DojoFrame) =>
  frame.hits.length
    ? shotAt(frame.hits, frame.hits.length - 1) + LAND_AT + 0.35
    : frame.teamUp || frame.own
      ? TEAM_UP_AT
      : 1.1;

/** A carried snack is eaten once the blows have landed, and the battle waits for it. */
export const EAT_TIME = 2;
export const isEaten = (use: ItemUse) => use.item in SNACKS && !!SNACKS[use.item as keyof typeof SNACKS].eat;

/** Full length of a beat, with time for the next Fini to step up. */
export function beatSeconds(frame: DojoFrame, index: number, prev?: DojoFrame): number {
  if (index === 0) return INTRO;
  if (frame.teamUp || frame.own) return TEAM_UP_TIME;
  const swap = prev && standing(frame) < standing(prev);
  return settleAt(frame) + (frame.uses?.some(isEaten) ? EAT_TIME : 0) + (swap ? 1.5 : 0.35);
}

/** Health and charge to show after the first `landed` shots of a beat. */
export function withHits(prev: DojoFrame, hits: DojoHit[], landed: number): DojoFrame {
  const after = (side: "you" | "them", units: DojoUnit[]) =>
    units.map((u) => {
      let { hp, sparks } = u;
      for (const hit of hits.slice(0, landed)) {
        if (hit.targetSide === side) {
          if (hit.targetId === undefined ? hit.target === u.name : hit.targetId === u.tokenId) {
            hp = Math.max(0, hp - hit.damage);
            sparks = hit.targetSparks ?? sparks;
          }
        } else if (hit.attackerId === u.tokenId && hit.sparksAfter !== undefined) {
          sparks = hit.sparksAfter;
        }
      }
      return hp === u.hp && sparks === u.sparks ? u : { ...u, hp, sparks };
    });
  return { ...prev, you: after("you", prev.you), them: after("them", prev.them) };
}
