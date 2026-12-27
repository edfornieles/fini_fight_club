/** Talking to a Finiboo: only what they say shows, in a bubble over their head. Below, a box to type or speak in. */
import { useEffect, useMemo, useState } from "react";
import { greetingMoment, line } from "../../game/budTalk";
import { bubbles, readingTime } from "../../lib/bubbles";
import { speakCute } from "../../lib/finiBabble";
import { useFriendship } from "../../state/friendshipStore";
import { Helplines, MicIcon, SignInToChat, useBudChat, type BudEnv } from "../TalkToBud";

/** The first thing they say when you turn up. */
export function useHello() {
  const nickname = useFriendship((s) => s.nickname);
  return useMemo(() => {
    const greeting = line(greetingMoment(useFriendship.getState().lastSeen));
    return nickname ? `Hi ${nickname}. ${greeting}` : greeting;
  }, [nickname]);
}

/** Your favourite at the top of the home page. */
export function HomeChat({ tokenId, name }: { tokenId: number; name: string }) {
  const [said, setSaid] = useState<string | null>(null), [thinking, setThinking] = useState(false);
  const hello = useHello(), words = said ?? hello;
  return (
    <>
      <div className="home-says" aria-live="polite"><Says name={name} words={words} thinking={thinking} /></div>
      <ChatBox tokenId={tokenId} name={name} env={{ place: "in the meadow at the top of the home page" }} onSaid={setSaid} onThinking={setThinking} />
    </>
  );
}

export const Says = ({ name, words, thinking }: { name: string; words: string; thinking: boolean }) =>
  thinking ? <p className="is-thinking" aria-label={`${name} is thinking`}><i /><i /><i /></p> : words ? <Told key={words} words={words} /> : null;

/** Long talk comes as short bubbles, one after another at reading pace. Press the right of a bubble for the next, the left to go back. */
function Told({ words }: { words: string }) {
  const all = useMemo(() => bubbles(words), [words]);
  const [at, setAt] = useState(0), [held, setHeld] = useState(false); // held: they went back, so wait for them
  const more = at < all.length - 1;
  useEffect(() => {
    if (!more || held) return;
    const t = window.setTimeout(() => setAt(at + 1), readingTime(all[at]));
    return () => window.clearTimeout(t);
  }, [all, at, more, held]);
  if (all.length < 2) return <p>{words}</p>;
  return (
    <div className="home-told">
      <p key={at}>{all[at]}<span aria-hidden="true">{all.map((_, i) => <b key={i} data-on={i === at || undefined} />)}</span></p>
      {at > 0 && <button type="button" aria-label="Back" onClick={() => { setHeld(true); setAt(at - 1); }} />}
      {more && <button type="button" aria-label="Next" onClick={() => { setHeld(false); setAt(at + 1); }} />}
    </div>
  );
}

/** The box, and the helplines when someone needs them. `onSaid` gets the reply, or "" when the helplines speak instead. */
export function ChatBox({ tokenId, name, env, onSaid, onThinking }: { tokenId: number; name: string; env: BudEnv; onSaid: (text: string) => void; onThinking: (on: boolean) => void }) {
  const [draft, setDraft] = useState("");
  const { signedIn, answer, listen, listening, heard, micNote, thinking, canListen, care, closeCare } = useBudChat({
    tokenId, name, env,
    // The helplines carry their own words, so the bubble keeps out of the way.
    onReply: (text, serious) => { onSaid(serious ? "" : text); if (!serious) speakCute(text, tokenId, "happy"); },
  });
  const ask = async () => {
    const text = draft;
    setDraft("");
    onThinking(true);
    await answer(text);
    onThinking(false);
  };
  return (
    <>
      {care && <div className="home-care"><Helplines onClose={closeCare} /></div>}
      <div className="home-chat">
        {micNote && <p className="talk-note" role="status">{micNote}</p>}
        {!signedIn ? <SignInToChat name={name} className="fb-button fb-button--light" /> : <form onSubmit={(e) => { e.preventDefault(); void ask(); }}>
          <input value={listening ? heard : draft} readOnly={listening} onChange={(e) => setDraft(e.target.value)} maxLength={120}
            placeholder={listening ? "Listening" : `Say something to ${name}`} aria-label={`Say something to ${name}`} />
          {draft.trim() || !canListen ? (
            <button type="submit" aria-label="Send" disabled={!draft.trim() || thinking}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>
            </button>
          ) : (
            <button type="button" onClick={listen} aria-label={listening ? "Stop listening" : `Speak to ${name}`} aria-pressed={listening}><MicIcon /></button>
          )}
        </form>}
      </div>
    </>
  );
}
