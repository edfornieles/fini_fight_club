/** Local time of day, shared by the sky, the lighting and each Fini's rim glow. */
export type DayPhase = "day" | "dusk" | "night";

export function phaseForHour(hour: number): DayPhase {
  if (hour >= 7 && hour < 17) return "day";
  if ((hour >= 5 && hour < 7) || (hour >= 17 && hour < 20)) return "dusk";
  return "night";
}

/** `?sky=day|dusk|night` previews another time of day. */
export function currentPhase(): DayPhase {
  const forced = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("sky");
  if (forced === "day" || forced === "dusk" || forced === "night") return forced;
  return phaseForHour(new Date().getHours());
}

export const PHASE_LIGHT: Record<DayPhase, { key: string; rim: string; glow: string; bounce: string; fog: string }> = {
  day: { key: "#fff6e3", rim: "#bfe0ff", glow: "#fff6e8", bounce: "#f7e1d4", fog: "#d3ecee" },
  dusk: { key: "#ffe3c4", rim: "#d9c4ff", glow: "#dcc8ff", bounce: "#f7cfd0", fog: "#f3cfc4" },
  night: { key: "#dfe6ff", rim: "#9dbcff", glow: "#a9c6ff", bounce: "#b9c2e6", fog: "#5f75ad" },
};
