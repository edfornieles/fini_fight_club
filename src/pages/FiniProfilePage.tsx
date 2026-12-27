import { useState, useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { useDaily } from "../state/dailyStore";
import { useFriendship } from "../state/friendshipStore";
import { asset } from "../lib/assetUrl";
import { useParams, Link } from "react-router-dom";
import { useFiniRecords, computeFiniPower, tierFor, xpToNextLevel, fmtRestTime } from "../state/finiRecords";
import { fetchOwnedFini } from "../game/wallet/metadata";
import type { OwnedFini } from "../game/wallet/types";
import { useUIStore } from "../state/uiStore";
import { useWalletRoster } from "../hooks/useWalletRoster";
import { useFiniNames } from "../state/finiNamesStore";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useEnergy } from "../state/energyStore";
import { MAX_ENERGY, PANTRY_SNACKS, formatWait, msToNext } from "../game/energy";
import { CUTE_MODE } from "../config/cuteMode";
import { familyLabel, familyEmoji, familyColor } from "../lib/familyTheme";
import { MoodSourcePicker } from "../components/MoodSourcePicker";
import { useLinkedMood } from "../hooks/useLinkedMood";
import { Fini3DPreview } from "../components/Fini3DPreview";
import { clipHasScene } from "../components/three/FiniProps";
import type { FiniToyAction } from "../components/three/FiniToys";
import { CATCH_THROW, EAT, clipActivityLabel, moodClipPool } from "../lib/finiAssets";
import { FiniDiary } from "../components/FiniDiary";
import { DailyPanel } from "../components/DailyPanel";
import { BudDiary } from "../components/BudDiary";
import { FriendMeter } from "../components/FriendMeter";
import { TalkToBud } from "../components/TalkToBud";
import { roster as ALL_FINIS } from "../game/run/roster";
import type { PlayHandlers } from "../components/three/FiniPlayItems";
const TRAY = [
  { kind: "strawberry", icon: "🍓", label: "Strawberry" },
  { kind: "cookie", icon: "🍪", label: "Cookie" },
  { kind: "ball", icon: "⚽️", label: "Ball" },
] as const;
import "./finiProfile.css";

const S = { fontFamily: "'Nunito', system-ui, sans-serif" };

const FAMILY_INFO: Record<string, { name: string; color: string; emoji: string }> = {
  BTC:  { name: "Bitcoin",   color: "#f7931a", emoji: "👑" },
  ETH:  { name: "Ethereum",  color: "#627eea", emoji: "🔮" },
  SOL:  { name: "Solana",    color: "#9945ff", emoji: "⚡" },
  DOGE: { name: "Dogecoin",  color: "#c3a634", emoji: "🐕" },
  LINK: { name: "Chainlink", color: "#2a5ada", emoji: "🔗" },
  UNI:  { name: "Uniswap",   color: "#ff007a", emoji: "🦄" },
  AVAX: { name: "Avalanche", color: "#e84142", emoji: "🏔" },
  BNB:  { name: "BNB",       color: "#f3ba2f", emoji: "⭕" },
  MATIC:{ name: "Polygon",   color: "#8247e5", emoji: "🔷" },
  XTZ:  { name: "Tezos",     color: "#a6e000", emoji: "🧊" },
};

const CONTRACT_ADDR = "0x5a0121a0a21232ec0d024dab9017314509026480"; // real Finiliar contract

function slugify(s: string) { return s.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""); }

