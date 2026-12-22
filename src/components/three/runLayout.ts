// Orthographic projection in world units. Keep each label above its own
// resting position while the model jumps in to exchange hits.
export function battleView(width: number, height: number) {
  const duel = width < 650 || width < height * 0.95;
  return { duel, zoom: Math.min(width / (duel ? 9 : 17), height / 11) };
}
export const tilt = 0.32;
export const focusY = 0.91;
type Side = "you" | "them";
export function runSlot(side: Side, i: number): [number, number, number] {
  if (side === "you") return i === 0 ? [-2.12, 0, 1.55] : [-5.95, 0, 0.08];
  return i === 0 ? [2.12, 0, 1.55] : [5.95, 0, 0.08];
}
export function labelPosition(side: Side, i: number, zoom: number) {
  const [x, , z] = runSlot(side, i);
  const head = i === 0 ? 3.23 : 2.78;
  const top = ((head - focusY) * Math.cos(tilt) - z * Math.sin(tilt)) * zoom;
  return { left: "calc(50% + " + x * zoom + "px)", bottom: "calc(50% + " + top + "px)" };
}
