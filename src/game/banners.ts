/** Team banners. New ones unlock as the team earns XP; the last lets you paint your own. */
export type Banner = { id: string; name: string; at: number; icon: string; bg: string; ink: string };
export const BANNERS: Banner[] = [
  { id: "acorn", name: "Acorn Leaf", at: 0, icon: "🌰", bg: "linear-gradient(180deg,#f7e3b5,#e8b86a)", ink: "#5a3a12" },
  { id: "sakura", name: "Sakura Drift", at: 100, icon: "🌸", bg: "linear-gradient(180deg,#ffe3ef,#ff9fc4)", ink: "#7a1f4a" },
  { id: "wave", name: "Little Wave", at: 300, icon: "🌊", bg: "linear-gradient(180deg,#d9f6ff,#6cc7f0)", ink: "#0d4a66" },
  { id: "lantern", name: "Paper Lantern", at: 600, icon: "🏮", bg: "linear-gradient(180deg,#ffe9c7,#ff8a5c)", ink: "#6e2410" },
  { id: "thunder", name: "Thunder Crest", at: 900, icon: "⚡", bg: "linear-gradient(180deg,#fff6a8,#ffc21a)", ink: "#5a4300" },
  { id: "moon", name: "Moon Pond", at: 1500, icon: "🌙", bg: "linear-gradient(180deg,#c9c4ff,#4b3f9e)", ink: "#fff" },
  { id: "rainbow", name: "Spirit Rainbow", at: 2500, icon: "🌈", bg: "linear-gradient(180deg,#ff9a9a,#ffd36b,#8be3a6,#8ec5ff,#c69cff)", ink: "#2a1a3a" },
  { id: "own", name: "Paint your own", at: 4000, icon: "🖌️", bg: "#fff", ink: "#111" },
];
export const bannerById = (id: string | null | undefined) => BANNERS.find((b) => b.id === id) ?? BANNERS[0];
