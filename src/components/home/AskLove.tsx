/** The first thing a favourite wants to know: what do you love? One press or two, and it goes in (soul/SoulPage). */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useKeyboardRoom } from "../../hooks/useKeyboardRoom";
import { speakCute } from "../../lib/finiBabble";
import type { MoodLink } from "../../state/moodLinkStore";
import { Find } from "../soul/Find";
import { loves, type Love } from "./loves";

export function AskLove({ tokenId, onSkip }: { tokenId: number; onSkip: () => void }) {
  const go = useNavigate(), all = useMemo(() => loves(), []), [love, setLove] = useState<Love | null>(null);
  const box = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  useKeyboardRoom(box);
  useEffect(() => { void import("../soul/SoulPage").catch(() => { /* fetched again when it is needed */ }); }, []); // so the answer is met at once
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [love]);
  const give = (link: MoodLink) => go(`/meet?link=${tokenId}`, { state: { give: link } });
  function press(l: Love) {
    if (l.link) return give(l.link);
    setLove(l);
    speakCute(`${l.ask!.question} ${l.says}`, tokenId, "happy");
  }
  return (
    <>
      <div className="home-says" aria-live="polite"><p key={love?.id ?? ""}>{love ? <>{love.ask!.question}<br />{love.says}</> : <>What do you love?<br />I'll share its good and bad days.</>}</p></div>
      <div ref={box} className="home-chat home-love" data-which={love ? "" : undefined}>
        <h2 ref={title} tabIndex={-1} className="sr-only">{love ? love.ask!.question : "What do you love?"}</h2>
        {love ? <Find key={love.id} ask={love.ask!} onPick={(c) => give({ sourceId: love.sourceId!, config: c.config })} />
          : <ul>{all.map((l) => <li key={l.id}><button type="button" className="fb-button fb-button--light" onClick={() => press(l)}>{l.label}</button></li>)}<li><Link className="fb-button fb-button--light" to={`/meet?link=${tokenId}`}>Everything else</Link></li></ul>}
        <div className="home-love__quiet">
          {love && <button type="button" onClick={() => setLove(null)}>Something else</button>}
          <button type="button" onClick={onSkip}>Not now</button>
        </div>
      </div>
    </>
  );
}
