/** A speech bubble that babbles out loud. The caption is small: the voice is the main thing. */
import { useEffect, useState } from "react";
import { babble, setVoiceMuted, voiceMuted } from "../lib/finiBabble";
import "./budSpeech.css";

export function BudSpeech({ tokenId, text, mood = "happy", className = "" }: { tokenId: number; text: string | null; mood?: "happy" | "calm" | "sad"; className?: string }) {
  const [muted, setMuted] = useState(voiceMuted);
  const [talking, setTalking] = useState(false);
  const say = () => {
    if (!text) return;
    const ms = babble(text, tokenId, mood);
    setTalking(true);
    window.setTimeout(() => setTalking(false), ms);
  };
  useEffect(() => {
    if (!text) return;
    // Browsers only let sound play after a tap, so speak now if we can and again on the first tap.
    say();
    const once = () => say();
    window.addEventListener("pointerdown", once, { once: true });
    return () => window.removeEventListener("pointerdown", once);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, tokenId]);
  if (!text) return null;
  return (
    <div className={`bud-speech ${talking ? "is-talking" : ""} ${className}`} role="status">
      <button type="button" className="bud-speech__say" onClick={(e) => { e.preventDefault(); e.stopPropagation(); say(); }} aria-label="Hear it again">
        <span className="bud-speech__waves" aria-hidden>{talking ? "🎵" : "💬"}</span>
        <small>{text}</small>
      </button>
      <button type="button" className="bud-speech__mute" aria-label={muted ? "Turn voice on" : "Turn voice off"}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setVoiceMuted(!muted); setMuted(!muted); }}>{muted ? "🔇" : "🔊"}</button>
    </div>
  );
}
