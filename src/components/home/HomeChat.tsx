/** Talking to your favourite: only what they say shows, in a bubble over their head. Below, a box to type or speak in. */
import { useMemo, useState } from "react";
import { greetingMoment, line } from "../../game/budTalk";
import { speakCute } from "../../lib/finiBabble";
import { useFriendship } from "../../state/friendshipStore";
import { Helplines, MicIcon, SignInToChat, useBudChat } from "../TalkToBud";

export function HomeChat({ tokenId, name }: { tokenId: number; name: string }) {
  const [draft, setDraft] = useState("");
  const [said, setSaid] = useState<string | null>(null);
  const nickname = useFriendship((s) => s.nickname);
  const hello = useMemo(() => {
    const greeting = line(greetingMoment(useFriendship.getState().lastSeen));
    return nickname ? `Hi ${nickname}. ${greeting}` : greeting;
  }, [nickname]);
  const { signedIn, answer, listen, listening, heard, micNote, thinking, canListen, care, closeCare } = useBudChat({
    tokenId, name, env: { place: "in the meadow at the top of the home page" },
    // The helplines carry their own words, so the bubble keeps out of the way.
    onReply: (text, serious) => { setSaid(serious ? "" : text); if (!serious) speakCute(text, tokenId, "happy"); },
  });
  const words = said ?? hello;

  return (
    <>
      <div className="home-says" aria-live="polite">
        {thinking ? <p className="is-thinking" aria-label={`${name} is thinking`}><i /><i /><i /></p> : words && <p key={words}>{words}</p>}
      </div>
      {care && <div className="home-care"><Helplines onClose={closeCare} /></div>}
      <div className="home-chat">
        {micNote && <p className="talk-note" role="status">{micNote}</p>}
        {!signedIn ? <SignInToChat name={name} className="fb-button fb-button--light" /> : <form onSubmit={(e) => { e.preventDefault(); void answer(draft); setDraft(""); }}>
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
