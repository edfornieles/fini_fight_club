/** Under the scene: their card and what they are like, how the two of you are doing, today's gift and jobs, and their diary. */
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { formatWait, MAX_ENERGY, msToNext, PANTRY_SNACKS } from "../../game/energy";
import type { Fini } from "../../game/run/roster";
import type { LinkedMood } from "../../hooks/useLinkedMood";
import { RARITY_PERKS, rarityForTier } from "../../lib/packRarity";
import { useAccount } from "../../state/accountStore";
import { useAwaken } from "../../state/awakenStore";
import { useBestBud } from "../../state/bestBud";
import { ALL_JOBS_BONUS, JOB_STARS, JOBS, STREAK_GIFTS, useDaily } from "../../state/dailyStore";
import { remember, useDiary } from "../../state/diaryStore";
import { recordFor, useDojoCareer } from "../../state/dojoStore";
import { useEnergy } from "../../state/energyStore";
import { useFiniNames } from "../../state/finiNamesStore";
import { levelFromXp } from "../../state/finiRecords";
import { levelFor, useFriendPoints, useFriendship } from "../../state/friendshipStore";
import { useMoodLinks } from "../../state/moodLinkStore";
import { favouriteFood } from "../../world/home";
import { GEAR } from "../../game/gear";
import { CardOpen } from "../cards/CardOpen";
import { FiniCard } from "../cards/FiniCard";
import { ItemIcon } from "../ItemIcon";
import { battleLore, bondLore, energyLore, linkLore, loreOf, pagesAbout, treatLore, type Page } from "../../world/lore";

type Props = { tokenId: number; fini?: Fini; name: string; mine: boolean; isBud: boolean; linked: LinkedMood };

export function AboutThem({ tokenId, fini, name, mine, isBud, linked }: Props) {
  const xp = useDojoCareer().xpByToken[String(tokenId)] ?? 0, level = mine ? levelFromXp(xp) : undefined;
  const [open, setOpen] = useState(false);
  return (
    <>
    <div className="them__about" id="about">
      {fini && (
        <button type="button" className="them__card" aria-label={`Pick up ${name}'s card`} onClick={() => setOpen(true)}><FiniCard fini={fini} level={level} tilt /></button>
      )}
      {open && fini && <CardOpen slot={{ fini, level } as Parameters<typeof CardOpen>[0]["slot"]} onClose={() => setOpen(false)} />}
      <div className="them__facts">
        <section>
          <h2>About {name}</h2>
          <p className="them__lore">{loreOf(tokenId, fini?.family, name)}</p>
          {!mine && <p className="them__quiet">{name} keeps a diary. It's locked, and {name} is sitting on it.</p>}
        </section>
        {mine && <YouTwo tokenId={tokenId} fini={fini} name={name} isBud={isBud} linked={linked} level={level!} />}
        {isBud && <Today name={name} />}
      </div>
    </div>
    {mine && <Diary tokenId={tokenId} fini={fini} name={name} isBud={isBud} linked={linked} />}
    </>
  );
}

function YouTwo({ tokenId, fini, name, isBud, linked, level }: { tokenId: number; fini?: Fini; name: string; isBud: boolean; linked: LinkedMood; level: number }) {
  const points = useFriendPoints(tokenId), { level: bond, index, next } = levelFor(points);
  const energy = useEnergy(), left = energy.energyOf(tokenId), career = useDojoCareer(), record = recordFor(career, tokenId);
  const accountId = useAccount((s) => s.id), nickname = useFriendship((s) => s.nickname), loves = favouriteFood(tokenId);
  const [editing, setEditing] = useState<"" | "name" | "you">("");
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get("text") ?? "").trim();
    if (editing === "name") useFiniNames.getState().setName(tokenId, text === fini?.name ? "" : text);
    else useFriendship.getState().setNickname(text);
    setEditing("");
  };
  const edit = (label: string, was: string, most: number) => (
    <form onSubmit={save}>
      <input name="text" autoFocus defaultValue={was} maxLength={most} aria-label={label} autoComplete="off" onKeyDown={(e) => { if (e.key === "Escape") setEditing(""); }} />
      <button className="fb-button">Save</button>
    </form>
  );
  return (
    <section>
      <h2>You and {name}</h2>
      <dl>
        <div><dt>Friendship</dt><dd>{bond.name}<small>{bondLore(index, name)}{next && ` ${next.at - points} more ${next.at - points === 1 ? "heart" : "hearts"} and you're ${next.name.toLowerCase()}.`}</small><Awaken tokenId={tokenId} fini={fini} name={name} close={index >= 3} /></dd></div>
        <div>
          <dt>Energy</dt>
          <dd>
            <span className="them__energy" role="img" aria-label={`${left} of ${MAX_ENERGY}`}>{Array.from({ length: MAX_ENERGY }, (_, n) => <i key={n} className={n < left ? "is-on" : ""} />)}</span>
            <small>{energyLore(left, name)}{left < MAX_ENERGY && <> One more bar in {formatWait(msToNext(energy.energy[tokenId], Date.now()))}, or after a treat.</>}</small>
          </dd>
        </div>
        <div><dt>Loves</dt><dd><ItemIcon id={loves} /> {PANTRY_SNACKS[loves].name}<small>{treatLore(loves)}</small></dd></div>
        <div><dt>Battles won</dt><dd>{record.fought ? `${record.won} of ${record.fought}` : "None yet"}<small>{battleLore(record.won, record.fought, name)} Level {level}{record.knockouts > 0 && `, ${record.knockouts} ${record.knockouts === 1 ? "knockout" : "knockouts"}`}.</small></dd></div>
        <div><dt>Linked to</dt><dd>{linked.linked ? linked.subject ?? "Looking it up" : "Nothing yet"}<small>{linkLore(linked.linked ? linked.sourceId : null, name)}</small>
          <span className="them__acts"><Link to={`/meet?link=${tokenId}`}>{linked.linked ? "Change it" : `Link ${name}`}</Link>{linked.linked && <button type="button" onClick={() => useMoodLinks.getState().clearLink(tokenId)}>Unlink</button>}</span></dd></div>
        <div><dt>Name</dt><dd>{editing === "name" ? edit("Their name", name, 24) : <>{name}<span className="them__acts"><button type="button" onClick={() => setEditing("name")}>Rename</button></span></>}</dd></div>
        {index >= 1 && <div><dt>Calls you</dt><dd>{editing === "you" ? edit("What they call you", nickname, 16) : <>{nickname || "Nothing yet"}<span className="them__acts"><button type="button" onClick={() => setEditing("you")}>{nickname ? "Change it" : "Pick something"}</button></span></>}</dd></div>}
      </dl>
      <p className="them__more">
        {isBud ? <span>{name} is your favourite. Nobody can win it, swap it or tempt it away with honey.</span> : accountId && <button type="button" className="fb-button" onClick={() => useBestBud.getState().choose(accountId, tokenId)}>Make {name} my favourite</button>}
      </p>
    </section>
  );
}