export function FiniProfilePage() {
  const { tokenId: idStr } = useParams<{ tokenId: string }>();
  const tokenId = parseInt(idStr ?? "0", 10);
  const record = useFiniRecords(s => s.records[tokenId]) ?? {
    tokenId, wins: 0, losses: 0, draws: 0, xp: 0, level: 1,
    lastBattleAt: null, restingUntil: null, traitsEarned: [],
  };
  const isResting = useFiniRecords(s => s.isResting(tokenId));
  const restMs    = useFiniRecords(s => s.restingMsLeft(tokenId));

  // Data-linked mood (the companion layer). Unlinked Finis idle happily.
  const linkedMood = useLinkedMood(tokenId);

  // Nickname — only the owner can set one; it replaces the number in Fight Club.
  // Ownership is checked against the SAME canonical source Fight Club uses
  // (/data/ownership.json → tokenOwners), so any Fini in your Fight Club roster
  // is nameable here. Falls back to the on-chain roster provider.
  const { walletAddress } = useUIStore();
  const { roster } = useWalletRoster(walletAddress);
  const [ownsSnapshot, setOwnsSnapshot] = useState(false);
  useEffect(() => {
    if (!walletAddress) { setOwnsSnapshot(false); return; }
    let on = true;
    fetch("/data/ownership.json")
      .then(r => r.json())
      .then((own: { tokenOwners?: Record<string, string> }) => {
        if (!on) return;
        const owner = own.tokenOwners?.[String(tokenId)];
        setOwnsSnapshot(!!owner && owner.toLowerCase() === walletAddress.toLowerCase());
      })
      .catch(() => { if (on) setOwnsSnapshot(false); });
    return () => { on = false; };
  }, [walletAddress, tokenId]);
  const owns = ownsSnapshot || !!roster?.some(f => Number(f.tokenId) === tokenId);
  const starters = useAccount((s) => s.starters);
  const canEdit = owns || (CUTE_MODE && (!starters || starters.includes(tokenId)));
  const accountId = useAccount((s) => s.id);
  const { bestBud, load: loadBud, choose: chooseBud } = useBestBud();
  useEffect(() => loadBud(accountId), [accountId, loadBud]);
  const onMyTeam = !!accountId && !!starters?.includes(tokenId);
  const isMyBud = onMyTeam && bestBud === tokenId;
  const energyState = useEnergy();
  const myEnergy = energyState.energyOf(tokenId);
  const [budGift, setBudGift] = useState<string | null>(null);
  useEffect(() => {
    if (!isMyBud) return;
    useDaily.getState().bump("bud");
    useFriendship.getState().visit(tokenId);
    const got = useEnergy.getState().claimBudGift(tokenId);
    if (got) setBudGift(`${PANTRY_SNACKS[got].icon} Your best bud found a ${PANTRY_SNACKS[got].name.toLowerCase()} for the pantry today!`);
  }, [isMyBud, tokenId]);
  const nickname = useFiniNames(s => s.namesByToken[String(tokenId)] ?? "");
  const setName  = useFiniNames(s => s.setName);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [showDataEditor, setShowDataEditor] = useState(false);
  const [clipIdx, setClipIdx] = useState(0);
  // Direct LUCA-style physical interactions: pick up / drag, tickle, tap.
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [interaction, setInteraction] = useState<{ clip: string; label: string; mood: "happy" | null } | null>(null);
  // Earning mood lift through real interaction (tap +1, lift +2, tickle +3, ball/snack +2).
  const [joyPoints, setJoyPoints] = useState(0);
  const [toy, setToy] = useState<FiniToyAction | null>(null);
  const toySeq = useRef(0);
  const pointerStart = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const tickleRef = useRef<{ lastX: number; lastDir: number; flips: number; lastAt: number }>({
    lastX: 0, lastDir: 0, flips: 0, lastAt: 0,
  });
  const interactTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function addJoy(amount: number) {
    setJoyPoints((p) => Math.min(6, p + amount));
  }

  function triggerReaction(clip: string, label: string, happyMs = 0, joy = 0) {
    if (joy > 0) addJoy(joy);
    if (interactTimer.current) clearTimeout(interactTimer.current);
    setInteraction({ clip, label, mood: happyMs > 0 ? "happy" : null });
    interactTimer.current = setTimeout(() => setInteraction(null), happyMs || 3200);
  }

  const ballBusyUntil = useRef(0);
  const [ballAway, setBallAway] = useState(false);
  const playStart = useRef<PlayHandlers["startRef"]["current"]>(null);
  const playHandlers = {
    ballAway,
    startRef: playStart,
    onThrow: (from: [number, number, number]) => throwToy("ball", from),
    onFeed: (kind: "strawberry" | "cookie") => {
      const gained = onMyTeam ? useEnergy.getState().feed(tokenId, kind) : 0;
      const yum = kind === "cookie" ? "Crunch crunch — cookie!" : "Mmm, a juicy strawberry!";
      triggerReaction(EAT.clip, gained > 0 ? `${yum} +${gained} ⚡` : yum, Math.round(EAT.length * 1000) - 60, 2);
    },
  };
  function throwToy(kind: "ball" | "snack", from?: [number, number, number]) {
    // One catch at a time: a re-throw mid-catch would restart the ball but not
    // the (same-named) body clip, so they'd fall out of sync.
    if (kind === "ball") {
      if (performance.now() < ballBusyUntil.current) return;
      ballBusyUntil.current = performance.now() + CATCH_THROW.length * 1000 + 150;
      setBallAway(true);
      setTimeout(() => setBallAway(false), CATCH_THROW.length * 1000 + 300);
    }
    toySeq.current += 1;
    setToy({ kind, seq: toySeq.current, from });
    if (kind === "ball") {
      triggerReaction(CATCH_THROW.clip, "Got it! Catch it back!", Math.round(CATCH_THROW.length * 1000) - 60, 2);
    } else {
      triggerReaction("fin_superhappy_jumpwave", "Nom nom — yummy snack!", 3800, 2);
    }
  }

  // Gently let earned mood fade back toward real-world data if left idle.
  useEffect(() => {
    if (joyPoints <= 0) return;
    const id = setTimeout(() => setJoyPoints((p) => Math.max(0, p - 1)), 25000);
    return () => clearTimeout(id);
  }, [joyPoints]);

  useEffect(() => () => { if (interactTimer.current) clearTimeout(interactTimer.current); }, []);

  function onCreatureDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (isResting) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerStart.current = { x: e.clientX, y: e.clientY, moved: false };
    setIsDragging(true);
  }

  function onCreatureMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (isResting) return;
    const now = Date.now();
    // Rapid left/right rubbing across the creature = tickle!
    if (!isDragging) {
      const t = tickleRef.current;
      const dx = e.clientX - t.lastX;
      if (Math.abs(dx) > 10) {
        const dir = dx > 0 ? 1 : -1;
        if (now - t.lastAt > 700) t.flips = 0;
        if (t.lastDir !== 0 && dir !== t.lastDir) t.flips++;
        t.lastDir = dir;
        t.lastX = e.clientX;
        t.lastAt = now;
        if (t.flips >= 3) {
          t.flips = 0;
          triggerReaction("fin_superhappy_jumpwave", "Heehee — tickles!", 4800, 3);
        }
      }
      return;
    }
    const start = pointerStart.current;
    if (!start) return;
    const dx = Math.max(-130, Math.min(130, e.clientX - start.x));
    const dy = Math.max(-140, Math.min(24, e.clientY - start.y));
    if (Math.hypot(dx, dy) > 10 && !start.moved) {
      start.moved = true;
      setInteraction({ clip: "fin_happy_flying", label: "Wheee! Put me down gently", mood: "happy" });
    }
    setDragOffset({ x: dx, y: dy });
  }

  function onCreatureUp() {
    if (!isDragging) return;
    const start = pointerStart.current;
    pointerStart.current = null;
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });
    if (start?.moved) {
      triggerReaction("fin_happy_jumpwave", "Boing! Soft landing", 3200, 2);
    } else {
      triggerReaction("fin_hugesurprise", "Oh! Hi there", 2800, 1);
    }
  }

  // Cycle naturally across multiple mood clips so the Fini feels like it's
  // genuinely living in its space rather than looping a single animation.
  // Real mood progression: enough interaction lifts sad/sick → neutral (3+) → happy (6).
  const baseMood = linkedMood.mood;
  const liftedMood =
    joyPoints >= 6
      ? "happy"
      : joyPoints >= 3 && (baseMood === "sad" || baseMood === "sick" || baseMood === "angry")
        ? "neutral"
        : joyPoints >= 3 && baseMood === "neutral"
          ? "happy"
          : baseMood;
  const shownMood = interaction?.mood ?? liftedMood;
  const localHour = new Date().getHours();
  const timePeriod =
    localHour >= 6 && localHour < 10
      ? "morning"
      : localHour >= 10 && localHour < 17
        ? "day"
        : localHour >= 17 && localHour < 20
          ? "dusk"
          : "night";
  const weatherText = (linkedMood.headline ?? "").toLowerCase();
  const weatherKind: "clear" | "cloudy" | "rain" | "snow" | "storm" =
    /thunder|storm/.test(weatherText)
      ? "storm"
      : /snow|sleet|blizzard/.test(weatherText)
        ? "snow"
        : /rain|drizzle|shower/.test(weatherText)
          ? "rain"
          : /cloud|overcast|fog|mist|haze/.test(weatherText)
            ? "cloudy"
            : "clear";
  const clipMood = (shownMood === "angry" ? "sad" : shownMood) as "happy" | "neutral" | "sad" | "sick";
  const clipPool = moodClipPool(clipMood, false);
  useEffect(() => {
    setClipIdx(tokenId % clipPool.length);
  }, [clipMood, tokenId, clipPool.length]);
  useEffect(() => {
    if (clipPool.length <= 1 || interaction || isDragging) return;
    // Irregular dwell (9–14s) avoids feeling metronomic.
    const ms = 9000 + Math.floor(Math.random() * 5000);
    const id = setTimeout(() => setClipIdx((i) => (i + 1) % clipPool.length), ms);
    return () => clearTimeout(id);
  }, [clipIdx, clipPool.length, interaction, isDragging]);
  const activeClip = interaction?.clip ?? clipPool[clipIdx % clipPool.length];
  const liftScale = Math.max(0.45, 1 + dragOffset.y / 180);

  // Real metadata from the public Finiliar API (family/clan), not a mock map.
  const [live, setLive] = useState<OwnedFini | null>(null);
  useEffect(() => {
    let on = true;
    if (Number.isInteger(tokenId) && tokenId > 0) {
      fetchOwnedFini(tokenId).then(f => { if (on) setLive(f); }).catch(() => {});
    }
    return () => { on = false; };
  }, [tokenId]);

  // Invalid tokenId (e.g. /fini/abc → NaN) — bail with a friendly not-found.
  // CRITICAL: this return is AFTER every hook above; moving it earlier would
  // change the hook count between renders and reintroduce React error #310.
  if (!Number.isInteger(tokenId) || tokenId <= 0) {
    return (
      <div style={{ ...S, minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, background: "#f8f9fa" }}>
        <div style={{ fontSize: 48 }}>🔍</div>
        <div style={{ fontSize: 20, fontWeight: 800, color: "#111" }}>Finiboo not found</div>
        <div style={{ fontSize: 14, color: "#888" }}>That token ID isn't valid.</div>
        <Link to="/" style={{ marginTop: 8, fontSize: 14, color: "#f472b6", fontWeight: 700, textDecoration: "none" }}>← Back home</Link>
      </div>
    );
  }

  // Real family/clan from the metadata API; neutral placeholders until it loads.
  const famCode = live?.traits.family ?? "";
  const clanName = live?.traits.clan ?? "";
  const family = CUTE_MODE
    ? { name: familyLabel(famCode), color: familyColor(famCode, "#888"), emoji: familyEmoji(famCode) || "✨" }
    : (FAMILY_INFO[famCode] ?? { name: famCode || "Finiboo", color: "#888", emoji: "🪙" });
  const power = computeFiniPower(record);
  const tier = tierFor(power);
  const xpInfo = xpToNextLevel(record.xp);
  const totalBattles = record.wins + record.losses + record.draws;
  const winRate = totalBattles > 0 ? Math.round((record.wins / totalBattles) * 100) : 0;
  const openseaUrl = `https://opensea.io/assets/ethereum/${CONTRACT_ADDR}/${tokenId}`;
  const etherscanUrl = `https://etherscan.io/token/${CONTRACT_ADDR}?a=${tokenId}`;

  return (
    <div style={{ ...S, background: "#f8f9fa", minHeight: "100vh" }}>
      {/* Living atmospheric habitat inspired by LUCA — luminous, minimal, data-responsive */}
      <section className="fini-habitat" data-mood={shownMood} data-time={timePeriod} data-weather={weatherKind} data-scene={clipHasScene(activeClip) ? "1" : undefined}>
        <div className="hab-stars" aria-hidden="true" />
        <div className="hab-celestial" aria-hidden="true" />
        <div className="hab-clouds" aria-hidden="true" />
        <div className="hab-aurora" aria-hidden="true" />
        <div className="hab-orbit" aria-hidden="true" />
        <div className="hab-rain" aria-hidden="true" />
        <div className="hab-snow" aria-hidden="true" />
        <div className="hab-horizon" aria-hidden="true" />

        <div className="hab-inner">
          <div className="hab-topbar">
            <Link to={CUTE_MODE ? "/start" : "/fight-club"} className="hab-back">
              {CUTE_MODE ? "← My Guys" : "← Back to your Fight Club team"}
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {linkedMood.tempC != null && (
                <div className="hab-power" aria-label={`Temperature ${linkedMood.tempC} degrees Celsius`}>
                  <span style={{ fontSize: 18, fontWeight: 900 }}>{linkedMood.tempC}°C</span>
                </div>
              )}
              <div className="hab-power">
                <span style={{ fontSize: 10, fontWeight: 800, opacity: 0.68, textTransform: "uppercase", letterSpacing: "0.07em" }}>Power</span>
                <span style={{ fontSize: 18, fontWeight: 900 }}>{power.toLocaleString()}</span>
                <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 9px", borderRadius: 100, background: tier.color + "30", color: tier.color }}>
                  {tier.name}
                </span>
              </div>
            </div>
          </div>

          <div className="hab-main">
            {/* Interactive 3D creature centered in the habitat — tap, tickle, or lift */}
            <div
              className={`hab-creature${isDragging ? " is-dragging" : ""}`}
              onPointerDown={onCreatureDown}
              onPointerMove={onCreatureMove}
              onPointerUp={onCreatureUp}
              onPointerCancel={onCreatureUp}
            >
              <div className="hab-ripple" aria-hidden="true" />
              <div className="hab-ripple hab-ripple--2" aria-hidden="true" />
              <div
                className="hab-shadow"
                aria-hidden="true"
                style={{
                  transform: `translate(calc(-50% + ${dragOffset.x * 0.6}px), 50%) scale(${liftScale})`,
                  opacity: Math.max(0.2, liftScale),
                }}
              />
              {isResting ? (
                <img src={asset(`/clan-art/${slugify(clanName)}.gif`)} alt={clanName} style={{ height: 210, width: "auto", objectFit: "contain", filter: "grayscale(0.5)", marginBottom: 24, position: "relative", zIndex: 2 }} onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
              ) : (
                <div
                  className="hab-actor"
                  style={{
                    transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.06}deg)`,
                  }}
                >
                  <Fini3DPreview
                    tokenId={tokenId}
                    clip={activeClip}
                    // The catch is choreographed against the ball's flight, so
                    // it must not be sped up by the mood's playback speed.
                    timeScale={activeClip === CATCH_THROW.clip || activeClip === EAT.clip ? 1 : undefined}
                    mood={shownMood}
                    interactive={false}
                    aura={linkedMood.linked || !!interaction}
                    toy={toy}
                    play={playHandlers}
                    fallback={<img src={asset(`/clan-art/${slugify(clanName)}.gif`)} alt={clanName} style={{ position: "absolute", inset: 0, margin: "auto", height: 190, width: "auto", objectFit: "contain" }} onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />}
                  />
                </div>
              )}
              {isResting && (
                <div style={{ position: "absolute", inset: 0, zIndex: 3, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ background: "rgba(255,255,255,0.85)", borderRadius: 20, padding: "8px 16px", textAlign: "center" }}>
                    <div style={{ fontSize: 22 }}>💤</div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "#555" }}>Resting · {fmtRestTime(restMs)}</div>
                  </div>
                </div>
              )}
            </div>

            {/* Compact spacer keeps the habitat clean and lets Bob breathe */}
          </div>
        </div>
        <div className="hab-corner-right">
          {!isResting && (
            <>
            </>
          )}
          <div className="hab-lvl">LVL {record.level}</div>
        </div>
        {!isResting && (
          <div className="hab-whisper" aria-live="polite">
            <span>{interaction?.label ?? `${clipActivityLabel(activeClip)} · tap, tickle, or lift`}</span>
            {baseMood !== "happy" && (
              <span className="hab-joy" title="Interact to cheer them up">
                <i style={{ width: `${Math.round((joyPoints / 6) * 100)}%` }} />
              </span>
            )}
            {clipPool.length > 1 && !interaction && (
              <button
                type="button"
                title="Try another moment"
                aria-label="Try another moment"
                onClick={() => setClipIdx((i) => (i + 1) % clipPool.length)}
              >
                ↻
              </button>
            )}
          </div>
        )}
      {onMyTeam && (
        <div className="hab-talk">
          <TalkToBud tokenId={tokenId} name={nickname || ALL_FINIS.find((r) => r.tokenId === tokenId)?.name || "your Finiboo"} stage=".hab-creature" env={{ place: isResting ? "resting in your habitat after a big battle" : "in your own habitat, a little world with sky, sun or moon, and floating hearts", weather: weatherKind === "clear" ? (timePeriod === "night" ? "clear night with stars" : "clear and sunny") : weatherKind, tempC: linkedMood.tempC ?? null, news: linkedMood.linked ? linkedMood.headline ?? "" : "" }} />
        </div>
      )}

      </section>
      {!isResting && (
        <div className="hab-tray" role="toolbar" aria-label="Treats and toys">
          <span className="hab-tray__hint">Grab one and drag it to {CUTE_MODE ? "your Finiboo" : "them"}: feed treats to their mouth, flick the ball to throw</span>
          {onMyTeam && (
            <span className={`hab-energy${myEnergy === 0 ? " is-tired" : ""}`} title="Energy: each cup costs 1 ⚡. Snacks refill it.">
              {"⚡".repeat(myEnergy)}<i>{"⚡".repeat(MAX_ENERGY - myEnergy)}</i>
              <small>
                {myEnergy === 0
                  ? `💤 Napping · wakes in ${formatWait(msToNext(energyState.energy[tokenId], Date.now()))}`
                  : myEnergy < MAX_ENERGY
                    ? `+1 in ${formatWait(msToNext(energyState.energy[tokenId], Date.now()))}`
                    : "Full of beans"}
              </small>
            </span>
          )}
          {TRAY.map((t) => {
            const left = t.kind === "ball" || !onMyTeam ? null : energyState.pantry[t.kind] ?? 0;
            const empty = left === 0;
            return (
              <button
                key={t.kind}
                type="button"
                className={`hab-tray__item${empty ? " is-empty" : ""}`}
                aria-label={left === null ? t.label : `${t.label}, ${left} left`}
                title={empty ? `No ${t.label.toLowerCase()}s left. Win battles or open packs for more!` : t.kind === "ball" ? t.label : `${t.label}: +${PANTRY_SNACKS[t.kind].energy} ⚡`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (empty) return;
                  playStart.current?.(t.kind, e.clientX, e.clientY);
                }}
              >
                <span aria-hidden="true">{t.icon}</span>
                <small>{t.label}</small>
                {left !== null && <em className="hab-tray__count">×{left}</em>}
              </button>
            );
          })}
          {budGift && <span className="hab-gift">{budGift}</span>}
        </div>
      )}

      {/* Identity strip directly below the habitat */}
      <div className="fini-id-band">
        <div className="fini-id-inner">
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
              {canEdit && editingName ? (
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <input
                    autoFocus
                    value={draftName}
                    maxLength={24}
                    onChange={e => setDraftName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter") { setName(tokenId, draftName); setEditingName(false); }
                      if (e.key === "Escape") setEditingName(false);
                    }}
                    placeholder={`Finiboo #${tokenId}`}
                    style={{ padding: "8px 12px", borderRadius: 12, border: "1.5px solid #f0c8dc", fontSize: 18, fontWeight: 800, fontFamily: "inherit", outline: "none", width: 220 }}
                  />
                  <button onClick={() => { setName(tokenId, draftName); setEditingName(false); }}
                    style={{ padding: "9px 16px", borderRadius: 999, border: "none", background: "#111", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>Save</button>
                  <button onClick={() => setEditingName(false)}
                    style={{ padding: "9px 14px", borderRadius: 999, border: "1.5px solid #e5e7eb", background: "#fff", color: "#666", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>Cancel</button>
                </div>
              ) : (
                <>
                  <h1 style={{ fontSize: "clamp(28px, 3.6vw, 36px)", fontWeight: 900, color: "#111", margin: 0, lineHeight: 1.05 }}>
                    {nickname || `Finiboo #${tokenId}`}
                  </h1>
                  <span style={{ fontSize: 13, fontWeight: 700, padding: "4px 12px", borderRadius: 100, background: family.color + "1e", color: family.color }}>
                    {family.emoji} {CUTE_MODE ? (famCode ? familyLabel(famCode) : "…") : (famCode || "…")}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => { setDraftName(nickname); setEditingName(true); }}
                      style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 11px", borderRadius: 999, border: "1.5px solid #ece3e8", background: "#fff", color: "#6e5a65", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                    >✏️ Rename</button>
                  )}
                  {isMyBud ? (
                    <span title="Your true Finiboo. Can't be lost, traded or put up in a duel."
                      style={{ fontSize: 12, fontWeight: 800, padding: "5px 11px", borderRadius: 999, background: "#ffe58a", border: "1.5px solid #f5c542", color: "#5a4300" }}>
                      💛 Best bud
                    </span>
                  ) : onMyTeam && (
                    <button
                      type="button"
                      onClick={() => accountId && chooseBud(accountId, tokenId)}
                      style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 11px", borderRadius: 999, border: "1.5px solid #f5c542", background: "#fff", color: "#6e5a00", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                    >💛 Make best bud</button>
                  )}
                </>
              )}
            </div>
            <div style={{ fontSize: 14, color: "#6b7280", marginTop: 6, fontWeight: 600 }}>
              {nickname ? `#${tokenId} · ` : ""}{clanName ? `${clanName} · ` : ""}{family.name} family
            </div>
            {linkedMood.linked && linkedMood.headline && (
              <div style={{ fontSize: 14, marginTop: 6, fontWeight: 700, color: "#2d1f28" }}>
                {linkedMood.headline}
              </div>
            )}
            {record.traitsEarned.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                {record.traitsEarned.map(t => (
                  <span key={t} style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: "#fdf0f7", color: "#be185d" }}>✦ {t}</span>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Link to={`/widget/${tokenId}`} style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              fontSize: 13, fontWeight: 800, color: "#be185d", textDecoration: "none",
              padding: "8px 16px", borderRadius: 999,
              background: "#fdf2f8", border: "1.5px solid #f4cfe3",
            }}>
              Open widget ↗
            </Link>
            {(owns || CUTE_MODE) && (
              <button
                type="button"
                onClick={() => setShowDataEditor((v) => !v)}
                style={{
                  fontSize: 12.5, fontWeight: 700, color: "#6b7280",
                  padding: "8px 14px", borderRadius: 999,
                  background: "#fff", border: "1.5px solid #e5e7eb", cursor: "pointer",
                }}
              >
                {showDataEditor ? "Done editing" : "Change data"}
              </button>
            )}
          </div>
        </div>
        {showDataEditor && (owns || CUTE_MODE) && (
          <div className="fini-data-drawer">
            <MoodSourcePicker tokenId={tokenId} />
          </div>
        )}
      </div>

      {/* Body */}
      <div className="fini-body">

        {/* Left column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {isMyBud && (
            <div className="bud-own">
              <FriendMeter tokenId={tokenId} name={nickname || `Finiboo #${tokenId}`} />
              <DailyPanel budId={tokenId} />
              <BudDiary budId={tokenId} />
            </div>
          )}
          <FiniDiary name={nickname || `Finiboo #${tokenId}`} linked={linkedMood} />
          <Card title="Battle Record" subtitle="Lifetime stats for this Finiboo">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 14 }}>
              <Stat label="Wins"   value={record.wins}    color="#16a34a" />
              <Stat label="Losses" value={record.losses}  color="#dc2626" />
              <Stat label="Draws"  value={record.draws}   color="#888" />
            </div>
            <div style={{ background: "#f9fafb", borderRadius: 12, padding: "12px 14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#666", marginBottom: 6 }}>
                <span>Win rate</span><span style={{ fontWeight: 800, color: "#111" }}>{winRate}%</span>
              </div>
              <div style={{ height: 8, borderRadius: 100, background: "#e5e7eb", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${winRate}%`, background: "linear-gradient(90deg, #22c55e, #16a34a)" }} />
              </div>
              <div style={{ fontSize: 11, color: "#888", marginTop: 8 }}>{totalBattles} total battles</div>
            </div>
          </Card>

        </div>

        {/* Right column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Card title="Experience" subtitle={`Level ${record.level} · ${record.xp.toLocaleString()} XP total`}>
            <div style={{ background: "linear-gradient(135deg, #fef3c7, #fde68a)", borderRadius: 12, padding: "16px 18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#854d0e", fontWeight: 700, marginBottom: 8 }}>
                <span>Level {record.level}</span>
                <span>{xpInfo.current} / {xpInfo.needed} XP</span>
              </div>
              <div style={{ height: 10, borderRadius: 100, background: "rgba(133,77,14,0.2)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${xpInfo.pct}%`, background: "linear-gradient(90deg, #f59e0b, #d97706)", borderRadius: 100 }} />
              </div>
              <div style={{ fontSize: 11, color: "#854d0e", marginTop: 6, fontWeight: 600 }}>
                {xpInfo.needed - xpInfo.current} XP to Level {record.level + 1}
              </div>
            </div>
            <div style={{ fontSize: 11, color: "#888", lineHeight: 1.6, marginTop: 10 }}>
              XP is earned through battle: <strong>+30</strong> for a win, <strong>+12</strong> for a draw, <strong>+6</strong> for a loss. <strong>Combat stats grow +6% per level</strong> — a levelled Finiboo hits harder and tanks more — and higher levels shorten rest cooldowns.{CUTE_MODE ? " Your Finiboo keeps everything it learns, forever." : <> <strong>XP follows the NFT</strong> through every sale.</>}
            </div>
          </Card>
          {/* On-chain marketplace links — crypto build only. */}
          {!CUTE_MODE && (
            <Card title="External Links" subtitle="Full transfer history & traits live on-chain">
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <ExtLink href={openseaUrl}  icon="🌊" label="View on OpenSea"        sub="Marketplace listing & traits" />
                <ExtLink href={etherscanUrl} icon="⛓" label="View on Etherscan"      sub="Transaction history" />
                <ExtLink href={`https://looksrare.org/collections/${CONTRACT_ADDR}/${tokenId}`} icon="👁" label="View on LooksRare" sub="Alternative marketplace" />
              </div>
              <div style={{ fontSize: 10, color: "#bbb", marginTop: 12, fontFamily: "monospace", wordBreak: "break-all", padding: "8px 10px", background: "#f9fafb", borderRadius: 8 }}>
                Contract: {CONTRACT_ADDR}<br />Token ID: {tokenId}
              </div>
            </Card>
          )}

          <Card title="Rest Cooldown" subtitle="When this Finiboo can battle next">
            {isResting ? (
              <div style={{ background: "linear-gradient(135deg, #dbeafe, #bfdbfe)", borderRadius: 12, padding: "16px 18px", textAlign: "center" }}>
                <div style={{ fontSize: 24, marginBottom: 6 }}>💤</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#1e40af" }}>Resting</div>
                <div style={{ fontSize: 20, fontWeight: 900, color: "#111", marginTop: 4, fontFamily: "monospace" }}>{fmtRestTime(restMs)}</div>
                <div style={{ fontSize: 11, color: "#1e40af", marginTop: 8, fontWeight: 600 }}>
                  Only losing Finiboos rest. Winners stay fresh and can battle again immediately.
                </div>
              </div>
            ) : (
              <div style={{ background: "#dcfce7", borderRadius: 12, padding: "16px 18px", textAlign: "center" }}>
                <div style={{ fontSize: 24, marginBottom: 6 }}>⚔️</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#15803d" }}>Ready for battle</div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "#fff", borderRadius: 20, border: "1.5px solid #f0f0f0", padding: "22px 24px" }}>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: "#111" }}>{title}</div>
        {subtitle && <div style={{ fontSize: 12, color: "#aaa", marginTop: 2 }}>{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ background: "#f9fafb", borderRadius: 12, padding: "12px", textAlign: "center" }}>
      <div style={{ fontSize: 10, color: "#aaa", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 900, color, marginTop: 2 }}>{value}</div>
    </div>
  );
}

function ExtLink({ href, icon, label, sub }: { href: string; icon: string; label: string; sub: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" style={{
      display: "flex", alignItems: "center", gap: 12,
      padding: "12px 14px", borderRadius: 12,
      background: "#f9fafb", border: "1.5px solid transparent",
      textDecoration: "none", transition: "all 0.12s",
    }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#fdf0f7"; (e.currentTarget as HTMLElement).style.borderColor = "#f472b6"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "#f9fafb"; (e.currentTarget as HTMLElement).style.borderColor = "transparent"; }}
    >
      <span style={{ fontSize: 22 }}>{icon}</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#111" }}>{label}</div>
        <div style={{ fontSize: 11, color: "#888" }}>{sub}</div>
      </div>
      <span style={{ color: "#bbb" }}>↗</span>
    </a>
  );
}
