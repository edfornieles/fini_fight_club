/** Talking to a Finiboo: only what they say shows, in a bubble over their head. Below, a box to type or speak in. */
import { SPORTSCORE } from "../../lib/sportscore";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { line } from "../../game/budTalk";
import { toAsk } from "../../game/notes";
import { useKeyboardRoom } from "../../hooks/useKeyboardRoom";
import { bubbles, readingTime } from "../../lib/bubbles";
import { hush, speakCute } from "../../lib/finiBabble";
import { hearsOver } from "../../lib/talkOver";
import { isNewDay, sinceLast } from "../../game/sinceLast";
import type { LinkedMood } from "../../hooks/useLinkedMood";
import { useAccount } from "../../state/accountStore";
import { useAge } from "../../state/ageStore";
import { useChatMemory } from "../../state/chatMemoryStore";
import { keepInAccount } from "../../state/chatMemorySync";
import { useDojoCareer } from "../../state/dojoStore";
import { isGentle, useGentle } from "../../state/gentle";
import { useFriendship } from "../../state/friendshipStore";
import { AGES, type Age } from "../../world/ages";
import { roster } from "../../game/run/roster";
import { rivalOf } from "../../game/rivals";
import { firstWords } from "../../game/firstWords";
import { houseOf, newcomer } from "../../state/householdStore";
import { seenEpisodes } from "../../state/dramaStore";
import { displayFiniName } from "../../state/finiNamesStore";
import { characterOf, openingLine } from "../../world/characters";
import { unseen } from "../../world/drama";
import { pagesAbout } from "../../world/lore";
import { questionFor } from "../../world/questions";
import { Helplines, MicIcon, SignInToChat, useBudChat, type BudEnv } from "../TalkToBud";

/** How many times it has opened, and when it last did, so that it doesn't say the same thing twice running. */
const openedKey = (tokenId: number) => `fini.account.${useAccount.getState().id ?? "guest"}.opened.${tokenId}`;
const openedOf = (tokenId: number): { n: number; at: number } => {
  try { const o = JSON.parse(localStorage.getItem(openedKey(tokenId)) ?? "null"); if (o && Number.isInteger(o.n) && Number.isFinite(o.at)) return o; } catch { /* blocked */ }
  return { n: 0, at: Date.now() };
};
/** The first thing they say when you turn up, each in its own way. What has just happened to the two of you comes first
 *  (game/firstWords.ts), then something you told them, once, then whatever is on its mind (world/characters.ts). `heard`: they are awake, so it counts as said. */
export function useHello(tokenId: number, heard = true) {
  const [due] = useState(() => toAsk(useChatMemory.getState().byFini[tokenId], Date.now()));
  useEffect(() => {
    keepInAccount();
    if (!due || !heard) return;
    const t = window.setTimeout(() => useChatMemory.getState().asked(tokenId, due), 2500);
    return () => window.clearTimeout(t);
  }, [due, heard, tokenId]);
  const nickname = useFriendship((s) => s.nickname), { history, races, rivals } = useDojoCareer(), [opened] = useState(() => openedOf(tokenId));
  useEffect(() => {
    if (!heard) return;
    const t = window.setTimeout(() => { try { localStorage.setItem(openedKey(tokenId), JSON.stringify({ n: opened.n + 1, at: Date.now() })); } catch { /* blocked */ } }, 2500);
    return () => window.clearTimeout(t);
  }, [heard, tokenId, opened]);
  return useMemo(() => {
    const f = roster.find((x) => x.tokenId === tokenId), fought = history.find((b) => b.ids.includes(tokenId));
    const now = Date.now(), nameOf = (id: number) => displayFiniName(roster.find((x) => x.tokenId === id) ?? { tokenId: id });
    const first = firstWords({
      tokenId, voice: characterOf(tokenId, f?.family, f?.clan).voice, nth: opened.n, since: opened.at, nameOf, history, races,
      rival: rivalOf(rivals, tokenId, now), newcomer: newcomer(houseOf(), tokenId, now), episode: unseen(now, seenEpisodes()),
    });
    const greeting = first?.news ? first.words : fought && fought.at > opened.at ? line(fought.outcome === "you" ? "won" : fought.outcome === "draw" ? "draw" : "lost", fought.at)
      : due?.ask ?? first?.words ?? openingLine(tokenId, f?.family, f?.clan, opened.n);
    return { hello: nickname ? `Hi ${nickname}. ${greeting}` : greeting, asks: !!due && greeting === due.ask, news: !!first?.news, opener: openingLine(tokenId, f?.family, f?.clan, opened.n) };
  }, [nickname, due, history, races, rivals, opened, tokenId]);
}
/** So that the chat knows what it opened with. */
export function useOpened(tokenId: number, words: string | null) {
  useEffect(() => { if (words) useChatMemory.setState({ opened: { id: tokenId, words } }); }, [tokenId, words]);
}

