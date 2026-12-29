/** What to count for a widget on the home screen: due() in Totals.java. Store.swift keeps the day and sends it. */
export type KeptDay = { at?: number; day?: string; done?: string[] };
const DAY = 864e5, HOUR = 36e5;
const today = (now: number) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export function count(old: KeptDay | null, now: number): { kept: KeptDay; what: string | null } {
  const kept = old?.day ? old : { at: now, day: today(now), done: [] }, done = kept.done ?? [], days = Math.round((Date.parse(today(now)) - Date.parse(kept.day!)) / DAY);
  if (!done.includes("widget") && days < 14) return { kept, what: "widget" };
  if (days === 1 && now - (kept.at ?? 0) >= 6 * HOUR && !done.includes("widget_next_day")) return { kept, what: "widget_next_day" };
  return { kept, what: days >= 7 && days <= 13 && !done.includes("widget_week_later") ? "widget_week_later" : null };
}
