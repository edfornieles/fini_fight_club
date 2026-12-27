/** Talking to a Finiboo. useBudChat is the conversation itself; TalkToBud draws it as a speech bubble over
 *  their head and one slim pill to type or speak in. The home page has its own version (home/HomeChat). */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { speakCute } from "../lib/finiBabble";
import { replyTo } from "../game/budChat";
import { CARE_LINE, inCrisis } from "../lib/crisis";
import { moodFor, personality } from "../game/budMood";
import { useChatMemory } from "../state/chatMemoryStore";
import { useLinkedMood } from "../hooks/useLinkedMood";
import { useFriendship, useFriendPoints, levelFor } from "../state/friendshipStore";
import { useDiary } from "../state/diaryStore";
import { useEnergy } from "../state/energyStore";
import { energyNow } from "../game/energy";
import { useBestBud } from "../state/bestBud";
import { useAccount } from "../state/accountStore";
import { supabase } from "../lib/supabase";
import { SignInDialog } from "./SignInDialog";
import { recordFor, useDojoCareer } from "../state/dojoStore";
import { roster } from "../game/run/roster";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { ROLE_META } from "../game/familyRoles";
import { rarityForFini } from "../lib/packRarity";

type Line = { role: "user" | "assistant"; text: string };
import "../styles/finiboo.css";
import "./talkToBud.css";

