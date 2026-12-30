/** How many play Honey Trap, how far they get and for how long, for whoever decides (0059_honey_plays.sql). Totals only: nobody can be picked out. */
import type { HoneyThing } from "../../lib/honeyCount";

export type HoneyTotals = { all: Partial<Record<HoneyThing, { phone: number; computer: number }>>; days: { day: string; people: number; plays: number; secs: number }[] };
const PARTS: [HoneyThing, string][] = [["start", "Started"], ["game", "Catch His Eye"], ["feast", "The chip dinner"], ["morning", "The morning after"], ["damage", "Damage Control"], ["coup", "The coup"], ["tower", "The Corporate Ladder"], ["comment", "No Comment"]];

/** "4 min 5 sec", or "12 hours" for a big total. */
export function long(secs: number) {
  const s = Math.round(secs), m = Math.floor(s / 60);
  if (s >= 7200) return `${Math.round(s / 3600).toLocaleString("en-GB")} hours`;
  return m ? `${m} min${s % 60 ? ` ${s % 60} sec` : ""}` : `${s} sec`;
}
/** How many plays lasted how long. Each play says when it passes 1, 5, 10 and 20 minutes, so a band is one less the next. */
export function bands(at: (what: HoneyThing) => number): [string, number][] {
  const steps = [at("start"), at("m1"), at("m5"), at("m10"), at("m20"), 0], names = ["Under 1 minute", "1 to 5 minutes", "5 to 10 minutes", "10 to 20 minutes", "20 minutes or more"];
  return names.map((name, i) => [name, Math.max(0, steps[i] - steps[i + 1])]);
}

/** How long they waited for Begin. Somebody who gave up and somebody who got there both count in the longest wait they reached. */
export function waits(at: (what: HoneyThing) => number): [string, number][] {
  return [["Under 5 seconds", at("open") - at("w5")], ["5 to 15 seconds", at("w5") - at("w15")], ["15 to 45 seconds", at("w15") - at("w45")], ["Over 45 seconds", at("w45")]].map(([name, x]) => [name as string, Math.max(0, x as number)]);
}

export function HoneyPlays({ all }: { all: HoneyTotals }) {
  const at = (what: HoneyThing) => (all.all[what]?.phone ?? 0) + (all.all[what]?.computer ?? 0), n = (x: number) => x.toLocaleString("en-GB");
  const plays = at("start"), part = (x: number) => (plays ? `${n(x)} (${Math.round((100 * x) / plays)}%)` : n(x));
  const opens = at("open"), of = (x: number) => (opens ? `${n(x)} (${Math.round((100 * x) / opens)}%)` : n(x));
  const list = (rows: [string, string][]) => <ul className="make__entries">{rows.map(([name, what]) => <li key={name}><b>{name}</b><span>{what}</span></li>)}</ul>;
  return (
    <section>
      <h2>Honey Trap: {n(at("person"))} {at("person") === 1 ? "person" : "people"}, {n(plays)} {plays === 1 ? "play" : "plays"}</h2>
      {plays === 0 && <p>Nobody has played since counting began.</p>}
      {plays > 0 && <>
        {list([
          ["Time played", `${long(at("secs"))} in all, ${long(at("secs") / plays)} a play`], ["On a phone", part(all.all.start?.phone ?? 0)], ["Lighter pictures", part(at("light"))], ["Pressed Play on the site", n(at("press"))],
          ["Finished", `${part(at("won") + at("lost"))}: ${n(at("won"))} won, ${n(at("lost"))} lost`], ["Shared", n(at("share"))], ["Pressed I want one", n(at("want"))],
        ])}
        <h3>How far they get</h3>{list(PARTS.map(([what, name]) => [name, part(at(what))]))}
        <h3>How long they play</h3>{list(bands(at).map(([name, x]) => [name, part(x)]))}
        <h3>Day by day</h3>{list(all.days.map((d) => [new Date(`${d.day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }), `${n(d.people)} new, ${n(d.plays)} plays, ${long(d.secs)}`]))}
      </>}
      {opens > 0 && <><h3>Getting it open</h3>{list([["Opened the game", n(opens)], ["Reached Begin", of(at("ready"))], ["Never got past loading", of(Math.max(0, opens - at("ready")))], ["Something didn't load", of(at("stuck"))], ["The browser closed it part-way", of(at("dropped"))], ["Phone or browser can't show it", of(at("nogl"))], ...waits(at).map(([name, x]): [string, string] => [`Waited ${name.toLowerCase()}`, of(x)])])}</>}
    </section>
  );
}
