/** Talking to a Finiboo: the conversation itself, and the helplines. home/HomeChat draws the bubble and the box. */
import { useEffect, useRef, useState } from "react";
import { replyTo } from "../game/budChat";
import { CARE_LINE, inCrisis } from "../lib/crisis";
import { moodFor } from "../game/budMood";
import { HandsFree, wakeEars, type Phase, type Rec } from "../lib/handsFree";
import { isRude } from "../lib/rude";
import { loreOf, retold } from "../world/lore";
import { turnedTo } from "../../api/_lib/turns.js";
import { asksToday, characterOf, characterWords } from "../world/characters";
import { rivalOf } from "../game/rivals";
import { houseOf, newcomer } from "../state/householdStore";
import { seenEpisodes } from "../state/dramaStore";
import { dramaWords } from "../world/drama";
import { feelingFor, housemateWords, NEW_FOR, newcomerWords } from "../world/household";
import { habitOf, hopeOf, mindOf, standOf, viewOf } from "../world/minds";
import { thinkersOf } from "../world/thinkers";
import { notesOf, useChatMemory } from "../state/chatMemoryStore";
import { dayOf, readOut, weekAhead } from "../game/notes";
import type { Spot } from "../lib/dayparts";
import { useLinkedMood } from "../hooks/useLinkedMood";
import { fixedLink } from "../world/fixedLinks";
import { useFriendship, useFriendPoints, levelFor } from "../state/friendshipStore";
import { useAge } from "../state/ageStore";
import { useDiary } from "../state/diaryStore";
import { useEnergy } from "../state/energyStore";
import { useHome } from "../state/homeStore";
import { FEEDS_A_DAY, feedsLeft } from "../world/home";
import { energyNow } from "../game/energy";
import { useBestBud } from "../state/bestBud";
import { useAccount } from "../state/accountStore";
import { onlyHello } from "../lib/onlyHello";
import { beGentle } from "../state/gentle";
import { freeLeft, soundsLow, useFreeChats } from "../state/freeChats";
import { isOnline, supabase } from "../lib/supabase";
import { SignInDialog } from "./SignInDialog";
import { recordFor, useDojoCareer } from "../state/dojoStore";
import { roster } from "../game/run/roster";
import { displayFiniName } from "../state/finiNamesStore";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { ROLE_META } from "../game/familyRoles";
import { rarityForFini } from "../lib/packRarity";

type Line = { role: "user" | "assistant"; text: string };
import "../styles/finiboo.css";
import "./talkToBud.css";

