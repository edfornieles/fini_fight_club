/** /make/submit: show us a game you've made. Its button builds itself as you type, next to the ones already in My Guys.
 *  Saved by migration 0046. Nothing here puts a game in front of players: that takes a row in src/lib/games.ts. */
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { FooterSection } from "../components/FooterSection";
import { SignInDialog } from "../components/SignInDialog";
import { GAMES } from "../lib/games";
import { gamePicture } from "../lib/gamePicture";
import { supabase } from "../lib/supabase";
import { useAccount } from "../state/accountStore";
import "../styles/finiboo.css";
import "./make.css";

const RAYS: [string, string, string][] = [["Mint", "#1fb89a", "#45d1b5"], ["Coral", "#ff725a", "#ff927f"], ["Sky", "#2f8fe6", "#5aabf2"], ["Pink", "#ee5fa7", "#f783be"], ["Leaf", "#5aa832", "#79c452"]];
const PLACES = 10;
type Stage = "sent" | "playing" | "change" | "in" | "no";
type Entry = { place: number; name: string; link: string; line: string; colour: number; stage: Stage; note: string };
const STAGES: Record<Stage, string> = { sent: "Sent. We'll play it soon.", playing: "We're playing it.", change: "Nearly. Something needs to change first.", in: "It's in.", no: "Not this one." };

export function SubmitGamePage() {
  const { id, email } = useAccount();
  const [entries, setEntries] = useState<Entry[]>([]), [again, setAgain] = useState<Entry | null>(null), [form, setForm] = useState(0);
  const load = useCallback(async () => {
    if (!email) return setEntries([]);
    const { data } = await supabase.from("game_entries").select("place,name,link,line,colour,stage,note").order("sent_at", { ascending: false });
    setEntries((data as Entry[] | null) ?? []);
  }, [email]);
  useEffect(() => { void load(); }, [load, id]);
  const sent = () => { setAgain(null); setForm((n) => n + 1); void load(); };
  return (
    <div className="make">
      <main className="make__main make__main--submit">
        <div className="make__top">
          <h1>Show us your game</h1>
          <p>Send a link and we'll play it. If it belongs in the Finiboo world, it gets its own button in My Guys.</p>
        </div>
        <SendGame key={`${form} ${again?.place}`} again={again} taken={entries.map((e) => e.place)} onSent={sent} />
        <div className="make__more">
          {entries.length > 0 && (
            <>
              <h2>Your games</h2>
              <ul className="make__entries">
                {entries.map((e) => (
                  <li key={e.place}>
                    <b>{e.name}</b>
                    <span>{STAGES[e.stage]}</span>
                    {e.note && <q>{e.note}</q>}
                    {e.stage === "change" && <button type="button" onClick={() => { setAgain(e); window.scrollTo({ top: 0 }); }}>Send it again</button>}
                  </li>
                ))}
              </ul>
            </>
          )}
          <h2>What happens next</h2>
          <ol>
            <li>We open your link on an ordinary phone and check it runs well.</li>
            <li>We play it properly.</li>
            <li>You get a yes, a no, or the one thing to change. It shows up here.</li>
            <li>Before it goes in, we connect it to players' Finiboos and Stars with you.</li>
          </ol>
          <h2>What we look for</h2>
          <ul>
            <li>It's free, and right for players of 14</li>
            <li>The Finiboos are themselves: same characters, same stats</li>
            <li>It doesn't ask players for their details or let strangers chat</li>
            <li>It's fun the second time</li>
          </ul>
          <p>No pack yet? <Link to="/make">Get it here</Link></p>
        </div>
      </main>
      <FooterSection />
    </div>
  );
}

/** What was typed, kept while they fetch the sign-in email, which comes back in a new tab. The picture can't be. */
const DRAFT = "fini.game-form";
type Draft = Pick<Entry, "name" | "link" | "line" | "colour">;
function draft(): Partial<Draft> {
  try { return JSON.parse(localStorage.getItem(DRAFT) ?? "{}") ?? {}; } catch { return {}; }
}
function keepDraft(d: Draft | null) {
  try { if (d) localStorage.setItem(DRAFT, JSON.stringify(d)); else localStorage.removeItem(DRAFT); } catch { /* blocked */ }
}

