/** Under the scene: their card with what they are like and how the two of you are doing, today's gift and jobs, and their diary. */
import { moodSourceById } from "../../lib/moodSources";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { formatWait, MAX_ENERGY, msToNext, PANTRY_SNACKS } from "../../game/energy";
import { readRecord, recordKey } from "../../game/rally/records";
import type { Fini } from "../../game/run/roster";
import type { LinkedMood } from "../../hooks/useLinkedMood";
import { RARITY_PERKS, rarityForTier } from "../../lib/packRarity";
import { useAge } from "../../state/ageStore";
import { useChatMemory } from "../../state/chatMemoryStore";
import { kept } from "../../game/notes";
import { useAwaken } from "../../state/awakenStore";
import { BALLS_A_DAY, BALL_STARS } from "../../world/home";
import { ALL_JOBS_BONUS, JOB_STARS, JOBS, useDaily } from "../../state/dailyStore";
import { remember, useDiary } from "../../state/diaryStore";
import { recordFor, useDojoCareer } from "../../state/dojoStore";
import { useEnergy } from "../../state/energyStore";
import { levelFromXp } from "../../state/finiRecords";
import { levelFor, useFriendPoints, useFriendship } from "../../state/friendshipStore";
import { useMoodLinks } from "../../state/moodLinkStore";
import { fixedLink } from "../../world/fixedLinks";
import { favouriteFood } from "../../world/home";
import { giftWords } from "./treats";
import { Stitches } from "./Stitches";
import { CardOpen } from "../cards/CardOpen";
import { FiniCard } from "../cards/FiniCard";
import "../notebook.css";
import { AGES, type SaidAge } from "../../world/ages";
import { inOrder, loreOf, pagesAbout, retold, type Page } from "../../world/lore";

type Props = { tokenId: number; fini?: Fini; name: string; mine: boolean; isBud: boolean; linked: LinkedMood };

export function AboutThem({ tokenId, fini, name, mine, isBud, linked }: Props) {
  const xp = useDojoCareer().xpByToken[String(tokenId)] ?? 0, level = mine ? levelFromXp(xp) : undefined;
  const [open, setOpen] = useState(false);
  return (
    <>
      <section className="them__about" id="about">
        {fini && <button type="button" className="them__card" aria-label={`Pick up ${name}'s card`} onClick={() => setOpen(true)}><FiniCard fini={fini} level={level} tilt /></button>}
        <div className="them__facts">
          <h2 className="sr-only">About {name}</h2>
          <p className="them__lore">{loreOf(tokenId, fini?.family, name)}</p>
          {mine ? <YouTwo tokenId={tokenId} fini={fini} name={name} linked={linked} /> : <p>{name} keeps a diary. It's locked, and {name} is sitting on it.</p>}
        </div>
      </section>
      {open && fini && <CardOpen slot={{ fini, level } as Parameters<typeof CardOpen>[0]["slot"]} onClose={() => setOpen(false)} />}
      {isBud && <Today name={name} />}
      {mine && <Diary tokenId={tokenId} name={name} isBud={isBud} linked={linked} />}
    </>
  );
}

function YouTwo({ tokenId, fini, name, linked }: { tokenId: number; fini?: Fini; name: string; linked: LinkedMood }) {
  const points = useFriendPoints(tokenId), { level: bond, index, next } = levelFor(points);
  const energy = useEnergy(), left = energy.energyOf(tokenId), career = useDojoCareer(), record = recordFor(career, tokenId), races = readRecord(recordKey(career.owner, tokenId));
  const age = useAge((s) => s.age), notes = useChatMemory((s) => kept(s.byFini[tokenId], Date.now()).length);
  const nickname = useFriendship((s) => s.nickname), loves = favouriteFood(tokenId);
  const [editing, setEditing] = useState(false), credit = linked.linked ? linked.reading?.credit ?? moodSourceById(linked.sourceId!)?.credit : undefined;
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    useFriendship.getState().setNickname(String(new FormData(e.currentTarget).get("text") ?? "").trim());
    setEditing(false);
  };
  return (
      <dl>
        <div><dt>Friendship</dt><dd>{bond.name}{next && <small>{next.at - points} {next.at - points === 1 ? "heart" : "hearts"} to {next.name.toLowerCase()}</small>}</dd></div>
        <div>
          <dt>Energy</dt>
          <dd>
            <Stitches left={left} />
            <small>{left < MAX_ENERGY ? `One more in ${formatWait(msToNext(energy.energy[tokenId], Date.now()))}` : "Full"}</small>
          </dd>
        </div>
        <div><dt>Loves</dt><dd>{PANTRY_SNACKS[loves].name}</dd></div>
        <div><dt>Battles</dt><dd>{record.fought ? `${record.won} won of ${record.fought}` : "None yet"}</dd></div>
        <div><dt>Races</dt><dd>{races ? `${races.wins} won of ${races.races}` : "None yet"}</dd></div>
        <div className="is-wide"><dt>Linked to</dt><dd>{linked.linked ? linked.subject ?? "Looking it up" : "Nothing yet"}{linked.tempC != null && `, ${Math.round(linked.tempC)}°C`}{credit && <small><a href={credit.href} target="_blank" rel="noreferrer">{credit.words}</a></small>}
          {fixedLink(tokenId) ? <small>{fixedLink(tokenId)!.config.way === "down" ? "Loves it when they fall. Born that way." : "Loves it when they rise. Born that way."}</small> : <span className="them__acts"><Link to={`/meet?link=${tokenId}`}>{linked.linked ? "Change" : `Link ${name}`}</Link>{linked.linked && <button type="button" onClick={() => useMoodLinks.getState().clearLink(tokenId)}>Unlink</button>}</span>}</dd></div>
        {index >= 1 && <div className="is-wide"><dt>Calls you</dt><dd>{editing ? (
          <form onSubmit={save}>
            <input name="text" autoFocus defaultValue={nickname} maxLength={16} aria-label="What they call you" autoComplete="off" onKeyDown={(e) => { if (e.key === "Escape") setEditing(false); }} />
            <button className="fb-button">Save</button>
          </form>
        ) : <>{nickname || "Nothing yet"}<span className="them__acts"><button type="button" onClick={() => setEditing(true)}>{nickname ? "Change" : "Pick a name"}</button></span></>}</dd></div>}
        <div className="is-wide them__age"><dt><label htmlFor="your-age">Your age</label></dt><dd>
          <select id="your-age" value={age ?? "unsaid"} onChange={(e) => useAge.getState().say(e.target.value as SaidAge)}>
            <option value="unsaid">Not said</option>
            {Object.entries(AGES).map(([id, words]) => <option key={id} value={id}>{words}</option>)}
          </select>
          <small>So {name} talks to you properly. It stays on this device.</small></dd></div>
        <div className="is-wide"><dt>Remembers about you</dt><dd>{notes === 0 ? "Nothing yet" : notes === 1 ? "1 thing" : `${notes} things`}<span className="them__acts"><Link to={`/memory?of=${tokenId}`}>{notes ? "Read and change" : "How it works"}</Link></span></dd></div>
        <Awaken tokenId={tokenId} fini={fini} name={name} close={index >= 3} />
      </dl>
  );
}

