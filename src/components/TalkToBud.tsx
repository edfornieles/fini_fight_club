/** Talk to your Fini. Their answer pops up as a speech bubble over their head in the 3D space,
 *  babbled out loud, then fades away. The input is one slim pill: 🎙️ to speak, or type. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { babble } from "../lib/finiBabble";
import { replyTo } from "../game/budChat";
import { useFriendship, useFriendPoints, levelFor } from "../state/friendshipStore";
import { useDiary } from "../state/diaryStore";
import { useEnergy } from "../state/energyStore";
import { energyNow } from "../game/energy";
import { useBestBud } from "../state/bestBud";
import { recordFor, useDojoCareer } from "../state/dojoStore";
import { roster } from "../game/run/roster";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { ROLE_META } from "../game/familyRoles";
import { rarityForFini } from "../lib/packRarity";

type Line = { role: "user" | "assistant"; text: string };
import "./talkToBud.css";

type Rec = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void };
const Recognition = (typeof window !== "undefined" && ((window as unknown as { SpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition)) || null;

/** `stage` is a CSS selector for the 3D area the bubble floats in. */
export function TalkToBud({ tokenId, name, greeting, stage }: { tokenId: number; name: string; greeting?: string; stage: string }) {
  const [bubble, setBubble] = useState<{ text: string; key: number } | null>(null);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [host, setHost] = useState<Element | null>(null);
  const rec = useRef<Rec | null>(null);
  const hideTimer = useRef<number>();

  useEffect(() => { setHost(document.querySelector(stage)); }, [stage]);

  const speak = (text: string) => {
    const ms = babble(text, tokenId, "happy");
    setBubble({ text, key: Date.now() });
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setBubble(null), Math.max(3200, ms + 2200));
  };

  // Say hello once, after the first tap (browsers only allow sound after one).
  useEffect(() => {
    if (!greeting) return;
    const t = window.setTimeout(() => speak(greeting), 900);
    const once = () => babble(greeting, tokenId, "happy");
    window.addEventListener("pointerdown", once, { once: true });
    return () => { window.clearTimeout(t); window.removeEventListener("pointerdown", once); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenId, greeting]);

  const history = useRef<Line[]>([]);
  const [thinking, setThinking] = useState(false);
  const points = useFriendPoints(tokenId);
  const nickname = useFriendship((s) => s.nickname);
  const career = useDojoCareer();
  const memories = useDiary((s) => s.entries);
  const energy = useEnergy((s) => s.energy[tokenId]);
  const isBestBud = useBestBud((s) => s.bestBud === tokenId);

  const answer = async (text: string) => {
    const t = text.trim();
    if (!t || thinking) return;
    useFriendship.getState().visit(tokenId);
    history.current = [...history.current, { role: "user" as const, text: t }].slice(-8);
    const f = roster.find((x) => x.tokenId === tokenId);
    const rec = recordFor(career, tokenId);
    setThinking(true);
    let reply = "";
    try {
      const r = await fetch("/api/bud-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          history: history.current,
          fini: {
            name, nickname, isBestBud,
            family: f ? CUTE_FAMILY[f.family]?.name : "",
            role: f ? ROLE_META[f.role]?.name : "",
            rarity: f ? rarityForFini(f).label : "",
            friendship: levelFor(points).level.name,
            wins: rec?.won ?? 0, losses: (rec?.fought ?? 0) - (rec?.won ?? 0),
            energy: Math.floor(energyNow(energy, Date.now())),
            memories: isBestBud ? memories.slice(0, 8).map((m) => m.text) : [],
          },
        }),
      });
      if (r.ok) reply = (await r.json()).text ?? "";
    } catch { /* offline: use the built-in replies */ }
    setThinking(false);
    if (!reply) reply = replyTo(t);
    history.current = [...history.current, { role: "assistant" as const, text: reply }].slice(-8);
    speak(reply);
  };

  const listen = () => {
    if (!Recognition) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new Recognition();
    r.lang = navigator.language || "en-GB";
    r.interimResults = false;
    r.onresult = (e) => answer(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  };

  return (
    <>
      {host && bubble && createPortal(
        <div key={bubble.key} className="bud-bubble" role="status">{bubble.text}</div>,
        host,
      )}
      <form className={`talk-pill ${listening ? "is-listening" : ""}`} onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); answer(draft); setDraft(""); }}>
        {Recognition && (
          <button type="button" className="talk-pill__mic" onClick={listen} aria-label={listening ? "Stop listening" : `Speak to ${name}`}>
            {listening ? "👂" : "🎙️"}
          </button>
        )}
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={listening ? "Listening…" : thinking ? `${name} is thinking…` : `Say hi to ${name}`} maxLength={120} aria-label={`Say something to ${name}`} />
        {draft.trim() && <button type="submit" className="talk-pill__send" aria-label="Send">↑</button>}
      </form>
    </>
  );
}
