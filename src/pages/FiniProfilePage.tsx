/** /fini/1207: being with one Finiboo. The whole screen is the place it lives in, the same as in the app: stroke it, feed it by hand,
 *  play ball, talk. Everything there is to know about it is underneath. */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { AboutThem } from "../components/fini/AboutThem";
import { A_TREAT } from "../components/fini/treats";
import { Stitches } from "../components/fini/Stitches";
import { TheirName } from "../components/fini/TheirName";
import { lifeOf } from "../components/fini/life";
import { arrivalOf, settled } from "../components/soul/arrival";
import { PostcardOffer } from "../components/postcard/SendPostcard";
import { Keepsake } from "../components/soul/Keepsake";
import { creditFor, homeTown } from "../lib/homeTown";
import type { Doing, Rally } from "../components/fini/LivingScene";
import { ChatBox, Says, useHello, useOpened } from "../components/home/HomeChat";
import { ArenaErrorBoundary } from "../components/three/ArenaErrorBoundary";
import { MAX_ENERGY, PANTRY_SNACKS, type SnackKind } from "../game/energy";
import { roster } from "../game/run/roster";
import { seasonAt, specialAt } from "../../widget/web/src/seasons";
import { useLinkedMood } from "../hooks/useLinkedMood";
import { useNarrow } from "../hooks/useNarrow";
import { bubbles, readingTime } from "../lib/bubbles";
import { clanColor } from "../lib/clanColor";
import { currentPhase } from "../lib/daylight";
import { guessSpot, partAt } from "../lib/dayparts";
import { useGentle } from "../state/gentle";
import { setVoiceMuted, speakCute, voiceMuted } from "../lib/finiBabble";
import { aboutWeather } from "../lib/weather";
import { NotFoundPage } from "./NotFoundPage";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useEnergy } from "../state/energyStore";
import { remember } from "../state/diaryStore";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import { useFriendship } from "../state/friendshipStore";
import { useHome } from "../state/homeStore";
import { ballPay, ballsLeft } from "../world/ballPay";
import { favouriteFood, feedsLeft } from "../world/home";
import "../styles/finiboo.css";
import "../components/home/home.css";
import "./finiProfile.css";

const LivingScene = lazy(() => import("../components/fini/LivingScene"));

/** What each treat is like. */
const FED: Record<SnackKind, string> = {
  berry: "Good berry. No notes.", acorn: "Crunchy. I kept the hat.", chili: "Hot. Very hot. Can I have another?", chamomile: "I might sit down for a bit.",
  lucky_charm: "I feel lucky. Ask me anything.", honey: "My paws are stuck together. Worth it.", fizzy_pop: "I can hear the bubbles.", picnic: "A picnic. Now you're talking.",
};

export function FiniProfilePage() {
  const tokenId = Number(useParams().tokenId);
  if (!Number.isInteger(tokenId) || tokenId <= 0 || (tokenId > 10_000 && !roster.some((f) => f.tokenId === tokenId))) return <Navigate to="/collection" replace />;
  return <Known key={tokenId} tokenId={tokenId} />;
}

/** Only the ones in the game so far, and any you own. */
function Known({ tokenId }: { tokenId: number }) {
  const ours = useAccount((s) => [...(s.starters ?? []), ...s.bench].includes(tokenId));
  return ours || roster.some((f) => f.tokenId === tokenId) ? <Them tokenId={tokenId} /> : <NotFoundPage what="This Finiboo" />;
}

/** The first look of a morning finds it still in bed. Once a day each, on this device. */
const wokeKey = (id: number) => `fini.woke.${id}`;
const wokenToday = (id: number) => { try { return localStorage.getItem(wokeKey(id)) === new Date().toDateString(); } catch { return true; } };