type Rec = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: (e: { error?: string }) => void; start: () => void; stop: () => void; abort: () => void };
const Recognition = (typeof window !== "undefined" && ((window as unknown as { SpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition)) || null;

/** Why the microphone gave nothing, in words the person can act on. Stopping it yourself needs none. */
const micTrouble = (why = "", name: string) =>
  why === "not-allowed" || why === "service-not-allowed" ? "The microphone is blocked. Allow it in your browser's settings for this site."
  : why === "audio-capture" ? "No microphone found."
  : why === "network" ? "Speaking isn't working in this browser right now. You can still type."
  : why === "aborted" ? ""
  : `${name} didn't catch that. Try again?`;

/** The daily limit in api/bud-chat.js. */
const ENOUGH = "That's us talked out for today. Same time tomorrow?";

const RUDE = /\b(f+u+c+k\w*|sh[i1]+t\w*|b[i1]tch\w*|bastard|cunt|dick\w*|cock\w*|puss(y|ies)|wank\w*|twat|slut|whore|fag\w*|n[i1]gg\w*|retard\w*|piss\w*|arse\w*|ass(hole)?|crap|bollocks|sex\w*|porn\w*|nude\w*|kill yourself|kys)\b/i;

const ago = (ms: number) => {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${Math.max(1, m)} minutes`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} hours` : `${Math.round(h / 24)} days`;
};

/** What's around the Fini right now, so they can notice it ("it's dark", "it's raining"). */
export type BudEnv = { place?: string; weather?: string; tempC?: number | null; news?: string; holding?: string };

function timeOfDayWords(d = new Date()) {
  const h = d.getHours();
  const part = h < 6 ? "the middle of the night (dark, everyone should be asleep)" : h < 10 ? "morning (the sun is just up)" : h < 17 ? "daytime (bright)" : h < 20 ? "evening (the sun is setting, golden light)" : "night (dark, stars and moon are out)";
  return `${part}, ${d.toLocaleDateString(undefined, { weekday: "long" })}, ${d.toLocaleDateString(undefined, { month: "long" })}`;
}

export function useBudChat({ tokenId, name, env = {}, onReply }: { tokenId: number; name: string; env?: BudEnv; onReply?: (text: string, care?: boolean) => void }) {
  const [listening, setListening] = useState(false);
  /** What the microphone has made out so far, and why it stopped if it made out nothing. */
  const [heard, setHeard] = useState("");
  const [micNote, setMicNote] = useState("");
  /** They may be in danger: show people to talk to (Helplines) until the person closes it. */
  const [care, setCare] = useState(false);
  const rec = useRef<Rec | null>(null);
  const [thinking, setThinking] = useState(false);
  const signedIn = useAccount((s) => !!s.email);
  const points = useFriendPoints(tokenId);
  const nickname = useFriendship((s) => s.nickname);
  const career = useDojoCareer();
  const memories = useDiary((s) => s.entries);
  const energy = useEnergy((s) => s.energy[tokenId]);
  const linked = useLinkedMood(tokenId);
  const pantry = useEnergy((s) => s.pantry);
  const pantryWords = (() => {
    const have = Object.entries(pantry).filter(([, n]) => (n ?? 0) > 0).map(([k, n]) => `${n} ${k}`);
    return have.length ? `Snacks in your friend's bag: ${have.join(", ")}.` : "Your friend's snack bag is empty.";
  })();
  const isBestBud = useBestBud((s) => s.bestBud === tokenId);

  const answer = async (text: string) => {
    const t = text.trim();
    if (!t || thinking) return;
    if (inCrisis(t)) { setCare(true); onReply?.(CARE_LINE, true); return; }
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
      const { data: auth } = await supabase.auth.getSession();
      const r = await fetch("/api/bud-chat", {
        method: "POST",
        headers: { "content-type": "application/json", ...(auth.session ? { Authorization: `Bearer ${auth.session.access_token}` } : {}) },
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
            surroundings: [
              `It is ${timeOfDayWords()}.`,
              env.place ? `You are ${env.place}.` : "",
              env.weather ? `The sky in your habitat: ${env.weather}${env.tempC != null ? `, ${env.tempC}°C` : ""}.` : "",
              linked.linked && linked.subject
                ? `You are the Finiboo of ${linked.subject}: you live and feel what happens to it, like it's your own family. Latest: ${linked.headline ?? "nothing new"}. Your linked mood: ${linked.mood}.${linked.tempC != null ? ` It's ${linked.tempC}°C there.` : ""} Recent events: ${linked.diary.slice(0, 5).map((d) => `${d.when}: ${d.text}`).join("; ") || "none yet"}.`
                : env.news ? `Your world's latest news (your mood follows it): ${env.news}.` : "",
              pantryWords,
            ].filter(Boolean).join(" "),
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
      } else if (r.status === 429) reply = ENOUGH;
      else if (r.status === 401) reply = "You've been signed out. Log in again and we'll carry on.";
    } catch { /* offline: use the built-in replies */ }
    setThinking(false);
    if (!reply) reply = replyTo(t);
    useChatMemory.getState().add(tokenId, { role: "assistant", text: reply, at: Date.now() });
    onReply?.(reply);
  };

  // Always the newest answer(): the one from when the microphone opened would miss anything said since.
  const latest = useRef(answer);
  latest.current = answer;
  useEffect(() => () => rec.current?.abort(), []);

  /** Words show up as they are heard and are sent once, when the microphone closes. (Safari can close it
   *  without ever marking the words as final, so waiting for "final" would lose them.) */
  const listen = () => {
    if (!Recognition) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new Recognition();
    let words = "", trouble: string | undefined;
    r.lang = navigator.language || "en-GB";
    r.interimResults = true;
    r.onresult = (e) => { words = Array.from(e.results, (x) => x[0].transcript).join(" ").replace(/\s+/g, " ").trim(); setHeard(words); };
    r.onerror = (e) => { trouble = e.error ?? ""; };
    r.onend = () => {
      setListening(false);
      setHeard("");
      if (words && trouble !== "aborted") void latest.current(words);
      else if (!words) setMicNote(micTrouble(trouble, name));
    };
    rec.current = r;
    setMicNote("");
    setListening(true);
    try { r.start(); } catch { setListening(false); setMicNote(micTrouble("network", name)); }
  };

  return { signedIn, answer, listen, listening, heard, micNote, thinking, canListen: !!Recognition, care, closeCare: () => setCare(false) };
}

/** Real people to talk to, in place of a cute answer. Stays until closed: nobody should have to hurry. */
export function Helplines({ onClose }: { onClose: () => void }) {
  return (
    <div className="helplines" role="alert">
      <p>{CARE_LINE}</p>
      <a href="tel:116123">Call Samaritans, 116 123</a>
      <small>Free, day and night, in the UK and Ireland. If you're in danger now, call 999.</small>
      <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">Help in other countries</a>
      <button type="button" onClick={onClose}>Close</button>
    </div>
  );
}

/** `stage` is a CSS selector for the 3D area the bubble floats in. */
export function TalkToBud({ tokenId, name, greeting, stage, env = {} }: { tokenId: number; name: string; greeting?: string; stage: string; env?: BudEnv }) {
  const [bubble, setBubble] = useState<{ text: string; key: number; ms: number } | null>(null);
  const [draft, setDraft] = useState("");
  const [host, setHost] = useState<Element | null>(null);
  const hideTimer = useRef<number>();

  useEffect(() => { setHost(document.querySelector(stage)); }, [stage]);

  const queue = useRef<number[]>([]);
  /** Rough length of a part's babble, so the next bubble waits for it. */
  const ms0 = (p: string) => ((p.match(/[aeiouy]+|[!?]/gi) ?? []).length * 140) + 1200;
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
        const stay = Math.max(3000, part.split(/\s+/).length * 550, ms + 1200);
        setBubble({ text: part, key: Date.now() + i, ms: stay });
        if (i === parts.length - 1) hideTimer.current = window.setTimeout(() => setBubble(null), stay + 900);
      }, at));
      at += Math.max(3000, part.split(/\s+/).length * 550, ms0(part)) + 600;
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

  const { signedIn, answer, listen, listening, heard, micNote, thinking, canListen, care, closeCare } = useBudChat({ tokenId, name, env, onReply: (t, serious) => { if (!serious) speak(t); } });

  return (
    <>
      {host && bubble && createPortal(
        <div key={bubble.key} className="bud-bubble" role="status" style={{ "--bubble-stay": `${bubble.ms / 1000}s` } as CSSProperties}>{bubble.text}</div>,
        host,
      )}
      {care && <Helplines onClose={closeCare} />}
      {!signedIn ? <SignInToChat name={name} className="talk-pill talk-pill--ask" /> : <form className={`talk-pill ${listening ? "is-listening" : ""}`} onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); answer(draft); setDraft(""); }}>
        {canListen && (
          <button type="button" className="talk-pill__mic" onClick={listen} aria-label={listening ? "Stop listening" : `Speak to ${name}`}>
            <MicIcon />
          </button>
        )}
        <input value={listening ? heard : draft} readOnly={listening} onChange={(e) => setDraft(e.target.value)} placeholder={listening ? "Listening" : thinking ? `${name} is thinking` : `Say hi to ${name}`} maxLength={120} aria-label={`Say something to ${name}`} />
        {draft.trim() && <button type="submit" className="talk-pill__send" aria-label="Send">↑</button>}
      </form>}
      {micNote && <p className="talk-note" role="status">{micNote}</p>}
    </>
  );
}

/** Chatting needs a free account, so there can be a fair daily limit. */
export function SignInToChat({ name, className }: { name: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>Log in to talk to {name}</button>
      {open && <SignInDialog why={`Log in and ${name} can talk back. It's free, and up to 50 messages a day.`} onClose={() => setOpen(false)} />}
    </>
  );
}

export const MicIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4a2.8 2.8 0 0 1 2.8 2.8v4.4a2.8 2.8 0 0 1-5.6 0V6.8A2.8 2.8 0 0 1 12 4ZM6 11a6 6 0 0 0 12 0M12 17v3" />
  </svg>
);
