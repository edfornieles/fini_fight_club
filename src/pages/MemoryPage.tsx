/** /memory: what your Finiboos have written down about you. Read it, put it right, delete it, or stop them writing. */
import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { mayKeep } from "../../api/_lib/keep.js";
import { PolicyPage } from "../components/PolicyPage";
import { roster } from "../game/run/roster";
import { daysTo, kept, type Note } from "../game/notes";
import { useAccount } from "../state/accountStore";
import { useChatMemory } from "../state/chatMemoryStore";
import { keepInAccount } from "../state/chatMemorySync";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import "./memoryPage.css";

const nameOf = (id: number) => displayFiniName(roster.find((f) => f.tokenId === id) ?? { tokenId: id, name: `Finiboo ${id}` });
const date = (at: number | string) => new Date(typeof at === "string" ? `${at}T12:00:00` : at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

export function MemoryPage() {
  useFiniNames((s) => s.namesByToken); // re-render on rename
  useEffect(keepInAccount, []);
  const { may, byFini, allow, clear } = useChatMemory(), loggedIn = useAccount((s) => !!s.email), first = Number(useSearchParams()[0].get("of"));
  const [sure, setSure] = useState(false);
  const them = Object.keys(byFini).map(Number).filter((id) => kept(byFini[id], Date.now()).length).sort((a, b) => Number(b === first) - Number(a === first));
  return (
    <PolicyPage title="What they remember about you">
      <section className="memory__intro">
        <p>Your Finiboos can write down small things you tell them, so they can ask how the exam went or remember you hate olives. Everything they've written is on this page. Change it or delete it whenever you like.</p>
        <p>{loggedIn ? "It's kept in your account, and only you can see it here." : "It's kept in this browser. Log in and it goes with you to your other devices."} We don't use it for adverts, and we don't sell it.</p>
        <label className="policy-switch"><input type="checkbox" checked={!!may?.yes} onChange={(e) => (e.target.checked || !them.length ? allow(e.target.checked) : setSure(true))} />My Finiboos can remember things about me</label>
        {sure && (
          <div className="memory__sure" role="alert">
            <p>This deletes everything on this page. Turn it off?</p>
            <button type="button" className="fb-button" onClick={() => { allow(false); setSure(false); }}>Delete and turn off</button>
            <button type="button" onClick={() => setSure(false)}>Keep it</button>
          </div>
        )}
      </section>
      {them.map((id) => <Theirs key={id} id={id} notes={kept(byFini[id], Date.now())} />)}
      {!them.length && <p className="memory__none">{may?.yes === false ? "Remembering is off, so there's nothing here." : <>Nothing yet. <Link to={first ? `/fini/${first}` : "/"}>Go and tell {first ? nameOf(first) : "one of them"} something.</Link></>}</p>}
      {them.length > 1 && <Sure words="Delete everything they all remember" yes="Yes, delete it all" onYes={() => clear()} />}
      <section>
        <h2>What they never write down</h2>
        <p>They're told to leave out your full name, school, address, phone number and email, and anything about your health, sexuality, religion or politics, or other people's private business. A filter checks each note as well. If one slips through, delete it here.</p>
        <p>Plans are deleted two weeks after the day, and things that were going on lately after about six weeks. That happens the next time you visit.</p>
        <p><Link to="/privacy">Privacy policy</Link></p>
      </section>
    </PolicyPage>
  );
}

function Theirs({ id, notes }: { id: number; notes: Note[] }) {
  const name = nameOf(id);
  return (
    <section className="memory__one">
      <h2><img src={`/cards/${id}.webp`} alt="" onError={(e) => { e.currentTarget.hidden = true; }} /><Link to={`/fini/${id}`}>{name}</Link></h2>
      <ul>{notes.map((n) => <Line key={n.id} id={id} note={n} />)}</ul>
      <Sure words={`Delete everything ${name} remembers`} yes="Yes, delete it" onYes={() => useChatMemory.getState().clear(id)} />
    </section>
  );
}

function Line({ id, note }: { id: number; note: Note }) {
  const [editing, setEditing] = useState(false), [trouble, setTrouble] = useState(false);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get("text") ?? "").replace(/\s+/g, " ").trim();
    if (!text) return;
    if (!mayKeep(text)) return setTrouble(true);
    if (text !== note.text) useChatMemory.getState().correct(id, note.id, text);
    setEditing(false);
    setTrouble(false);
  };
  if (editing) return (
    <li><form onSubmit={save}>
      <input name="text" autoFocus defaultValue={note.text} maxLength={110} autoComplete="off" aria-label="What it should say" onKeyDown={(e) => { if (e.key === "Escape") setEditing(false); }} />
      <button className="fb-button">Save</button>
      {trouble && <p role="alert">That looks too private for a Finiboo to keep. Try saying it another way.</p>}
    </form></li>
  );
  const to = note.day ? daysTo(note.day, Date.now()) : 0;
  return (
    <li>
      <p>{note.text}<small>{note.day ? `${to < 0 ? "Was" : to ? "Coming up" : "Today"}${to ? ` ${date(note.day)}` : ""}` : `You said so on ${date(note.at)}`}</small></p>
      <span><button type="button" onClick={() => setEditing(true)} aria-label={`Change: ${note.text}`}>Change</button><button type="button" onClick={() => useChatMemory.getState().forget(id, note.id)} aria-label={`Delete: ${note.text}`}>Delete</button></span>
    </li>
  );
}

/** Deleting a lot takes a second press. */
function Sure({ words, yes, onYes }: { words: string; yes: string; onYes: () => void }) {
  const [asked, setAsked] = useState(false);
  return <p className="memory__all">{asked ? <><button type="button" onClick={onYes}>{yes}</button><button type="button" onClick={() => setAsked(false)}>Keep it</button></> : <button type="button" onClick={() => setAsked(true)}>{words}</button>}</p>;
}