/** When it last told you its news, so nothing is news twice. */
const toldKey = (tokenId: number) => `fini.account.${useAccount.getState().id ?? "guest"}.told.${tokenId}`;
/** On a new day, what has happened since the last one. Otherwise just hello. */
function useNews(tokenId: number, linked: LinkedMood) {
  const { hello, asks, news: happened, opener } = useHello(tokenId), career = useDojoCareer();
  const [came] = useState(() => {
    const now = Date.now();
    let told = 0;
    try { told = Number(localStorage.getItem(toldKey(tokenId))) || 0; } catch { /* blocked */ }
    return { now, told, lastSeen: useFriendship.getState().lastSeen, battles: career.history, races: career.races };
  });
  const fresh = isNewDay(came.lastSeen, came.now);
  // What it is linked to has to be looked up first. If that takes too long, it says something else.
  const [late, setLate] = useState(false), waiting = fresh && !asks && !happened && linked.linked && !linked.reading && !linked.error && !late;
  useEffect(() => { const t = window.setTimeout(() => setLate(true), 4000); return () => window.clearTimeout(t); }, []);
  useEffect(() => { if (fresh) try { localStorage.setItem(toldKey(tokenId), String(came.now)); } catch { /* blocked */ } }, [fresh, tokenId, came]);
  const [news, setNews] = useState<string | null>(null);
  // Settled once: a bubble shouldn't start again because a score came in.
  useEffect(() => {
    if (waiting || news !== null) return;
    const since = asks || happened ? null : sinceLast({ tokenId, ...came, pages: linked.linked ? pagesAbout(tokenId, linked.diary) : [] });
    // Its news first, then it turns to you.
    setNews(since ? `${since} ${opener}` : hello);
  }, [waiting, news, tokenId, came, linked, hello, asks, happened, opener]);
  return news;
}

/** Your favourite at the top of the home page. `gift`: it has something for you. `tell`: what it says as you open that. `wonders`: it still doesn't know what they love. */
export function HomeChat({ tokenId, name, linked, gift, tell, wonders }: { tokenId: number; name: string; linked: LinkedMood; gift: boolean; tell: string | null; wonders: boolean }) {
  const [said, setSaid] = useState<string | null>(null), [thinking, setThinking] = useState(false), [aloud, setAloud] = useState(false);
  const reply = useCallback((text: string) => { setAloud(true); setSaid(text); }, []);
  const news = useNews(tokenId, linked), [offers] = useState(gift);
  useOpened(tokenId, news);
  const words = said ?? (news === null ? "" : offers ? `${news} I got you something. Press the bubble.` : wonders ? `${news} I still don't know what you love, by the way.` : news);
  useEffect(() => { if (tell) { setAloud(false); setSaid(tell); } }, [tell]);
  return (
    <>
      <div className="home-says" aria-live="polite"><Says name={name} words={words} thinking={thinking} voice={aloud ? tokenId : undefined} /></div>
      <ChatBox tokenId={tokenId} name={name} env={{ place: "in the meadow at the top of the home page", asked: tell ? questionFor() : undefined }} onSaid={reply} onThinking={setThinking} />
    </>
  );
}

/** `voice`: whose voice says it out loud. `nth`: change it to have the same words said again. */
export function Says({ name, words, thinking, voice, nth = 0 }: { name: string; words: string; thinking: boolean; voice?: number; nth?: number }) {
  // An answer may arrive a sentence at a time. More of the same carries on where it was; anything else starts afresh.
  const last = useRef({ words: "", nth, key: 0 }), l = last.current;
  if (words !== l.words || nth !== l.nth) last.current = { words, nth, key: nth === l.nth && l.words && words.startsWith(l.words) ? l.key : l.key + 1 };
  return thinking ? <p className="is-thinking" aria-label={`${name} is thinking`}><i /><i /><i /></p> : words ? <Told key={last.current.key} words={words} voice={voice} /> : null;
}

/** Told when the last bubble of something has had time to be read: in a spoken conversation, that is when the microphone opens again. */
let read: ((words: string) => void) | null = null;
/** Stops whoever is talking, and leaves the bubble they had got to. */
let cutOff: (() => void) | null = null;

/** Pressing this leaves the box in focus, so a phone's keyboard stays up between one thing said and the next. The microphone
 *  puts it away itself, once pressed: the page moves as it goes, and a press on a button that moves is lost. */
const keep = (e: MouseEvent) => e.preventDefault();