function Them({ tokenId }: { tokenId: number }) {
  useFiniNames((s) => s.namesByToken); // re-render on rename
  const narrow = useNarrow(), frame = useRef<HTMLElement>(null);
  const fini = roster.find((f) => f.tokenId === tokenId), name = displayFiniName(fini ?? { tokenId, name: `Finiboo ${tokenId}` });
  const { id: accountId, starters, bench } = useAccount();
  const { bestBud, load, choose } = useBestBud();
  useEffect(() => load(accountId), [accountId, load]);
  const mine = !!accountId && [...(starters ?? []), ...bench].includes(tokenId), isBud = mine && bestBud === tokenId;
  const [pickedNow, setPickedNow] = useState(false), [sending, setSending] = useState(false);

  const linked = useLinkedMood(tokenId);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const spot = linked.spot ?? guessSpot(now), year = { season: seasonAt(now, spot.lat), special: specialAt(now) };
  const town = homeTown(mine, linked);
  // `?sky=` shows another time of day, as on the home page.
  const phase = new URLSearchParams(location.search).has("sky") ? currentPhase() : partAt(now, spot);

  const { pantry, energyOf, feed, feedTeam } = useEnergy();
  const loves = favouriteFood(tokenId), left = energyOf(tokenId), full = left >= MAX_ENERGY, closer = useHome((s) => feedsLeft(s.home, tokenId) > 0);
  const treats = useMemo(() => !mine ? [] : (Object.keys(PANTRY_SNACKS) as SnackKind[]).filter((t) => pantry[t])
    .sort((a, b) => Number(b === loves) - Number(a === loves) || pantry[b]! - pantry[a]!), [mine, pantry, loves]);

  const [woken, setWoken] = useState(() => wokenToday(tokenId)), hour = now.getHours();
  // Straight from being given something to care about: wide awake, whatever the hour, and full of it.
  const [fresh] = useState(() => arrivalOf(tokenId));
  useEffect(() => { if (!fresh) return; const t = window.setTimeout(() => speakCute(fresh.words, tokenId, "happy"), 900); return () => { window.clearTimeout(t); settled(); }; }, [fresh, tokenId]);
  const lives = lifeOf(linked, { hour: fresh ? 12 : hour, tired: mine && energyOf(tokenId) === 0, woken });
  const gentle = useGentle((s) => s.id === tokenId);
  const life = gentle && !lives.sleep ? { ...lives, mood: "calm" as const, pose: "waking" as const } : fresh && lives.mood === "calm" ? { ...lives, mood: "happy" as const } : lives;
  const wake = useCallback(() => {
    if (hour < 5 || hour >= 11) return;
    try { localStorage.setItem(wokeKey(tokenId), new Date().toDateString()); } catch { /* blocked */ }
    setWoken(true);
  }, [hour, tokenId]);

  // ---- what it says
  // While its team is playing there is only one thing to talk about. It says so once, not again at every goal.
  const board = life.game?.score, onNow = useRef("");
  if (mine && board && life.game?.kind === "playing") onNow.current ||= board[0] > board[1] ? "Shh. We're winning." : board[0] < board[1] ? "There's still time. There's always still time." : "Shh. It's on.";
  const { hello: usual } = useHello(tokenId, mine && !life.sleep && !fresh), hello = onNow.current || usual, [said, setSaid] = useState<string | null>(null), [thinking, setThinking] = useState(false);
  useOpened(tokenId, mine && !life.sleep && !fresh ? hello : null);
  const hush = useRef<number>(), chatting = useRef(false), [nth, setNth] = useState(0);
  /** For a moment, and out loud. Replies in the chat stay until the next one. */
  const say = useCallback((text: string) => {
    window.clearTimeout(hush.current);
    setSaid(text);
    setNth((n) => n + 1);
    hush.current = window.setTimeout(() => setSaid((s) => (s === text ? "" : s)), bubbles(text).reduce((ms, b) => ms + readingTime(b), 2800));
  }, []);
  const reply = useCallback((text: string) => { chatting.current = true; window.clearTimeout(hush.current); setSaid(text); }, []);
  useEffect(() => () => window.clearTimeout(hush.current), []);
  const opening = fresh?.words ?? (life.sleep ? "" : mine ? hello : "Hello. Have we met?");
  // The bubble hangs in front of the scoreboard, so once you've read it, it makes way.
  const [read, setRead] = useState(""), scored = !!board;
  useEffect(() => {
    if (!scored || !opening) return;
    const t = window.setTimeout(() => setRead(opening), bubbles(opening).reduce((ms, b) => ms + readingTime(b), 2800));
    return () => window.clearTimeout(t);
  }, [scored, opening]);
  const words = said ?? (scored && read === opening ? "" : opening);

  const asleep = useRef(false);
  asleep.current = !!life.sleep;
  useEffect(() => {
    if (!mine) return;
    useFriendship.getState().visit(tokenId);
    const t = window.setTimeout(() => useFriendship.getState().seen(), 3000);
    const found = isBud && !asleep.current && !fresh ? useEnergy.getState().claimBudGift(tokenId) : null;
    const tell = found && window.setTimeout(() => { if (!chatting.current) say(`I found you a treat. ${PANTRY_SNACKS[found].name}. It's in the cupboard.`); }, 7000);
    return () => { window.clearTimeout(t); if (tell) window.clearTimeout(tell); };
  }, [mine, isBud, tokenId, say, fresh]);

  // ---- what you do together
  const [doing, setDoing] = useState<Doing>(""), [rally, setRally] = useState<Rally | null>(null), [quiet, setQuiet] = useState(voiceMuted);
  const start = (what: Doing) => { setRally(null); setSaid(""); setDoing(doing === what ? "" : what); };
  // The icon that started it ends it, and so does Escape. A ball nobody has touched for a while is put away.
  useEffect(() => {
    if (!doing) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setDoing(""); };
    window.addEventListener("keydown", key);
    const t = doing === "play" && (!rally || rally.over) ? window.setTimeout(() => setDoing(""), 20_000) : undefined;
    return () => { window.removeEventListener("keydown", key); window.clearTimeout(t); };
  }, [doing, rally]);
  function give(what: SnackKind) {
    const had = energyOf(tokenId);
    const ate = what === "picnic" ? feedTeam([tokenId, ...(starters ?? []).filter((x) => x !== tokenId)].slice(0, 3)) : !!feed(tokenId, what);
    window.setTimeout(() => say(!ate ? "I'm full. Save it for later?" : what === loves ? `${PANTRY_SNACKS[what].name}. My favourite. You remembered.` : FED[what]), ate ? 2300 : 0);
    if (ate) remember("fed", "", `Was given ${A_TREAT[what]}${had ? "" : " in my hour of need"}. ${what === loves ? "My favourite. Somebody has been paying attention." : "Gone in four seconds. A personal best."}`, [tokenId]);
    return ate;
  }
  const tired = mine && left < 2;
  const played = useCallback((r: Rally) => {
    if (!r.over) return setRally(r);
    const stars = mine && r.hits > 0 ? useFriendship.getState().play(tokenId, r.hits) : 0;
    setRally({ ...r, pay: ballPay({ mine, hits: r.hits, stars, left: ballsLeft(useHome.getState().home) }) });
    if (mine && r.hits > 2) remember("ball", "", `Played ball. ${r.hits} hits${r.isBest ? ", our best ever" : ""}. I meant nearly all of them.`, [tokenId]);
    if (tired) return say(r.isBest && r.score > 5 ? "Our best ever. I'll celebrate lying down." : "That's my last bounce. Have you got a snack?");
    say(r.isBest && r.score > 5 ? "That's our best ever." : r.hits > 9 ? "I need a lie down." : r.hits > 2 ? "Again. Again!" : "Tap it when the ring gets small.");
  }, [mine, tokenId, say, tired]);

  const sky = linked.weather ? aboutWeather(linked.weather).word : "";
  return (
    <div className="home them" style={{ "--fb-theirs": clanColor(fini?.clan) } as CSSProperties}>
      <section ref={frame} className="home-hero them__place" data-doing={doing || undefined} data-ground={life.source === "football" || undefined} data-board={!thinking && life.source === "football" && life.game?.foe ? (Math.max(...bubbles(words).map((b) => b.length), 0) > 64 ? "long" : "short") : undefined} aria-label={`With ${name}`}>
        <ArenaErrorBoundary fallback={null} resetKey={tokenId}>
          <Suspense fallback={null}>
            {!sending && <LivingScene tokenId={tokenId} life={life} land={town} phase={phase} year={year} doing={doing} treats={treats} quiet={quiet} tired={tired} lift={narrow ? 0.04 : 0} frame={frame}
              onStroke={() => { if (mine) useFriendship.getState().cuddle(tokenId); }} onFeed={give} onRally={played}
              onSees={() => say(life.sleep === "morning" ? "Morning. You came." : "Oh. It's you. Hello.")} onUp={wake} />}
          </Suspense>
        </ArenaErrorBoundary>

        <div className="home-says" aria-live="polite">{(!doing || said) && <Says name={name} words={words} thinking={thinking} voice={said ? tokenId : undefined} nth={nth} />}</div>

        {!doing && (
          <div className="home-hero__who">
            <TheirName tokenId={tokenId} name={name} given={fini?.name} mine={mine} />
            {linked.tempC != null && <p className="them__temp"><b>{Math.round(linked.tempC)}°C</b>{sky && ` ${sky.toLowerCase()}`}</p>}
            {mine && <p className="them__fed"><Stitches left={left} />{full ? "Full" : left > 2 ? "Could eat" : left ? "Hungry" : "Worn out. Needs a treat"}</p>}
            {/* Apart from the temperature, what they're linked to is told by the place, the diary and what they say, not by a headline here. */}
            {fresh ? <Keepsake of={fresh} name={name} /> : mine && !linked.linked && <p><Link to={`/meet?link=${tokenId}`}>Link {name} to something you love</Link></p>}
            {mine && !fresh && !life.sleep && <PostcardOffer tokenId={tokenId} name={name} linked={linked} phase={phase} onOpen={setSending} />}
          </div>
        )}

        {doing === "feed" && (
          <div className="them__tip">
            <Stitches left={left} />
            {full && !closer ? <p>{name} is full<small>Keep your treats for later.</small></p>
              : !treats.length ? <p>The cupboard's empty<small><Link to="/pantry">Get treats with your stars</Link>, or win some in a cup.</small></p>
              : <p>{full ? `${name} is full` : `Tap a treat, or drag it to ${name}`}<small>{full ? "A treat now won't add energy, only friendship." : treats.slice(0, 5).map((t) => `${PANTRY_SNACKS[t].name} ${pantry[t]}`).join(", ")}</small></p>}
          </div>
        )}
        {doing === "play" && (
          <div className={`them__score${rally?.over ? " is-over" : ""}`} aria-live="polite">
            <b key={rally?.score ?? 0}>{rally?.score ?? 0}</b>
            <small>{!rally ? "Tap the ball as the ring closes. Flick it for a trick."
              : rally.over ? <>{rally.prize ? `You won the ${rally.prize.toLowerCase()}.` : rally.isBest ? "New best." : `Best ${rally.best}.`} Tap the ball to go again.<span className="them__pay">{rally.pay}</span></>
              : rally.word || `Best ${rally.best}`}</small>
          </div>
        )}

        {/* One favourite at a time. White, so it isn't taken for a star to spend. */}
        {mine && (
          <button type="button" className="them__fav" aria-pressed={isBud} aria-label={isBud ? `${name} is your favourite` : `Make ${name} my favourite`} title={isBud ? "Your favourite" : "Make it my favourite"}
            onClick={() => { if (isBud) return say("Still your favourite. I checked."); choose(accountId!, tokenId); say("Me? Your favourite? I'll need to sit down."); setPickedNow(true); }}>
            <svg viewBox="0 0 24 24" fill={isBud ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="m12 3.200 2.700 5.700 6.200.8-4.600 4.300 1.200 6.200L12 17.200l-5.500 3 1.200-6.200L3.100 9.700l6.200-.8Z" /></svg>
          </button>
        )}

        {pickedNow && isBud && bench.includes(tokenId) && <Link className="them__join" to={`/start?join=${tokenId}`}>Put {name} on the team</Link>}

        {town && <p className="town-credit">{creditFor(town)}</p>}
        {/* The scoreboard is in the picture, so whose scores they are is too. */}
        {linked.football && linked.reading?.credit && <p className="town-credit"><a href={linked.reading.credit.href} target="_blank" rel="noreferrer">{linked.reading.credit.words}</a></p>}

        {/* Small and quiet, on the edge, as in the app. */}
        <div className="them__dock" role="toolbar" aria-label={`Things to do with ${name}`}>
          {mine && <Small label={doing === "feed" ? "Stop feeding" : "Feed"} on={doing === "feed"} onClick={() => start("feed")} d="M12 21C7 19 3.500 14.500 3.500 10.500 3.500 8 5 6.500 7.500 6.600 9.300 6.700 10.800 7.400 12 7.400S14.700 6.700 16.500 6.600C19 6.500 20.500 8 20.500 10.500 20.500 14.500 17 19 12 21ZM12 7C12 5 13 3.500 15 3" />}
          <Small label={doing === "play" ? "Put the ball away" : "Play ball"} on={doing === "play"} onClick={() => start("play")} d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.500 9.500c5.500 2.600 11.500 2.600 17 0M3.500 14.500c5.500-2.600 11.500-2.600 17 0" />
          <Small label={quiet ? "Sound on" : "Sound off"} onClick={() => { setVoiceMuted(!quiet); setQuiet(!quiet); }} d={quiet ? "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM16 9.500l5 5M21 9.500l-5 5" : "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"} />
          <Small label={`About ${name}`} onClick={() => document.getElementById("about")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })} d="M6.500 3h11A1.500 1.500 0 0 1 19 4.500v15a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19.500v-15A1.500 1.500 0 0 1 6.500 3ZM8.500 6.500h7v6h-7ZM8.500 16h7" />
        </div>

        {doing ? null
          : mine ? <ChatBox tokenId={tokenId} name={name} onSaid={reply} onThinking={setThinking} env={{
              place: "at home, in your own little world, with your person right in front of you", weather: sky.toLowerCase(), tempC: linked.tempC, news: linked.headline ?? "",
            }} />
          : <div className="home-chat"><Link className="fb-button fb-button--light" to={starters ? "/collection" : "/"}>{starters ? "See your own collection" : "Open your first pack"}</Link></div>}
      </section>
      {fresh && <div className="them__light" aria-hidden="true" />}
      <AboutThem tokenId={tokenId} fini={fini} name={name} mine={mine} isBud={isBud} linked={linked} />
    </div>
  );
}

function Small({ label, d, on, onClick }: { label: string; d: string; on?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={on} onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
    </button>
  );
}