function SendGame({ again, taken, onSent }: { again: Entry | null; taken: number[]; onSent: () => void }) {
  const { id, email } = useAccount();
  const [start] = useState<Partial<Draft>>(() => again ?? draft());
  const [name, setName] = useState(start.name ?? ""), [link, setLink] = useState(start.link ?? "https://"), [line, setLine] = useState(start.line ?? "");
  const [colour, setColour] = useState(RAYS[start.colour ?? 0] ? start.colour ?? 0 : 0), [fair, setFair] = useState(false), [asking, setAsking] = useState(false);
  const [picture, setPicture] = useState<{ file: Blob; url: string } | null>(null);
  const [state, setState] = useState<"" | "sending" | "done">(""), [wrong, setWrong] = useState("");
  useEffect(() => { if (!again && state === "") keepDraft({ name, link, line, colour }); }, [again, state, name, link, line, colour]);
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.url); }, [picture]);

  const place = again?.place ?? Array.from({ length: PLACES }, (_, i) => i).find((i) => !taken.includes(i));

  async function choose(file?: File) {
    if (!file) return;
    setWrong("");
    try {
      const made = await gamePicture(file);
      setPicture({ file: made, url: URL.createObjectURL(made) });
    } catch { setWrong("We couldn't open that picture. Try a PNG or a JPG."); }
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    if (state) return;
    if (!email) return setAsking(true);
    if (!picture) return setWrong("Add a picture first.");
    if (place === undefined) return setWrong("That's ten games, which is as many as we can look at from one person.");
    setState("sending");
    setWrong("");
    const up = await supabase.storage.from("game-pictures").upload(`${id}/${place}`, picture.file, { contentType: picture.file.type, upsert: true });
    const { error } = up.error ? up : await supabase.rpc("game_enter", { slot: place, title: name, address: link, words: line, tint: colour });
    if (!error) keepDraft(null);
    setState(error ? "" : "done");
    if (error) setWrong("That didn't send. Check the link, or try again in a while.");
  }

  const [, a, b] = RAYS[colour];
  return (
    <div className="make__apply">
      <ul className="make__games" aria-label="How your button would look in My Guys">
        {GAMES.map((g) => <li key={g.to} className="make__game" style={{ "--ray": g.colours[0], "--ray2": g.colours[1] } as CSSProperties}><img src={g.picture} alt="" /><b>{g.name}</b></li>)}
        <li className={`make__game make__game--yours${picture?.file.type === "image/jpeg" ? " is-photo" : ""}`} style={{ "--ray": a, "--ray2": b, "--letters": Math.max(6, name.trim().length) } as CSSProperties}>
          {picture ? <img src={picture.url} alt="" /> : <img className="is-waiting" src="/cards/1565.webp" alt="" />}
          <b>{name.trim() || "Yours"}</b>
          {line.trim() && <small>{line}</small>}
        </li>
      </ul>
      {state === "done" ? (
        <div className="make__form" role="status">
          <h2>{name.trim()} is on its way</h2>
          <p>We'll play it, and how it's going will show up on this page.</p>
          <button type="button" className="fb-button" onClick={onSent}>See your games</button>
        </div>
      ) : (
        <form className="make__form" onSubmit={(e) => void send(e)}>
          <label>What's it called?
            <input required maxLength={24} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} placeholder="Beat Hop" />
          </label>
          <label>Where can we play it?
            <input type="url" inputMode="url" required maxLength={500} pattern="https://[^\s@]+\.[^\s@]+" title="A link that starts with https://" value={link} onChange={(e) => setLink(e.target.value)} />
          </label>
          <label>One line about it
            <input required maxLength={60} pattern=".*\S.*" value={line} onChange={(e) => setLine(e.target.value)} placeholder="Miss a beat and Twix trips." />
          </label>
          <label className="make__file">Its picture (we need one)
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void choose(e.target.files?.[0])} />
            <span>{picture ? "Change the picture" : "Choose a picture"}</span>
            <small>A cut-out with nothing behind it looks best.</small>
          </label>
          <fieldset className="make__rays">
            <legend>Its colour</legend>
            {RAYS.map(([word, c], i) => <label key={word}><input type="radio" name="colour" checked={colour === i} onChange={() => setColour(i)} /><span style={{ background: c }}><i className="sr-only">{word}</i></span></label>)}
          </fieldset>
          <label className="make__tick"><input type="checkbox" required checked={fair} onChange={(e) => setFair(e.target.checked)} /><span>I made this, it's free to play, it's right for players of 14, and it doesn't collect anything about them.</span></label>
          <button className="fb-button" disabled={state === "sending"}>{state === "sending" ? "Sending" : email ? "Send it" : "Log in and send it"}</button>
          {wrong && <p role="alert">{wrong}</p>}
          <p className="make__small">We write back on this page, so you need an account. <Link to="/privacy">Privacy policy</Link></p>
        </form>
      )}
      {asking && !email && <SignInDialog why="So we can tell you how your game is doing. It's free. Then come back to this page: your words will be here, and you choose the picture again." onClose={() => setAsking(false)} />}
    </div>
  );
}