function Awaken({ tokenId, fini, name, close }: { tokenId: number; fini?: Fini; name: string; close: boolean }) {
  const steps = useAwaken((s) => s.steps[tokenId] ?? 0), tier = fini?.tier ?? 1;
  const is = rarityForTier(tier + steps), up = rarityForTier(Math.min(6, tier + steps + 1)), talent = (id: typeof is.id) => RARITY_PERKS[id].special?.name;
  if (steps > 0) return <small>Awakened: now {is.label.toLowerCase()}{talent(is.id) && `, with ${talent(is.id)}`}.</small>;
  if (!close || tier >= 6) return null;
  return (
    <span className="them__acts"><button type="button" onClick={() => { useAwaken.getState().awaken(tokenId); remember("awaken", "✨", `Something woke up inside me today. It was me, but shinier.`, [tokenId]); }}>
      Awaken {name}: {is.label.toLowerCase()} to {up.label.toLowerCase()}{talent(up.id) && `, with ${talent(up.id)}`}
    </button></span>
  );
}

const list = (words: string[]) => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
const inside = (day: number) => { const g = STREAK_GIFTS[day - 1]; return list([`${g.stars} stars`, ...g.snacks.map((s) => PANTRY_SNACKS[s].name.toLowerCase()), ...g.gear.map((x) => GEAR[x].name)]); };

function Today({ name }: { name: string }) {
  const { gift, jobs, progress, paid, claim } = useDaily(), [got, setGot] = useState(0);
  return (
    <section>
      <h2>Today</h2>
      <div className="them__gift">
        {gift.ready ? <><p>{name} is hiding something behind its back.<small>Day {gift.day} of 7 in a row</small></p><button type="button" className="fb-button" onClick={() => setGot(claim()?.day ?? 0)}>Open it</button></>
          : <p>{got ? `You got ${inside(got)}.` : "You've had today's gift."}<small>Tomorrow: {inside((gift.day % 7) + 1)}</small></p>}
      </div>
      <ul className="them__jobs">
        {jobs.map((j) => { const done = paid.includes(j); return <li key={j} className={done ? "is-done" : ""}><span>{JOBS[j].text}</span><b>{done ? "Done" : JOBS[j].need > 1 ? `${progress[j] ?? 0} of ${JOBS[j].need}` : `${JOB_STARS} stars`}</b></li>; })}
      </ul>
      <p className="them__quiet">All three get you {ALL_JOBS_BONUS} more stars and some honey.</p>
    </section>
  );
}

/** Its own card: a page for each day, in its own hand. The favourite also writes down what the two of you did. */
function Diary({ tokenId, fini, name, isBud, linked }: { tokenId: number; fini?: Fini; name: string; isBud: boolean; linked: LinkedMood }) {
  const kept = useDiary((s) => s.entries);
  const ours: Page[] = isBud ? kept.slice(0, 4).map((e) => ({ when: new Date(e.at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }), words: e.text })) : [];
  const [first, ...rest] = [...ours, ...pagesAbout(tokenId, linked.diary)].slice(0, 7);
  return (
    <section className="them__diary" aria-label={`${name}'s diary`}>
      <header>
        <h2>{name}'s diary</h2>
        <p>Private. Do not read, unless it's you.</p>
      </header>
      {fini && <img src={`/cards/${tokenId}.webp`} alt="" loading="lazy" />}
      <div className="them__pages">
        {first ? <DiaryPage {...first} /> : <DiaryPage when="Page one" words="Nothing has happened to me yet. I've sharpened the pencil, though." />}
        {rest.length > 0 && <ol>{rest.map((p, i) => <li key={i}><DiaryPage {...p} /></li>)}</ol>}
      </div>
    </section>
  );
}
const DiaryPage = ({ when, words, fact }: Page) => <article><h3>{when}</h3><p>{words}</p>{fact && <small>{fact}</small>}</article>;
