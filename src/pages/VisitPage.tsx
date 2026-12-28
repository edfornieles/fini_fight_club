/** /visit: send a Fini to a friend with a note. The friend opens the link, finds the Fini at their door,
 *  and sends it home with an answer. No account and no database: see game/visit.ts. */
import { countOnce } from "../lib/visits";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Fini3DPreview } from "../components/Fini3DPreview";
import { hasLink, NAME_MAX, NOTE_MAX, readVisit, visitLink, whatsAppLink, type Visit } from "../game/visit";
import { roster } from "../game/run/roster";
import { speakCute } from "../lib/finiBabble";
import { useAccount } from "../state/accountStore";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import "../styles/finiboo.css";
import "./meet.css";
import "./visit.css";

const LENT = [1077, 1207, 1034]; // Pip, Floss and Truffle, for people without Finis yet
const ME = "fini.visit.me";
const byId = new Map(roster.map((f) => [f.tokenId, f]));

export function VisitPage() {
  const { hash } = useLocation();
  const visit = readVisit(hash);
  // Keyed by the link, so opening another visit in the same tab starts at the door again.
  if (visit) return <Arrival key={hash} visit={visit} />;
  return <SetOff broken={hash.length > 1} />;
}

function SetOff({ broken }: { broken: boolean }) {
  const starters = useAccount((s) => s.starters);
  useFiniNames((s) => s.namesByToken);
  const choices = (starters?.length ? starters : LENT).map((id) => byId.get(id)).filter((f) => !!f);
  const [picked, setPicked] = useState<number | null>(null);
  const fini = choices.find((f) => f.tokenId === picked) ?? choices[0];
  const name = displayFiniName(fini);
  return (
    <main className="meet visit" data-mood="happy">
      <p className="meet__bubble" role="status">{broken ? "That link got muddled. Shall we send a new one?" : "Where am I going, then?"}</p>
      <Stage tokenId={fini.tokenId} />
      <section className="meet__panel">
        <div className="visit__who" role="group" aria-label="Who should go?">
          {choices.map((f) => (
            <button key={f.tokenId} type="button" aria-pressed={f === fini} onClick={() => setPicked(f.tokenId)}>{displayFiniName(f)}</button>
          ))}
        </div>
        <Write key={fini.tokenId} title={`Send ${name} to a friend`} placeholder={`What should ${name} tell them?`}
          make={(from, note) => ({ leg: "out", tokenId: fini.tokenId, finiName: name, from, note })}
          say={(link) => `${name} is on the way to see you. Open the door: ${link}`} gone={`${name} is ready to go`} />
      </section>
    </main>
  );
}

function Arrival({ visit }: { visit: Visit }) {
  const [open, setOpen] = useState(false);
  const [replying, setReplying] = useState(false);
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const { finiName, from, note, tokenId, before } = visit;
  const home = visit.leg === "home";
  useEffect(() => { if (open) heading.current?.focus({ preventScroll: true }); }, [open]);

  if (!open)
    return (
      <main className="meet visit visit--door">
        <button type="button" className="visit__door" onClick={() => { setOpen(true); speakCute(note, tokenId, "happy"); }}>
          <span className="visit__panel" aria-hidden="true"><i /></span>
          <b>{home ? `${finiName} is home` : "Someone small is at the door"}</b>
          <span className="meet__go visit__open">Open the door</span>
        </button>
      </main>
    );
  return (
    <main className="meet visit" data-mood="happy">
      <p className="meet__bubble visit__note">{note}</p>
      <Stage tokenId={tokenId} clip={replying ? undefined : "fin_wave"} />
      <section className="meet__panel">
        {replying ? (
          <Write title={`Send ${finiName} home`} placeholder={`What should ${finiName} tell ${from}?`}
            make={(me, answer) => ({ leg: "home", tokenId, finiName, from: me, note: answer, before: note })}
            say={(link) => `${finiName} is home with an answer: ${link}`} gone={`${finiName} is ready to go home`} />
        ) : (
          <>
            <h1 ref={heading} tabIndex={-1}>{home ? `${from} answered` : `${finiName} came from ${from}`}</h1>
            {home && before && <p>You sent: “{before}”</p>}
            {home ? (
              <button type="button" className="meet__go" onClick={() => navigate("/visit")}>Send another visit</button>
            ) : (
              <button type="button" className="meet__go" onClick={() => setReplying(true)}>Send {finiName} home with an answer</button>
            )}
            {!home && <Link className="meet__quiet" to="/meet">Meet a Finiboo of your own</Link>}
          </>
        )}
      </section>
    </main>
  );
}

function Stage({ tokenId, clip }: { tokenId: number; clip?: string }) {
  return (
    <div className="meet__stage">
      <Fini3DPreview key={tokenId} tokenId={tokenId} mood="happy" clip={clip} interactive={false}
        fallback={<img className="visit__flat" src={`/og/${tokenId}.jpg`} alt="" />} />
    </div>
  );
}

function Write({ title, placeholder, make, say, gone }: {
  title: string; placeholder: string; gone: string;
  make: (from: string, note: string) => Visit;
  say: (link: string) => string;
}) {
  const [from, setFrom] = useState(() => { try { return localStorage.getItem(ME) ?? ""; } catch { return ""; } });
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const blocked = hasLink(note) || hasLink(from);

  function pack(e: FormEvent) {
    e.preventDefault();
    if (!note.trim() || !from.trim() || blocked) return;
    try { localStorage.setItem(ME, from.trim()); } catch { /* asked again next time */ }
    setLink(visitLink(location.origin, make(from, note)));
  }
  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied("yes"); void countOnce("link"); } catch { setCopied("no"); }
  }

  if (link)
    return (
      <>
        <h1>{gone}</h1>
        <a className="meet__go visit__whatsapp" href={whatsAppLink(say(link))} target="_blank" rel="noopener noreferrer" onClick={() => void countOnce("link")}>Send on WhatsApp</a>
        <div className="meet__next">
          {"share" in navigator && <button type="button" onClick={() => void navigator.share({ text: say(link) }).then(() => countOnce("link"), () => {})}>Send another way</button>}
          <button type="button" onClick={copy}>{copied === "yes" ? "Link copied" : "Copy the link"}</button>
          <button type="button" onClick={() => { setLink(""); setCopied(""); }}>Change the note</button>
        </div>
        {copied === "no" && <input readOnly value={link} aria-label="Link to copy" onFocus={(e) => e.target.select()} />}
        <p className="visit__fine">The note is inside the link, so anyone who has the link can read it. We don't keep a copy.</p>
      </>
    );
  return (
    <form onSubmit={pack}>
      <h1>{title}</h1>
      <textarea value={note} maxLength={NOTE_MAX} rows={3} required placeholder={placeholder} aria-label="Your note" onChange={(e) => setNote(e.target.value)} />
      <input value={from} maxLength={NAME_MAX} required autoComplete="given-name" placeholder="Your first name" aria-label="Your first name" onChange={(e) => setFrom(e.target.value)} />
      {blocked && <p role="alert">Finiboos can't carry web links. Take it out and try again.</p>}
      <button className="meet__go" disabled={!note.trim() || !from.trim() || blocked}>Give them the note</button>
      <p className="visit__fine">Carrying on means you're OK with <Link to="/terms">the rules</Link>.</p>
    </form>
  );
}