function Awaken({ tokenId, fini, name, close }: { tokenId: number; fini?: Fini; name: string; close: boolean }) {
  const steps = useAwaken((s) => s.steps[tokenId] ?? 0), tier = fini?.tier ?? 1;
  const is = rarityForTier(tier + steps), up = rarityForTier(Math.min(6, tier + steps + 1)), talent = (id: typeof is.id) => RARITY_PERKS[id].special?.name;
  if (steps > 0) return <div className="is-wide"><dt>Awakened</dt><dd>Now {is.label.toLowerCase()}{talent(is.id) && `, with ${talent(is.id)}`}</dd></div>;
  if (!close || tier >= 6) return null;
  return (
    <div className="is-wide"><dt>Ready to awaken</dt><dd><span className="them__acts"><button type="button" onClick={() => { useAwaken.getState().awaken(tokenId); remember("awaken", "✨", `Something woke up inside me today. It was me, but shinier.`, [tokenId]); }}>
      Awaken {name}: {is.label.toLowerCase()} to {up.label.toLowerCase()}{talent(up.id) && `, with ${talent(up.id)}`}
    </button></span></dd></div>
  );
}

/** The website has no adventures: those are the app's other way of doing the same job. */
const jobWords = (words: string) => words.replace(/, or welcome your favourite home.*$/, "");

function Today({ name }: { name: string }) {
  const { gift, jobs, progress, paid, claim } = useDaily(), [got, setGot] = useState(0);
  return (
    <section className="them__today">
      <h2>Today</h2>
      <div className="them__gift">
        {gift.ready ? <><p>{name} is hiding something behind its back.<small>Day {gift.day} of 7 in a row</small></p><button type="button" className="fb-button" onClick={() => setGot(claim()?.day ?? 0)}>Open it</button></>
          : <p>{got ? `You got ${giftWords(got)}.` : "You've had today's gift."}<small>Tomorrow: {giftWords((gift.day % 7) + 1)}</small></p>}
      </div>
      <ul className="them__jobs">
        {jobs.map((j) => { const done = paid.includes(j); return <li key={j} className={done ? "is-done" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.500 5c5-.8 10-.6 15 0 .6 5 .5 9.500 0 14.500-5 .4-10 .5-15 0-.6-5-.5-9.500 0-14.500Z" />{done && <path className="is-tick" d="M7.500 12c1.500 1 2.500 2.300 3.500 4.500C13.500 11 17 6 22.500 2" />}</svg><span>{jobWords(JOBS[j].text)}</span><b>{done ? "Done" : JOBS[j].need > 1 ? `${progress[j] ?? 0} of ${JOBS[j].need}` : `${JOB_STARS} stars`}</b></li>; })}
      </ul>
      <p className="them__quiet">All three get you {ALL_JOBS_BONUS} more stars and some honey. Playing ball pays {BALL_STARS} stars a game, up to {BALLS_A_DAY} games a day.</p>
    </section>
  );
}

/** In the same old exercise book as the team's record. The favourite also writes down what the two of you did. */
function Diary({ tokenId, name, isBud, linked }: { tokenId: number; name: string; isBud: boolean; linked: LinkedMood }) {
  const kept = useDiary((s) => s.entries), { won } = recordFor(useDojoCareer(), tokenId);
  const ours: Page[] = isBud ? kept.slice(0, 4).map((e) => ({ when: "", at: e.at, words: retold(e.text, won) })) : [];
  const pages = inOrder([...ours, ...pagesAbout(tokenId, linked.diary)], Date.now()).slice(0, 6);
  const day = (at: number) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return (
    <section className="guys-book them__diary" aria-label={`${name}'s diary`}>
      <div className="guys-book__page">
        <h2>{name}'s diary</h2>
        <p>Private. Do not read, unless it's you.</p>
        <ol>
          {pages.length ? pages.map((p, i) => (
            <li key={i}>{(!i || day(p.at) !== day(pages[i - 1].at)) && <b>{day(p.at)}</b>}<span>{p.words}</span>{p.fact && <small>{p.fact}</small>}</li>
          )) : <li><span>Nothing has happened to me yet. I've sharpened the pencil, though.</span></li>}
        </ol>
      </div>
    </section>
  );
}