/** A score stays on one line. */
const whole = (s: string) => s.replace(/(\d)([–-])(?=\d)/g, "$1\u2060$2\u2060");

/** Long talk comes as short bubbles, one after another at reading pace. Press the right of a bubble for the next, the left to go back. */
function Told({ words, voice }: { words: string; voice?: number }) {
  const all = useMemo(() => bubbles(words), [words]);
  const [at, setAt] = useState(0), [held, setHeld] = useState(false); // held: they went back, so wait for them
  const more = at < all.length - 1, bubble = all[at] ?? "";
  // Each bubble is said as it appears, for as long as it takes to read.
  const saying = useRef({ ends: 0, over: false }).current;
  useEffect(() => {
    if (voice === undefined || saying.over || !bubble) return;
    saying.ends = Date.now() + speakCute(bubble, voice, isGentle(voice) ? "calm" : "happy", readingTime(bubble) - 400);
  }, [voice, at, bubble, saying]);
  useEffect(() => {
    const stop = () => { saying.over = true; saying.ends = 0; hush(); setHeld(true); };
    cutOff = stop;
    return () => { if (cutOff === stop) cutOff = null; if (voice !== undefined) hush(); };
  }, [saying, voice]);
  // From when it appeared: the rest of an answer arriving meanwhile doesn't start the wait again.
  const shown = useRef({ at: -1, since: 0 }).current;
  if (shown.at !== at) { shown.at = at; shown.since = Date.now(); }
  useEffect(() => {
    if (!more || held) return;
    const t = window.setTimeout(() => setAt(at + 1), Math.max(0, readingTime(all[at]) - (Date.now() - shown.since)));
    return () => window.clearTimeout(t);
  }, [all, at, more, held, shown]);
  useEffect(() => {
    if (more) return;
    const t = window.setTimeout(() => read?.(words), Math.max(saying.ends - Date.now(), Math.min(2600, readingTime(bubble))));
    return () => window.clearTimeout(t);
  }, [bubble, more, words, saying]);
  if (all.length < 2) return <p>{whole(words)}</p>;
  return (
    <div className="home-told">
      <p key={at}>{whole(all[at])}<span aria-hidden="true">{all.map((_, i) => <b key={i} data-on={i === at || undefined} />)}</span></p>
      {at > 0 && <button type="button" aria-label="Back" onMouseDown={keep} onClick={() => { setHeld(true); setAt(at - 1); }} />}
      {more && <button type="button" aria-label="Next" onMouseDown={keep} onClick={() => { setHeld(false); setAt(at + 1); }} />}
    </div>
  );
}

