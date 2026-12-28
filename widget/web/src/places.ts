/** The towns a Finiboo watches the weather in. Its link's config is the town it is in now, with all of them under `towns` (Places.java). */
import { townOf } from "./light";
import type { Config, Link, Reading } from "./native";

export type Place = { value: string; label: string };
export const MOST = 6;
/** Somewhere to start, all over the clock and the weather. */
export const SOMEWHERE: Place[] = [
  { value: "51.50853,-0.12574", label: "London" }, { value: "40.71427,-74.00597", label: "New York" }, { value: "31.22222,121.45806", label: "Shanghai" }, { value: "35.6895,139.69171", label: "Tokyo" },
  { value: "-33.86785,151.20732", label: "Sydney" }, { value: "64.13548,-21.89541", label: "Reykjavik" }, { value: "30.06263,31.24967", label: "Cairo" }, { value: "-22.90642,-43.18223", label: "Rio de Janeiro" },
  { value: "52.52437,13.41053", label: "Berlin" },
];

export const townsOf = (link?: Link): Place[] => {
  if (link?.source !== "weather" || !link.config.value) return [];
  return link.config.towns?.length ? link.config.towns : [{ value: link.config.value, label: link.config.label ?? "" }];
};
/** Goes to a town, adding it if it's new. When there are too many, the oldest other one makes room. */
export function goTo(link: Link | undefined, town: Place): Config {
  const old = townsOf(link), towns = old.some((t) => t.value === town.value) ? old : [...old, { value: town.value, label: town.label }].slice(-MOST);
  return { value: town.value, label: town.label, towns };
}
/** Takes a town off the list. The last one stays. */
export function drop(link: Link, value: string): Config {
  const towns = townsOf(link).filter((t) => t.value !== value);
  if (!towns.length) return link.config;
  const here = towns.find((t) => t.value === link.config.value) ?? towns[0];
  return { ...here, towns };
}

/** What a reading is about, so that going back to a town shows its weather straight away. */
export const readingKey = (fini: number, link?: Link) => (link?.source === "weather" ? `${fini}:${link.config.value ?? ""}` : String(fini));

/** How the clock there differs from this phone's, in minutes. Until the forecast has said, the sun gives a good guess. */
export function ahead(now: Date, link: Link | undefined, r?: Reading | null): number {
  const spot = townOf(link);
  return spot ? (r?.ahead ?? Math.round(spot.lng / 15) * 3600) / 60 + now.getTimezoneOffset() : 0;
}
export const hourAt = (now: Date, link: Link | undefined, r?: Reading | null) => new Date(now.getTime() + ahead(now, link, r) * 60_000).getHours();
