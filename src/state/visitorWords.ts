/** How the dates of a visitor are said, on the front page and on Collection. */
import type { Visitor } from "./visitors";

const DAY = 86_400_000;
/** The last day it can be had, such as "31 January". The database counts days in UTC. */
export const lastDay = (v: Visitor) => new Date(Date.parse(v.closes) - 1).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
export const left = (v: Visitor, now: number) => {
  const ms = Date.parse(v.closes) - now, days = Math.floor(ms / DAY), hours = Math.max(1, Math.ceil(ms / 3_600_000));
  return days > 1 ? `${days} days left` : hours > 1 ? `${hours} hours left` : "Last hour";
};
