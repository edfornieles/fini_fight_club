/** The real Moon, worked out rather than looked up. */
const DAY = 864e5, rad = Math.PI / 180;
/** How much of it is lit, 0 to 1, and whether it is growing. Good to about a hundredth (Meeus, Astronomical Algorithms, chapter 48). */
export function moonAt(at: number): { lit: number; growing: boolean } {
  const t = (at / DAY + 2440587.5 - 2451545) / 36525;
  const D = (297.8501921 + 445267.1114034 * t) % 360, M = (357.5291092 + 35999.0502909 * t) % 360, m = (134.9633964 + 477198.8675055 * t) % 360, s = (x: number) => Math.sin(x * rad);
  const i = 180 - D - 6.289 * s(m) + 2.1 * s(M) - 1.274 * s(2 * D - m) - 0.658 * s(2 * D) - 0.214 * s(2 * m) - 0.11 * s(D);
  return { lit: (1 + Math.cos(i * rad)) / 2, growing: (((180 - i) % 360) + 360) % 360 < 180 };
}
export const shapeOf = ({ lit, growing }: { lit: number; growing: boolean }) => lit > 0.97 ? "full" : lit < 0.03 ? "new" : lit > 0.45 && lit < 0.55 ? "half" : growing ? "growing" : "shrinking";
