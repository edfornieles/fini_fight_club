/** The form for a game. Its button builds itself as you type, next to the ones already in My Guys. */
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { SignInDialog } from "../components/SignInDialog";
import { Credit, RULES, ZipPicker, type PickedZip } from "../components/SendParts";
import { GAMES } from "../lib/games";
import { gamePicture } from "../lib/gamePicture";
import { RAYS, sendFiles, type Entry } from "../lib/sending";
import { supabase } from "../lib/supabase";
import { useAccount } from "../state/accountStore";

/** What was typed, kept while they fetch the sign-in email, which comes back in a new tab. The picture can't be. */
const DRAFT = "fini.game-form";
type Draft = Pick<Entry, "name" | "link" | "line" | "colour" | "credit">;
function draft(): Partial<Draft> {
  try { return JSON.parse(localStorage.getItem(DRAFT) ?? "{}") ?? {}; } catch { return {}; }
}
function keepDraft(d: Draft | null) {
  try { if (d) localStorage.setItem(DRAFT, JSON.stringify(d)); else localStorage.removeItem(DRAFT); } catch { /* blocked */ }
}

export function SendGame({ again, onSent }: { again: Entry | null; onSent: () => void }) {
  const { id, email } = useAccount();
  const [start] = useState<Partial<Draft>>(() => again ?? draft());
  const [name, setName] = useState(start.name ?? ""), [link, setLink] = useState(start.link ?? "https://"), [line, setLine] = useState(start.line ?? ""), [credit, setCredit] = useState(start.credit ?? "");
  const [zip, setZip] = useState<PickedZip | null>(null), [share, setShare] = useState(again?.share ?? false);
  const [colour, setColour] = useState(RAYS[start.colour ?? 0] ? start.colour ?? 0 : 0), [fair, setFair] = useState(false), [asking, setAsking] = useState(false);
  const [picture, setPicture] = useState<{ file: Blob; url: string } | null>(null);
  const [state, setState] = useState<"" | "sending" | "done">(""), [wrong, setWrong] = useState("");
  useEffect(() => { if (!again && state === "") keepDraft({ name, link, line, colour, credit }); }, [again, state, name, link, line, colour, credit]);
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.url); }, [picture]);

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
    setState("sending");
    setWrong("");
    const problem = await sendFiles(id!, { [picture.file.type === "image/png" ? "png" : "jpg"]: picture.file, zip: zip?.file }, (file, has) => supabase.rpc("library_send_any", { what: "game", thing: file, title: name, by_name: credit, words: line, has, address: link, tint: colour, sharing: !!zip && share, again: again?.id ?? null }), again);
    if (!problem) keepDraft(null);
    setState(problem ? "" : "done");
    setWrong(problem);
  }

  const [, a, b] = RAYS[colour];
  return (
    <>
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
          <button type="button" className="fb-button" onClick={onSent}>See how it's doing</button>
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
          <Credit value={credit} onChange={setCredit} />
          <ZipPicker label="All its files (if you can)" hint={again?.parts.includes("zip") ? "Choose your ZIP again, even if it hasn't changed." : "A ZIP of the whole game, up to 50 MB, with the models, pictures and sounds you made for it."} zip={zip} onPick={setZip} />
          {zip && (
            <fieldset className="make__share">
              <legend>What can we do with the files?</legend>
              <label><input type="radio" name="share" checked={!share} onChange={() => setShare(false)} /><span><b>Only look</b>Nobody else gets them.</span></label>
              <label><input type="radio" name="share" checked={share} onChange={() => setShare(true)} /><span><b>Share what I made</b>The models, pictures and sounds can go in the pack, for anyone to use and change under <a href={RULES} target="_blank" rel="noreferrer">its rules</a>, if they say I made them. Not the code.</span></label>
            </fieldset>
          )}
          <label className="make__tick"><input type="checkbox" required checked={fair} onChange={(e) => setFair(e.target.checked)} /><span>I made this game, and everything in it except the Finiboos. It's free to play, it's right for players of 14, and it doesn't collect anything about them.</span></label>
          <button className="fb-button" disabled={state === "sending"}>{state === "sending" ? "Sending" : email ? "Send it" : "Log in and send it"}</button>
          {wrong && <p role="alert">{wrong}</p>}
          <p className="make__small">We write back on this page, so you need an account. <Link to="/privacy">Privacy policy</Link></p>
        </form>
      )}
      {asking && !email && <SignInDialog why="So we can tell you how your game is doing. It's free. Then come back to this page: your words will be here, and you choose the picture again." onClose={() => setAsking(false)} />}
    </>
  );
}
