/** Balls to win. Your best score decides which ones you have. */
import { Group, type Object3D } from "three";
import { ball, cut, drawn, flat, football, GOLD, m, ring, skin, star, tube } from "./props";
import { MeshStandardMaterial } from "three";

export type BallId = "star" | "football" | "beach" | "melon" | "disco" | "planet" | "gold";
export const BALLS: { id: BallId; name: string; at: number }[] = [
  { id: "star", name: "Star ball", at: 0 }, { id: "football", name: "Football", at: 20 }, { id: "beach", name: "Beach ball", at: 50 }, { id: "melon", name: "Watermelon", at: 90 },
  { id: "disco", name: "Disco ball", at: 150 }, { id: "planet", name: "Tiny planet", at: 230 }, { id: "gold", name: "Golden ball", at: 350 },
];
export const won = (best: number) => BALLS.filter((b) => best >= b.at);
export const nextBall = (best: number) => BALLS.find((b) => best < b.at);

const painted = (draw: (c: CanvasRenderingContext2D) => void, rough = 0.35, glow = 0.12) => { const map = drawn(512, 256, draw); return new MeshStandardMaterial({ map, roughness: rough, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: glow }); };
const MAKE: Record<BallId, () => Object3D[]> = {
  star: () => [m(ball(0.2), skin("#7c6bf2", 0.3)), m(ball(0.2), "#ffffff", [0, 0, 0], [0, 0, 0], [1.012, 0.34, 1.012]), ...[0, 1, 2, 3].map((i) => m(cut(star(0.058), 0.004, 0), flat("#ff7eb6"), [Math.sin((i * Math.PI) / 2) * 0.205, 0, Math.cos((i * Math.PI) / 2) * 0.205], [0, (i * Math.PI) / 2, 0]))],
  football: () => [football()],
  beach: () => [m(ball(0.215), painted((c) => ["#ff6f8d", "#ffffff", "#ffd84d", "#ffffff", "#4fb8f0", "#ffffff"].forEach((k, i) => { c.fillStyle = k; c.fillRect((i * 512) / 6, 0, 86, 256); }))), m(ball(0.045), "#ffffff", [0, 0.2, 0], [0, 0, 0], [1, 0.4, 1]), m(ball(0.045), "#ffffff", [0, -0.2, 0], [0, 0, 0], [1, 0.4, 1])],
  melon: () => [m(ball(0.205), painted((c) => { c.fillStyle = "#59b85a"; c.fillRect(0, 0, 512, 256); c.strokeStyle = "#2f7f46"; c.lineWidth = 20; for (let i = 0; i < 9; i++) { c.beginPath(); for (let y = 0; y <= 256; y += 8) c.lineTo(i * 57 + 28 + Math.sin(y * 0.09 + i) * 9, y); c.stroke(); } }), [0, 0, 0], [0, 0, 0], [1, 1.08, 1]), m(tube(0.012, [0, 0.21, 0], [0.01, 0.25, 0], [0.05, 0.27, 0]), "#2f7f46")],
  disco: () => [m(ball(0.2), painted((c) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const k = (x * 7 + y * 13) % 5; c.fillStyle = ["#dfe6ff", "#aab6ea", "#ffffff", "#c9b8ff", "#ffc6e6"][k]; c.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); } }, 0.12, 0.3)), m(ring(0.03, 0.01), "#8a86a8", [0, 0.22, 0])],
  planet: () => [m(ball(0.17), painted((c) => { const g = c.createLinearGradient(0, 0, 0, 256); ["#ffcf8a", "#ff9f7d", "#ffd9a8", "#f08aa8", "#ffc58a", "#e07aa5"].forEach((k, i) => g.addColorStop(i / 5, k)); c.fillStyle = g; c.fillRect(0, 0, 512, 256); })), m(ring(0.255, 0.022), skin("#a98bff", 0.4), [0, 0, 0], [Math.PI / 2 - 0.35, 0.2, 0], [1, 1, 0.3])],
  gold: () => [m(ball(0.2), GOLD), ...Array.from({ length: 5 }, (_, i) => m(cut(star(0.05), 0.012, 0.004), skin("#fff3c4", 0.3, 0.4), [Math.sin(i * 1.257) * 0.197, 0, Math.cos(i * 1.257) * 0.197], [0, i * 1.257, 0]))],
};
export function ballModel(id: BallId) {
  const g = new Group();
  g.add(...MAKE[id]());
  return g;
}
