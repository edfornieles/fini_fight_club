/** The conversation with your favourite, as messages: the last few lines, and a box to type or speak in. */
import { useEffect, useMemo, useRef, useState } from "react";
import { greetingMoment, line } from "../../game/budTalk";
import { speakCute } from "../../lib/finiBabble";
import { useChatMemory } from "../../state/chatMemoryStore";
import { useFriendship } from "../../state/friendshipStore";
import { Helplines, useBudChat } from "../TalkToBud";

const SHOWN = 6;

export function HomeChat({ tokenId, name }: { tokenId: number; name: string }) {
  const [draft, setDraft] = useState("");
  const saved = useChatMemory((s) => s.byFini[tokenId]?.lines);
  const nickname = useFriendship((s) => s.nickname);
  const hello = useMemo(() => {
    const said = line(greetingMoment(useFriendship.getState().lastSeen));
    return nickname ? `Hi ${nickname}. ${said}` : said;
  }, [nickname]);
  const { answer, listen, listening, thinking, canListen, care } = useBudChat({
    tokenId, name, env: { place: "in the meadow at the top of the home page" }, onReply: (t, serious) => { if (!serious) speakCute(t, tokenId, "happy"); },
  });

  // Yesterday's talk stays in its memory, not on the page: a visit starts with a hello.
  const [arrived] = useState(() => Date.now() - 30 * 60_000);
  const recent = (saved ?? []).filter((l) => l.at > arrived).slice(-SHOWN);
  const lines = recent.length ? recent : [{ role: "assistant" as const, text: hello, at: 0 }];
  const end = useRef<HTMLOListElement>(null);
  useEffect(() => { end.current?.scrollTo({ top: end.current.scrollHeight }); }, [lines.length, thinking]);

  return (
    <div className="home-chat">
      {care ? <Helplines /> : <ol ref={end} aria-live="polite" aria-label={`Messages with ${name}`}>
        {lines.map((l, i) => (
          <li key={`${l.at}-${i}`} className={l.role === "user" ? "is-you" : ""}>{l.text}</li>
        ))}
        {thinking && <li className="is-thinking" aria-label={`${name} is thinking`}><i /><i /><i /></li>}
      </ol>}
      <form onSubmit={(e) => { e.preventDefault(); void answer(draft); setDraft(""); }}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={120}
          placeholder={listening ? "Listening" : `Message ${name}`} aria-label={`Message ${name}`} />
        {draft.trim() || !canListen ? (
          <button type="submit" aria-label="Send" disabled={!draft.trim() || thinking}><Icon d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></button>
        ) : (
          <button type="button" onClick={listen} aria-label={listening ? "Stop listening" : `Speak to ${name}`} aria-pressed={listening}>
            <Icon d="M12 4a2.8 2.8 0 0 1 2.8 2.8v4.4a2.8 2.8 0 0 1-5.6 0V6.8A2.8 2.8 0 0 1 12 4ZM6 11a6 6 0 0 0 12 0M12 17v3" />
          </button>
        )}
      </form>
    </div>
  );
}

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