/** The box, and the helplines when someone needs them. `onSaid` gets the reply, or "" when the helplines speak instead. */
export function ChatBox({ tokenId, name, env, onSaid, onThinking }: { tokenId: number; name: string; env: BudEnv; onSaid: (text: string) => void; onThinking: (on: boolean) => void }) {
  const [draft, setDraft] = useState("");
  const { mayTalk, answer, listen, phase, heard, micNote, thinking, scored, canListen, care, closeCare, yourTurn, dropRest, wake } = useBudChat({
    tokenId, name, env,
    // The helplines carry their own words, so the bubble keeps out of the way.
    // It can arrive in two parts. `more`: the rest is on its way, so it isn't your turn yet, even if this part has been read.
    onReply: (text, serious, more?: boolean) => {
      const { text: before, read: waited } = coming.current;
      coming.current = { more: !!more, text, read: false };
      if (!more && waited && before === text) turn.current(); // nothing came after all
      onSaid(serious ? "" : text);
    },
  });
  const talking = phase !== "off", hearing = phase === "hearing";
  const turn = useRef(yourTurn), coming = useRef({ more: false, text: "", read: false });
  turn.current = yourTurn;
  useEffect(() => {
    if (thinking) return; // what they said before no longer counts
    const told = (words: string) => {
      if (coming.current.more) coming.current.read = true;
      else if (words === coming.current.text) turn.current(); // not the start of it, read just as the rest came in
    };
    read = told;
    return () => { if (read === told) read = null; };
  }, [thinking]);
  /** You talk over them: they stop at once, and listen. */
  const theirTurn = phase === "waiting" && !thinking;
  const drop = useRef(dropRest);
  drop.current = dropRest;
  const cutIn = useCallback(() => { cutOff?.(); drop.current(); coming.current = { more: false, text: "", read: false }; turn.current(); }, []);
  useEffect(() => (theirTurn ? hearsOver(cutIn) : undefined), [theirTurn, cutIn]);
  useEffect(() => { onThinking(thinking); return () => onThinking(false); }, [thinking, onThinking]);
  const box = useRef<HTMLDivElement>(null);
  useKeyboardRoom(box);
  // The helplines need the room the keyboard takes.
  const putAway = () => box.current?.querySelector("input")?.blur();
  useEffect(() => { if (care) putAway(); }, [care]);
  // Asked once, when they first want to talk. What they were about to do waits for the answer.
  const age = useAge((s) => s.age), [wants, setWants] = useState<"send" | "listen" | null>(null);
  const sent = useRef(-Infinity);
  const ask = async () => {
    const text = draft;
    sent.current = performance.now();
    setDraft("");
    await answer(text);
  };
  const begin = (what: "send" | "listen") => {
    if (age === null) return setWants(what);
    if (what === "send") void ask(); else listen();
  };
  return (
    <>
      {care && <div className="home-care"><Helplines onClose={closeCare} /></div>}
      <div ref={box} className="home-chat">
        <MayIKeep tokenId={tokenId} name={name} />
        {(micNote || scored) && <p className="talk-note" role="status">
          {micNote}{micNote && scored && " "}
          {scored && <a href={SPORTSCORE.href} target="_blank" rel="noopener noreferrer">{SPORTSCORE.words}</a>}
        </p>}
        {!mayTalk ? <SignInToChat name={name} className="fb-button fb-button--light" /> : wants ? <AgeAsk name={name} onSaid={(said) => {
          useAge.getState().say(said);
          setWants(null);
          if (wants === "send") void ask(); else listen();
        }} /> : <form data-mic={talking ? phase : undefined} onSubmit={(e) => { e.preventDefault(); if (draft.trim()) begin("send"); }}>
          <input value={talking ? heard : draft} readOnly={talking} onFocus={wake} onChange={(e) => setDraft(e.target.value)} maxLength={200}
            placeholder={hearing ? "Listening, go ahead" : phase === "opening" ? "One moment" : talking ? (thinking ? `${name} is thinking` : `Tap the mic to cut in`) : `Say something to ${name}`} aria-label={`Say something to ${name}`} />
          {/* The keys keep these two apart: as one button, the press that stops the microphone would also send. */}
          {(draft.trim() && !talking) || !canListen ? (
            <button key="send" type="submit" aria-label="Send" onMouseDown={keep} disabled={!draft.trim() || thinking}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>
            </button>
          ) : (
            <button key="mic" type="button" onMouseDown={keep} onClick={() => { if (performance.now() - sent.current < 700) return; /* a second tap on Send */ putAway(); if (heard) setDraft(heard); if (theirTurn) cutIn(); else if (talking) listen(); else begin("listen"); }} aria-label={theirTurn ? `Talk over ${name}` : talking ? "Turn the microphone off" : `Speak to ${name}`} aria-pressed={talking}><MicIcon /></button>
          )}
        </form>}
      </div>
    </>
  );
}

/** Asked once, the first time one of them would like to write something down. Until there's a yes, nothing is kept. */
function MayIKeep({ tokenId, name }: { tokenId: number; name: string }) {
  const asking = useChatMemory((s) => (s.may === null && s.asking?.id === tokenId ? s.asking : null)), allow = useChatMemory((s) => s.allow);
  // Not in the middle of something hard. It asks once that has passed.
  const gentle = useGentle((s) => s.id === tokenId);
  if (!asking || gentle) return null;
  return (
    <div className="age-ask keep-ask" role="group" aria-labelledby="keep-ask">
      <p id="keep-ask"><b>Can {name} remember this?</b></p>
      <ul>{asking.written.map((w, i) => w.do === "keep" && <li key={i}>{w.text}</li>)}</ul>
      <div><button type="button" onMouseDown={keep} onClick={() => allow(true)}>Yes</button><button type="button" onMouseDown={keep} onClick={() => allow(false)}>No thanks</button></div>
      <small>If you say yes, your Finiboos keep short notes about what you tell them. <Link to="/memory">Read, change or delete them</Link> any time.</small>
    </div>
  );
}

/** One tap, in place of the box. The person may always keep it to themselves. */
function AgeAsk({ name, onSaid }: { name: string; onSaid: (age: Age | "unsaid") => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus({ preventScroll: true }), []); // the box had it, and is gone
  return (
    <div ref={panel} className="age-ask" role="group" aria-labelledby="age-ask" tabIndex={-1}>
      <p id="age-ask"><b>How old are you, roughly?</b> It helps {name} talk to you properly.</p>
      <div>{(Object.keys(AGES) as Age[]).map((a) => <button key={a} type="button" onClick={() => onSaid(a)}>{AGES[a]}</button>)}</div>
      <button type="button" onClick={() => onSaid("unsaid")}>I'd rather not say</button>
    </div>
  );
}
