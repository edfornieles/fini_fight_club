// Who else has this open right now. Only a place, a pose and a count go across: never a name, never words.
let room = null, peers = [];
const mine = { k: 1 };
let sky = 1; // five people to a sky; when one is full, the next person gets another
export const me = () => peers.find((p) => p.sameTab)?.peer ?? "me";
const about = () => peers.filter((p) => !p.sameTab && p.kind !== "agent" && p.presence?.v === 1 && p.presence.on), skyOf = (p) => Number(p.presence.k) || 1;
export const others = () => about().filter((p) => skyOf(p) === sky);
/** Go to the first sky with room for one more. True if that's a different one. */
export function findSky(places) { const was = sky, n = {}; for (const p of about()) if (p.presence.in) n[skyOf(p)] = (n[skyOf(p)] || 0) + 1; if ((n[sky] || 0) >= places) { sky = 1; while ((n[sky] || 0) >= places) sky++; say({ k: sky }); } return sky !== was; }
export const say = (patch) => { Object.assign(mine, patch); room?.presence(patch).catch(() => {}); };
export async function connect() {
  try {
    room = (await window.claude?.use?.("room")) ?? null;
    if (!room) return;
    room.onPeers((c) => { peers = c.peers; }, () => { room = null; peers = []; });
    say({ v: 1, ...mine });
  } catch { room = null; }
}
export const online = () => !!room?.connected();