const Recognition = (typeof window !== "undefined" && ((window as unknown as { SpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition)) || null;

/** Why the microphone gave nothing, in words the person can act on. Stopping it yourself needs none. */
const micTrouble = (why = "", name: string) =>
  why === "not-allowed" || why === "service-not-allowed" ? "The microphone is blocked. Allow it in your browser's settings for this site."
  : why === "audio-capture" ? "No microphone found."
  : why === "network" ? "Speaking isn't working in this browser right now. You can still type."
  : why === "aborted" ? ""
  : why === "quiet" ? "It went quiet, so the microphone is off. Press it to carry on."
  : `${name} didn't catch that. Try again?`;

const fedToday = (id: number, now: number) => FEEDS_A_DAY - feedsLeft(useHome.getState().home, id, now);
/** The daily limit in api/bud-chat.js. */
const ENOUGH = "That's us talked out for today. Same time tomorrow?";

const ago = (ms: number) => {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${Math.max(1, m)} minutes`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} hours` : `${Math.round(h / 24)} days`;
};

/** What's around the Fini right now, so they can notice it ("it's dark", "it's raining"). */
export type BudEnv = { place?: string; weather?: string; tempC?: number | null; news?: string; holding?: string; /** Today's question, once they have asked it. */ asked?: string };

function timeOfDayWords(d = new Date()) {
  const h = d.getHours();
  const part = h < 6 ? "the middle of the night (dark, everyone should be asleep)" : h < 10 ? "morning (the sun is just up)" : h < 17 ? "daytime (bright)" : h < 20 ? "evening (the sun is setting)" : "night (dark)";
  return `${part}, ${d.toLocaleDateString(undefined, { weekday: "long" })}, ${d.toLocaleDateString(undefined, { month: "long" })}`;
}

/** The server's answer. One that comes in parts is told line by line: the start first, then all of it. */
async function answerOf(r: Response, first: (text: string) => void) {
  if (!r.body || !/ndjson/.test(r.headers.get("content-type") ?? "")) return r.json();
  const reader = r.body.getReader(), letters = new TextDecoder();
  let left = "";
  for (;;) {
    const { done, value } = await reader.read();
    left += value ? letters.decode(value, { stream: true }) : "";
    const end = left.indexOf("\n");
    if (end >= 0) {
      const part = JSON.parse(left.slice(0, end));
      left = left.slice(end + 1);
      if (part.first) first(part.first);
    }
    if (done) return JSON.parse(left);
  }
}

/** When someone goes to say something: wakes the server and looks up the sky, so that neither has to be waited for. */
let woken = 0;
function wake(spot: Spot | null | undefined) {
  if (Date.now() - woken < 4 * 60_000) return;
  woken = Date.now();
  void fetch("/api/bud-chat").catch(() => {});
  if (spot) void import("../lib/forecast").then((m) => m.forecastAt(spot)).catch(() => {});
}

export function useBudChat({ tokenId, name, env = {}, onReply }: { tokenId: number; name: string; env?: BudEnv; /** `more`: this is only the start, and the rest comes in another call, after a new line. */ onReply?: (text: string, care?: boolean, more?: boolean) => void }) {
  const [phase, setPhase] = useState<Phase>("off");
  /** What the microphone has made out so far, and why it stopped if it made out nothing. */
  const [heard, setHeard] = useState("");
  const [micNote, setMicNote] = useState("");
  /** They may be in danger: show people to talk to (Helplines) until the person closes it. */
  const [care, setCare] = useState(false);
  /** Its last answer had real scores to go by, which have to say where they're from. */
  const [scored, setScored] = useState(false);
  const talk = useRef<HandsFree | null>(null);
  const [thinking, show] = useState(false);
  /** The same, known at once: an older bubble finishing must not open the microphone while they think. */
  const busy = useRef(false);
  const setThinking = (on: boolean) => { busy.current = on; show(on); };
  /** The answer that has started and isn't all here yet. */
  const coming = useRef<{ first: string; dropped: boolean } | null>(null);
  /** They've heard enough of it: whatever is still to come is never said. */
  const dropRest = () => {
    const c = coming.current;
    if (!c) return;
    c.dropped = true;
    coming.current = null;
    busy.current = false;
    useChatMemory.getState().add(tokenId, { role: "assistant", text: c.first, at: Date.now() });
  };
  const signedIn = useAccount((s) => !!s.email), free = useFreeChats(freeLeft);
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
    if (t) dropRest();
    if (!t || busy.current) return;
    if (inCrisis(t)) { talk.current?.stop(); setCare(true); onReply?.(CARE_LINE, true); return; }
    // Rude words get no answer at all: the Fini just doesn't respond.
    if (isRude(t)) { talk.current?.resume(); return; }
    useFriendship.getState().visit(tokenId);
    if (soundsLow(t)) beGentle(tokenId);
    const memory = useChatMemory.getState();
    const before = memory.byFini[tokenId] ?? { lines: [], notes: [] };
    const shown = notesOf(tokenId).slice(0, 40), { opened } = memory;
    const last = before.lines[before.lines.length - 1];
    if (opened) {
      useChatMemory.setState({ opened: null });
      if (opened.id === tokenId) memory.add(tokenId, { role: "assistant", text: opened.words, at: Date.now() });
    }
    memory.add(tokenId, { role: "user", text: t, at: Date.now() });
    const history: Line[] = [...before.lines.slice(-13), { role: "user" as const, text: t, at: 0 }].map(({ role, text }) => ({ role, text }));
    const f = roster.find((x) => x.tokenId === tokenId);
    const rec = recordFor(career, tokenId), character = characterWords(tokenId, f?.family, f?.clan);
    setThinking(true);
    let reply = "";
    const mine = { first: "", dropped: false };
    try {
      const [{ battlesOf, racesOf, rivalName, rivalWords, togetherWords }, { readRecord, recordKey }, { othersOf, pastOf, projectOf }, { courses }] = await Promise.all([import("../game/budLife"), import("../game/rally/records"), import("../world/lives"), import("../game/rally/course")]);
      const [{ forecastAt, forecastLines }, { scoresFor }] = await Promise.all([import("../lib/forecast"), import("../lib/teamTalk")]);
      const spot = linked.sourceId === "weather" ? linked.spot : null, sky = spot && (await forecastAt(spot, turnedTo("sky", t) ? 3500 : 300));
      // Only their own words and what it knows are searched, here in the page. The scores people get a team's name, nothing else.
      const recent = history.filter((l) => l.role === "user").slice(-2).map((l) => l.text);
      const scores = await scoresFor(recent, [...shown.map((n) => n.text), linked.subject && linked.sourceId === "sports" ? `Our team is ${linked.subject}` : ""]);
      setScored(!!scores?.length);
      const now = Date.now(), won = rec?.won ?? 0;
      const book = readRecord(recordKey(useAccount.getState().id ?? "guest", tokenId));
      const lastBattle = career.history.find((b) => b.ids.includes(tokenId) && now - b.at < 864e5 * 2);
      const nameOf = (id: number) => (id === tokenId ? name : displayFiniName({ tokenId: id, name: roster.find((x) => x.tokenId === id)?.name ?? "another Finiboo" }));
      const house = houseOf(), rival = rivalOf(career.rivals, tokenId, now), came = newcomer(house, tokenId, now);
      const spokenOf = roster.filter((x) => x.tokenId !== tokenId && [x.name, nameOf(x.tokenId)].some((n) => new RegExp(`\\b${n.replace(/[^\p{L}\p{N} ]/gu, ".")}\\b`, "iu").test(t))).map((x) => x.tokenId).slice(0, 3);
      const { data: auth } = await supabase.auth.getSession();
      const r = await fetch("/api/bud-chat", {
        method: "POST",
        headers: { "content-type": "application/json", ...(auth.session ? { Authorization: `Bearer ${auth.session.access_token}` } : {}) },
        body: JSON.stringify({
          history, parts: true,
          fini: {
            name, nickname, isBestBud, age: useAge.getState().age,
            family: f ? CUTE_FAMILY[f.family]?.name : "",
            role: f ? ROLE_META[f.role]?.name : "",
            rarity: f ? rarityForFini(f).label : "",
            friendship: levelFor(points).level.name,
            bond: levelFor(points).index,
            life: [...racesOf(book, now), ...battlesOf(tokenId, career.history, rec, now), ...togetherWords(career.cupsByToken?.[tokenId] ?? 0, fedToday(tokenId, now))],
            energy: Math.floor(energyNow(energy, Date.now())),
            memories: isBestBud ? memories.slice(0, 8).map((m) => `${ago(now - m.at)} ago: ${retold(m.text, won)}`) : [],
            notes: shown.map((n) => readOut(n, now)),
            mayKeep: memory.may?.yes !== false,
            confessed: !!before.confessed,
            today: dayOf(now), week: weekAhead(now),
            surroundings: [
              soundsLow(t) ? "What they've just said may be hard for them. Leave the jokes and guesses out of this reply. Be on their side in one plain, kind sentence, still sounding like you. Then ask one gentle question, or none." : "",
              opened?.id !== tokenId ? "" : onlyHello(t, name) ? "You spoke first, and all they've said back is hello. What you said is still in the air, so don't ask anything in this reply. Say hello your own way and give them one small, daft thing about you or about this time of day that they could answer." : `When your friend turned up just now, you opened with: "${opened.words}" If they're answering that, carry on with it. If it was about your own life, you know more about it than you've said. If it was a question, their answer is what you want: do something with it, and stay on it.`,
              env.asked ? `Today you asked your friend: "${env.asked}" They may be answering it, and you want to hear why they think so.` : "",
              `It is ${timeOfDayWords()}.`,
              env.place ? `You are ${env.place}.` : "",
              env.weather ? `The sky in your habitat: ${env.weather}${env.tempC != null ? `, ${env.tempC}°C` : ""}.` : "",
              linked.sourceId === "chips"
                ? `You were born feeling how computer chip shares are doing, all of them together, and it can't be changed. ${fixedLink(tokenId)?.config.way === "down" ? "You feel it upside down: you're delighted when they fall and you sulk when they rise. You don't gloat about anybody losing money." : "You're proud when they rise and a bit droopy when they fall."} Latest: ${linked.headline ?? "nothing new"}. Your mood from it: ${linked.mood}. You only know how it feels, like weather. You never give a number, never name a company, never say whether to buy or sell, and never guess where it goes next.`
                : linked.linked && linked.subject
                ? `You are the Finiboo of ${linked.subject}: you live and feel what happens to it, like it's your own family. Latest: ${linked.headline ?? "nothing new"}. Your linked mood: ${linked.mood}.${linked.tempC != null ? ` It's ${linked.tempC}°C there.` : ""} Recent events: ${linked.diary.slice(0, 5).map((d) => `${d.when}: ${d.text}`).join("; ") || "none yet"}.${/^(coin|company)$/.test(linked.sourceId ?? "") ? " You only know how its price feels, like weather. You never say whether to buy or sell it, or guess where it goes next." : ""}${linked.sourceId === "sea" ? " Those waves are out at sea: they are never the waves at the beach, which you can't see. You never call the sea calm, gentle or safe, however low the waves are, and never say whether it's all right to swim, surf or go in; tell them to ask the lifeguards." : ""}`
                : env.news ? `Your world's latest news (your mood follows it): ${env.news}.` : "",
              /\b(eat|food|hungry|snacks?|lunch|dinner|breakfast|tea|treats?|feed|bag|pantry|berr\w+)\b/i.test(t) ? pantryWords : "",
            ].filter(Boolean).join(" "),
            mind: mindOf(tokenId, f?.family),
            view: viewOf(tokenId),
            habit: habitOf(tokenId), ...character,
            asks: asksToday(tokenId, characterOf(tokenId, f?.family, f?.clan).voice, Math.floor(now / 864e5), opened?.words),
            hope: hopeOf(tokenId),
            stand: standOf(tokenId),
            thinkers: thinkersOf(tokenId), scores,
            forecast: spot ? (sky ? forecastLines(sky, linked.subject ?? "your friend's area", now) : []) : undefined,
            project: projectOf(tokenId, now) ?? `You've been trying to ${character.want}.`,
            past: pastOf(tokenId, levelFor(points).index),
            others: othersOf(tokenId, [...new Set([...(useAccount.getState().starters ?? []), ...(useBestBud.getState().bestBud ? [useBestBud.getState().bestBud!] : [])])],
              nameOf, spokenOf).concat(spokenOf.filter((id) => house?.[id] !== undefined && id !== came?.id).map((id) => (now - house![id] < NEW_FOR ? newcomerWords(tokenId, id, nameOf(id), house![id], now) : housemateWords(tokenId, id, nameOf(id))))),
            rival: rivalWords(rival, rival ? nameOf(rival.id) : "", !!rival && house?.[rival.id] !== undefined, now),
            newcomer: came ? newcomerWords(tokenId, came.id, nameOf(came.id), came.at, now) : "",
            drama: dramaWords(tokenId, seenEpisodes(), now, nameOf),
            lore: loreOf(tokenId, f?.family, name),
            ...(() => {
              const race = book?.last && now - book.last.at < 864e5 * 2 && book.last.at > (lastBattle?.at ?? 0) ? book.last : null;
              const raced = career.races.find((x) => x.fini === tokenId);
              const m = moodFor({
                tokenId,
                energy: Math.floor(energyNow(energy, Date.now())),
                lostLast: !race && lastBattle?.outcome === "them" ? rivalName(lastBattle.rival) : null,
                wonLast: !race && lastBattle?.outcome === "you" ? rivalName(lastBattle.rival) : null,
                race: race && { place: race.place, course: courses[race.track].name },
                beatenBy: race ? (raced?.by && raced.at >= race.at - 5000 ? nameOf(raced.by) : null) : lastBattle?.by?.[tokenId] ? nameOf(lastBattle.by[tokenId]) : null,
                jealousOf: came && now - came.at < 864e5 * 2 && feelingFor(tokenId, came.id) === "jealous" ? nameOf(came.id) : null,
                daysAway: last ? (now - last.at) / 864e5 : null,
                sky: linked.sourceId === "weather" ? linked.weather : null,
              });
              return { mood: m.mood, moodWhy: m.why, moodShows: m.low ? character.low : "" };
            })(),
            lastChatAgo: last ? ago(Date.now() - last.at) : "",
          },
        }),
      });
      if (r.ok) {
        const data = await answerOf(r, (first) => {
          mine.first = first;
          coming.current = mine;
          show(false);
          onReply?.(first, false, true);
        });
        if (data.silent) { setThinking(false); talk.current?.resume(); return; }
        reply = data.text ?? "";
        if (data.left === 10 || (data.left > 0 && data.left <= 3)) setMicNote(`${data.left} ${data.left === 1 ? "message" : "messages"} left today.`);
        // Only real answers have a `left`; it is null for a guest.
        if (data.left === null) {
          const low = soundsLow(t);
          if (low) useFreeChats.getState().stay();
          const more = useFreeChats.getState().use();
          setMicNote(more && !low ? `${more} free ${more === 1 ? "message" : "messages"} left.` : "");
          if (!more && !mine.dropped) talk.current?.stop();
        }
        if (data.notes?.length || data.confessed) useChatMemory.getState().learn(tokenId, data.notes ?? [], shown, !!data.confessed);
      } else if (r.status === 429) { reply = ENOUGH; talk.current?.stop(); }
      else if (r.status === 401) {
        talk.current?.stop();
        if (auth.session) reply = "You've been signed out. Log in again and we'll carry on.";
        else { useFreeChats.getState().shutToday(); reply = "I'm out of free chats today. Log in and we'll carry on."; }
      }
    } catch { /* offline: use the built-in replies */ }
    if (mine.dropped) return; // they've moved on, and the next message has the floor
    coming.current = null;
    setThinking(false);
    if (!reply) reply = mine.first || replyTo(t);
    useChatMemory.getState().add(tokenId, { role: "assistant", text: reply, at: Date.now() });
    // If they answered with a helpline themselves, show the real one, with its buttons, instead of a bubble that moves on.
    const serious = /116 ?123|0800 ?1111|findahelpline/i.test(reply);
    if (serious) { talk.current?.stop(); setCare(true); }
    // The start they've already seen stays as it is; what's new goes on a line of its own.
    onReply?.(mine.first && reply.startsWith(mine.first) ? [mine.first, reply.slice(mine.first.length).trim()].filter(Boolean).join("\n") : reply, serious);
  };

  // Always the newest answer(): the one from when the microphone opened would miss anything said since.
  const latest = useRef(answer);
  latest.current = answer;

  /** One press starts a conversation, the next one ends it. */
  const listen = () => {
    if (!Recognition) return;
    const t = (talk.current ??= new HandsFree({
      make: () => new Recognition(),
      ready: wakeEars(),
      lang: navigator.language || "en-GB",
      onPhase: setPhase,
      onHeard: (words) => { setHeard(words); if (words) setMicNote(""); },
      onSay: (words) => void latest.current(words),
      onEnd: (why) => setMicNote(micTrouble(why, name)),
    }));
    if (t.on) return t.stop();
    wake(linked.sourceId === "weather" ? linked.spot : null);
    setMicNote("The microphone stays on. Press it again to stop.");
    t.start();
  };
  // Never listening to a page nobody is looking at.
  useEffect(() => {
    const away = () => { if (document.hidden && talk.current?.on) { talk.current.stop(); setMicNote("The microphone went off while you were away."); } };
    const gone = () => talk.current?.stop();
    document.addEventListener("visibilitychange", away);
    window.addEventListener("pagehide", gone);
    return () => { document.removeEventListener("visibilitychange", away); window.removeEventListener("pagehide", gone); gone(); };
  }, []);

  return {
    /** Signed in, or with a free answer to go. */ mayTalk: isOnline && (signedIn || free > 0), answer, dropRest, listen,
    /** They're about to say something. */ wake: () => wake(linked.sourceId === "weather" ? linked.spot : null),
    phase, heard, micNote, thinking, scored, canListen: !!Recognition, care, closeCare: () => setCare(false),
    /** The answer has been read, so it's their turn to talk. */
    yourTurn: () => { if (!busy.current) talk.current?.resume(); },
  };
}

/** Real people to talk to, in place of a cute answer. Stays until closed: nobody should have to hurry. */
export function Helplines({ onClose, says = CARE_LINE }: { onClose: () => void; says?: string }) {
  return (
    <div className="helplines" role="alert">
      <p>{says}</p>
      <a href="tel:116123">Call Samaritans, 116 123</a>
      <small>Free, day and night, in the UK and Ireland. If you're in danger now, call 999.</small>
      <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">Help in other countries</a>
      <button type="button" onClick={onClose}>Close</button>
    </div>
  );
}

/** After a few free messages, chatting needs a free account, so there can be a fair daily limit. */
export function SignInToChat({ name, className }: { name: string; className?: string }) {
  const [open, setOpen] = useState(false), [help, setHelp] = useState(false), met = useFreeChats((s) => s.used > 0);
  return (
    <>
      <button type="button" className={className} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>{met ? "Log in to keep talking" : `Log in to talk to ${name}`}</button>
      {/* Nothing they type is read from here on, so the way to a person can't wait for a word. */}
      {met && (help ? <Helplines says="You don't need an account for this. These people are good to talk to." onClose={() => setHelp(false)} /> : <button type="button" className="talk-person" onClick={(e) => { e.stopPropagation(); setHelp(true); }}>Having a hard time? Talk to a person</button>)}
      {open && <SignInDialog why={`Log in and ${name} can ${met ? "carry on" : "talk back"}. It's free, and up to 50 messages a day.`} onClose={() => setOpen(false)} />}
    </>
  );
}

export const MicIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4a2.8 2.8 0 0 1 2.8 2.8v4.4a2.8 2.8 0 0 1-5.6 0V6.8A2.8 2.8 0 0 1 12 4ZM6 11a6 6 0 0 0 12 0M12 17v3" />
  </svg>
);
