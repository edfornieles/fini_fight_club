/** Talk to your Fini. Their answer pops up as a speech bubble over their head in the 3D space,
 *  babbled out loud, then fades away. The input is one slim pill: 🎙️ to speak, or type. */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { speakCute } from "../lib/finiBabble";
import { replyTo } from "../game/budChat";
import { moodFor, personality } from "../game/budMood";
import { useChatMemory } from "../state/chatMemoryStore";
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

const RUDE = /\b(f+u+c+k\w*|sh[i1]+t\w*|b[i1]tch\w*|bastard|cunt|dick\w*|cock\w*|puss(y|ies)|wank\w*|twat|slut|whore|fag\w*|n[i1]gg\w*|retard\w*|piss\w*|arse\w*|ass(hole)?|crap|bollocks|sex\w*|porn\w*|nude\w*|kill yourself|kys)\b/i;

const ago = (ms: number) => {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${Math.max(1, m)} minutes`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} hours` : `${Math.round(h / 24)} days`;
};

/** `stage` is a CSS selector for the 3D area the bubble floats in. */
export function TalkToBud({ tokenId, name, greeting, stage }: { tokenId: number; name: string; greeting?: string; stage: string }) {
  const [bubble, setBubble] = useState<{ text: string; key: number; ms: number } | null>(null);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [host, setHost] = useState<Element | null>(null);
  const rec = useRef<Rec | null>(null);
  const hideTimer = useRef<number>();

  useEffect(() => { setHost(document.querySelector(stage)); }, [stage]);

  const queue = useRef<number[]>([]);
  /** Long answers are said a little at a time: one short bubble after another. */
  const speak = (text: string) => {
    queue.current.forEach((t) => window.clearTimeout(t));
    queue.current = [];
    window.clearTimeout(hideTimer.current);
    const parts = (text.match(/[^.!?]+[.!?]*/g) ?? [text]).map((p) => p.trim()).filter(Boolean);
    let at = 0;
    parts.forEach((part, i) => {
      queue.current.push(window.setTimeout(() => {
        const ms = speakCute(part, tokenId, "happy");
        const stay = Math.max(1800, part.split(/\s+/).length * 330, ms + 600);
        setBubble({ text: part, key: Date.now() + i, ms: stay });
        if (i === parts.length - 1) hideTimer.current = window.setTimeout(() => setBubble(null), stay + 900);
      }, at));
      at += Math.max(1800, part.split(/\s+/).length * 330) + 250;
    });
  };

  // Say hello once, after the first tap (browsers only allow sound after one).
  useEffect(() => {
    if (!greeting) return;
    const t = window.setTimeout(() => speak(greeting), 900);
    const once = () => speakCute(greeting, tokenId, "happy");
    window.addEventListener("pointerdown", once, { once: true });
    return () => { window.clearTimeout(t); window.removeEventListener("pointerdown", once); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenId, greeting]);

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
    // Rude words get no answer at all: the Fini just doesn't respond.
    if (RUDE.test(t)) return;
    useFriendship.getState().visit(tokenId);
    const memory = useChatMemory.getState();
    const before = memory.byFini[tokenId] ?? { lines: [], facts: [] };
    const last = before.lines[before.lines.length - 1];
    memory.add(tokenId, { role: "user", text: t, at: Date.now() });
    const history: Line[] = [...before.lines.slice(-13), { role: "user" as const, text: t, at: 0 }].map(({ role, text }) => ({ role, text }));
    const f = roster.find((x) => x.tokenId === tokenId);
    const rec = recordFor(career, tokenId);
    setThinking(true);
    let reply = "";
    try {
      const r = await fetch("/api/bud-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          history,
          fini: {
            name, nickname, isBestBud,
            family: f ? CUTE_FAMILY[f.family]?.name : "",
            role: f ? ROLE_META[f.role]?.name : "",
            rarity: f ? rarityForFini(f).label : "",
            friendship: levelFor(points).level.name,
            wins: rec?.won ?? 0, losses: (rec?.fought ?? 0) - (rec?.won ?? 0),
            energy: Math.floor(energyNow(energy, Date.now())),
            memories: isBestBud ? memories.slice(0, 8).map((m) => m.text) : [],
            facts: before.facts,
            personality: personality(tokenId),
            ...(() => {
              const recent = memories.filter((m) => Date.now() - m.at < 864e5 * 2);
              const lost = recent.find((m) => m.icon === "🌧️");
              const won = recent.find((m) => m.icon === "⚔️" || m.icon === "👑" || m.icon === "🏆");
              const latest = recent[0];
              const pick = (txt?: string) => txt?.match(/(?:to|beat) (.+?)[.!]/)?.[1] ?? null;
              const seen = useFriendship.getState().lastSeen;
              const m = moodFor({
                tokenId,
                energy: Math.floor(energyNow(energy, Date.now())),
                lostLast: latest && latest === lost ? pick(lost.text) : null,
                wonLast: latest && latest === won ? pick(won.text) ?? "a rival" : null,
                daysAway: seen ? (Date.now() - seen) / 864e5 : 0,
              });
              return { mood: m.mood, moodWhy: m.why, needsCheer: m.needsCheer };
            })(),
            lastChatAgo: last ? ago(Date.now() - last.at) : "",
          },
        }),
      });
      if (r.ok) {
        const data = await r.json();
        if (data.silent) { setThinking(false); return; }
        reply = data.text ?? "";
        if (data.remember) useChatMemory.getState().learn(tokenId, data.remember);
      }
    } catch { /* offline: use the built-in replies */ }
    setThinking(false);
    if (!reply) reply = replyTo(t);
    useChatMemory.getState().add(tokenId, { role: "assistant", text: reply, at: Date.now() });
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
        <div key={bubble.key} className="bud-bubble" role="status" style={{ "--bubble-stay": `${bubble.ms / 1000}s` } as CSSProperties}>{bubble.text}</div>,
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
