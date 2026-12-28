/** Stars: how many, how to earn more today, and what they buy. The gift and the jobs are the ones on fini.boo. */
import { useState } from "react";
import { GEAR } from "../../../src/game/gear";
import { PANTRY_SNACKS } from "../../../src/game/energy";
import { ALL_JOBS_BONUS, JOB_STARS, JOBS, STREAK_GIFTS, type JobId } from "../../../src/world/home";
import { act, giftNow, homeOf, jobsFor, starsOf, today, type Treat } from "./care";
import { everyone, PACK_STARS, useGame } from "./game";
import { haptic } from "./native";
import { sound } from "./sound";
import { clock } from "./clock";
import { clockTime, minuteOf, tripNow } from "./trips";

export const Star = () => <svg className="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.600l2.800 5.900 6.500.9-4.700 4.500 1.100 6.400L12 17.200l-5.700 3.100 1.100-6.400L2.700 9.400l6.500-.9Z" fill="currentColor" stroke="currentColor" strokeWidth="2.400" strokeLinejoin="round" /></svg>;
/** One picture for each kind, with how many when it's more than one. */
export function TreatPictures({ treats }: { treats: Treat[] }) {
  return (
    <span className="treats">{[...new Set(treats)].map((t) => {
      const n = treats.filter((x) => x === t).length;
      return <span key={t} title={PANTRY_SNACKS[t].name}><img src={`/items/${t}.webp`} alt={PANTRY_SNACKS[t].name} />{n > 1 && <b>{n}</b>}</span>;
    })}</span>
  );
}

const DO: Record<JobId, string> = {
  win1: "Welcome your favourite home from an adventure", win2: "Welcome your favourite home from an adventure", camp: "Welcome your favourite home from an adventure",
  feed: "Feed a Finiboo a treat", bud: "Visit your favourite", play: "Play ball with a Finiboo",
};

/** When the adventure that job is about ends, so nobody hunts for something to press. */
function homeWhen(g: ReturnType<typeof useGame.getState>): string {
  const minute = minuteOf(clock()), trip = tripNow(g.favourite, minute, g.met, g.unwrapped);
  if (trip.state === "back") return "Back now, with something for you";
  return trip.back ? `Home about ${clockTime(trip.back)}${trip.day > Math.floor(minute / 1440) ? " tomorrow" : ""}` : "";
}

export function Today({ onOpen }: { onOpen?: () => void }) {
  const g = useGame(), home = homeOf(g.kept), stars = starsOf(g), gift = giftNow(home), [got, setGot] = useState(false), prize = STREAK_GIFTS[gift.day - 1];
  const day = today(), done = home.today.day === day ? home.today : null, cupboard = (Object.keys(home.treats) as Treat[]).flatMap((t) => Array<Treat>(home.treats[t] ?? 0).fill(t));
  const more = g.finis.length < everyone(g.account).length;
  return (
    <>
      <div className="purse"><b><Star />{stars}</b>{more && (onOpen ? <button className="go" onClick={onOpen}>Open a pack, {PACK_STARS} stars</button> : <div className="next"><progress max={PACK_STARS} value={stars} /><small>{PACK_STARS - stars} to your next pack</small></div>)}</div>
      <section className="card daily">
        <h2>Daily gift<small>Day {gift.day} of 7</small></h2>
        <p><span className="worth"><Star />{prize.stars}</span><TreatPictures treats={prize.snacks} />{prize.gear.map((x) => <span key={x}>{GEAR[x].name}</span>)}</p>
        {gift.ready ? <button className="go" onClick={() => { act({ do: "gift" }); setGot(true); sound.cheer(); haptic("heavy"); }}>Open today's gift</button> : <small>{got ? "All yours." : "Opened."} There's another tomorrow.</small>}
      </section>
      <section className="card daily">
        <h2>Today's jobs<small>{ALL_JOBS_BONUS} extra stars and honey for all three</small></h2>
        <ul>{jobsFor(day).map((id) => {
          const paid = !!done?.paid.includes(id), at = done?.jobs[id] ?? 0;
          return <li key={id} data-done={paid}><i aria-label={paid ? "Done" : "To do"}>{paid && <svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" /></svg>}</i><span>{DO[id]}{!paid && (at > 0 ? <small>{at} of {JOBS[id].need}</small> : DO[id].startsWith("Welcome") && <small>{homeWhen(g)}</small>)}</span><span className="worth"><Star />{JOB_STARS}</span></li>;
        })}</ul>
      </section>
      <section className="card daily"><h2>The cupboard</h2>{cupboard.length ? <TreatPictures treats={cupboard} /> : <p>Empty. Gifts and adventures bring treats.</p>}</section>
    </>
  );
}
