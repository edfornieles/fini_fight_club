/** The window where the people looking after a Finiboo talk to each other. It stands above, listening, and butts in with a
 *  question when somebody asks it to. Answers are kept back until you've given yours. */
import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Level, type Pal } from "./pal";
import { type Item, LONGEST, nextQuestion, type Note, questionOf, seenBy, verdictOn, waitingOn, wrongWith } from "./talk";
import { nickOf } from "./words";

export type Talking = {
  notes: Note[]; /** Somebody has switched messages off, and whether it was you. */ off: boolean; mineOff: boolean;
  onSend: (kind: Note["kind"], text: string, to?: string) => Promise<void>;
  onUnsay: (id: string) => Promise<void>;
  onReport?: (id: string) => Promise<void>;
  onHush: (off: boolean) => Promise<void>;
};

export function Talk({ pal, me, name, level, talking: t, onClose, onAsked }: { pal: Pal; me: number; name: string; level: Level; talking: Talking; onClose: () => void; onAsked: () => void }) {
  const [text, setText] = useState(""), [note, setNote] = useState(""), [open, setOpen] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null), box = useRef<HTMLElement>(null), others = pal.friends.filter((f) => f.seat !== me), them = others.map((f) => nickOf(pal, f.seat)).join(" and ");
  const items = seenBy(t.notes, me, pal.friends.length), asked = waitingOn(t.notes, me), last = t.notes.length;

  useLayoutEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [last]);
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", esc); return () => removeEventListener("keydown", esc); }, [onClose]);
  // A phone's keyboard covers the page instead of shrinking it, so the window follows the part you can still see.
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const fit = () => { const typing = innerHeight - v.height > 120; box.current?.parentElement?.style.setProperty("--seen", typing ? `${v.height}px` : ""); box.current?.parentElement?.toggleAttribute("data-writing", typing); };
    v.addEventListener("resize", fit);
    return () => { v.removeEventListener("resize", fit); box.current?.parentElement?.style.removeProperty("--seen"); box.current?.parentElement?.removeAttribute("data-writing"); };
  }, []);

  const go = async (f: () => Promise<void>) => { setBusy(true); setNote(""); try { await f(); return true; } catch (e) { setNote(`${(e as Error).message || "That didn't go through. Try again"}.`); return false; } finally { setBusy(false); } };
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const wrong = wrongWith(text), said = text.trim();
    if (!said || busy) return;
    if (wrong) return setNote(wrong);
    if (await go(() => (asked ? t.onSend("answer", said, asked.id) : t.onSend("say", said)))) setText("");
  };
  const say = (n: Note, words: string) => {
    const mine = n.seat === me;
    return (
      <div key={n.id} className="talk-said" data-mine={mine || undefined}>
        {others.length > 1 && !mine && <small>{nickOf(pal, n.seat)}</small>}
        {n.gone ? <p className="is-gone">{mine ? "You took this back" : "Taken back"}</p>
          : <button type="button" className="talk-said__words" aria-expanded={open === n.id} onClick={() => setOpen(open === n.id ? null : n.id)}>{words}</button>}
        {open === n.id && !n.gone && <div className="talk-said__more">
          {mine ? <button type="button" onClick={() => void go(() => t.onUnsay(n.id)).then(() => setOpen(null))}>Take it back</button>
            : t.onReport ? <button type="button" onClick={() => void go(() => t.onReport!(n.id)).then((ok) => { setOpen(null); if (ok) setNote("Reported. We'll read that message and the five before it. They won't be told."); })}>Report this</button> : null}
        </div>}
      </div>
    );
  };
  const show = (i: Item) => i.kind === "say" ? say(i.note, i.note.text ?? "") : (
    <div key={i.note.id} className="talk-ask">
      <p><b>{name}</b> {questionOf(i.note.text)}</p>
      {i.open ? i.answers.map((a) => <p key={a.id} className="talk-ask__kept">{nickOf(pal, a.seat)} has answered. You can see it once you have.</p>) : i.answers.map((a) => say(a, `${a.seat === me ? "You" : nickOf(pal, a.seat)}: ${a.text ?? ""}`))}
      {!i.open && (i.all ? <p>{verdictOn(i.note.id)}</p> : <p className="talk-ask__kept">I'll keep yours safe until {them} answers.</p>)}
    </div>
  );
  return (
    <section ref={box} className="talk" role="dialog" aria-label={`Chat with ${them}`}>
      <header><h2>{them}</h2><button type="button" className="talk__close" onClick={onClose}>Close</button></header>
      <div ref={list} className="talk__list" aria-live="polite">
        <p className="talk__first">Only you and {them} can read this, and it goes after 30 days. Press a message to take it back, or to report it to us.</p>
        {items.map(show)}
      </div>
      <footer>
        {note && <p role="status">{note}</p>}
        {t.off ? <p>{t.mineOff ? "You've switched messages off." : "Messages are off."} {t.mineOff && <button type="button" className="talk__plain" onClick={() => void go(() => t.onHush(false))}>Switch them on</button>}</p> : <>
          <button type="button" className="talk__butt" disabled={!!asked || busy} onClick={() => void go(() => t.onSend("ask", nextQuestion(pal.id, t.notes, level))).then((ok) => { if (ok) onAsked(); })}>{asked ? `Answer ${name} first` : `Get ${name} to butt in`}</button>
          <form onSubmit={send}>
            <input value={text} onChange={(e) => { setText(e.target.value); setNote(""); }} maxLength={LONGEST} enterKeyHint="send" autoComplete="off" aria-label={asked ? "Your answer" : `Message to ${them}`} placeholder={asked ? "Your answer" : `Message ${them}`} />
            <button type="submit" disabled={busy || !text.trim()}>Send</button>
          </form>
          <button type="button" className="talk__plain" onClick={() => void go(() => t.onHush(true))}>Switch messages off</button>
        </>}
      </footer>
    </section>
  );
}
