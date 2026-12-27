import { createPortal } from "react-dom";
import { BannerPicker } from "../components/TeamBanner";
import {useTradeMat} from "../state/tradeMat";
import { useEnergy } from "../state/energyStore";
import { PANTRY_SNACKS, drawSnacks, energyNow, MAX_ENERGY, type SnackKind } from "../game/energy";
import { SuggestInput } from "../components/SuggestInput";
import { FiniTile } from "../components/FiniTile";
import "./trade.css";
import { useBestBud } from "../state/bestBud";
/** Onboarding: sign in, rip open a 10-Fini booster pack, pick your official three, name them. */
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { roster, type Fini } from "../game/run/roster";
import { ROLE_META } from "../game/familyRoles";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { packLuckSummary, rarityForFini } from "../lib/packRarity";
import { MOOD_SOURCES, moodSourceById } from "../lib/moodSources";
import { useAccount, PICKS } from "../state/accountStore";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import { useMoodLinks, type MoodLink } from "../state/moodLinkStore";
import { readTeamSummary, useTeamStore } from "../state/teamStore";
import { TeamChronicle } from "../components/TeamChronicle";
import "./start.css";

const byId = new Map<number, Fini>(roster.map((f) => [f.tokenId, f]));
/** Snacks found in the starter pack, shown on the naming step. */
let packSnacks: SnackKind[] = [];
const finis = (ids: number[]) => ids.map((id) => byId.get(id)!);
// Shown on the teaser board before anyone signs up: position → Fini.

// One shared 3D canvas draws every tile, loaded apart from the landing bundle.
const PortraitCanvas = lazy(() =>
  import("../components/three/RunPortraits").then((m) => ({ default: m.PortraitCanvas })),
);
const Portrait = lazy(() => import("../components/three/RunPortraits").then((m) => ({ default: m.Portrait })));
const TeamRoom3D = lazy(() => import("../components/three/TeamRoom3D"));

function Tile({
  f,
  dance,
  picked,
  showRarity,
}: {
  f: Fini;
  dance?: boolean;
  picked?: boolean;
  showRarity?: boolean;
}) {
  const rarity = rarityForFini(f);
  return (
    <span className="starter-art" style={{ "--family": CUTE_FAMILY[f.family].color } as CSSProperties}>
      <Suspense fallback={null}>
        <Portrait f={f} dance={dance} />
      </Suspense>
      {picked && <i aria-hidden="true">✓</i>}
      {showRarity && rarity.stars >= 2 && (
        <span className="rarity-pill" style={{ background: rarity.bg, color: rarity.fg }}>
          {rarity.emoji} {rarity.label}
        </span>
      )}
    </span>
  );
}

export function StartPage() {
  const {unread,linked}=useTradeMat();
  const { id, email, starters, playOnThisDevice } = useAccount();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [naming, setNaming] = useState(false);
  const [linking, setLinking] = useState(false);

  // `/start?pack=1` lets anyone jump straight into a guest booster pack for testing.
  useEffect(() => {
    if (params.get("pack") === "1" && !id) {
      playOnThisDevice();
      const next = new URLSearchParams(params);
      next.delete("pack");
      setParams(next, { replace: true });
    }
  }, [params, id, playOnThisDevice, setParams]);

  // `/start?login=1` (the menu's Log in button) opens the sign-in box over any step.
  function showSignIn(open: boolean) {
    const next = new URLSearchParams(params);
    if (open) next.set("login", "1");
    else next.delete("login");
    setParams(next, { replace: true });
  }

  const step = !id ? 1 : !starters ? 2 : naming ? 3 : linking ? 4 : null;
  const isRoom = !!id && !!starters && !naming && !linking;
  return (
    <main className={`starter${isRoom ? " starter--room" : ""}`}>
      {!isRoom && (
        <Suspense fallback={null}>
          <PortraitCanvas />
        </Suspense>
      )}
      <div>
        {isRoom && unread && <Link className="trade-alert" to="/trade">✦ Trade complete · See who joined →</Link>}
        {isRoom && !unread && linked && linked.status !== "gone" && <Link className="trade-alert" to="/trade">✦ A friend sent you a swap · Take a look →</Link>}
        {step && id && <Steps now={step} />}
        {!id ? null : !starters ? (
          <Pick onKept={() => setNaming(true)} />
        ) : naming ? (
          <Name
            starters={starters}
            onDone={() => {
              setNaming(false);
              setLinking(true);
            }}
          />

        ) : linking ? (
          <Connect starters={starters} onDone={() => setLinking(false)} />
        ) : (
          <Team starters={starters} onEditLinks={() => setLinking(true)} />
        )}
      </div>
      {(!id || params.get("login") === "1") && !email && (
        <SignInDialog onClose={() => (useAccount.getState().id ? showSignIn(false) : navigate("/"))} />
      )}
    </main>
  );
}

function Steps({ now }: { now: number }) {
  return (
    <ol className="starter-steps" aria-label="Getting started">
      {["Sign in", "Open your pack", "Name & best bud", "Link their world"].map((label, i) => (
        <li key={label} aria-current={now === i + 1 ? "step" : undefined}>
          <span>{i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}

function SignIn({ action, sentNote }: { action: string; sentNote: string }) {
  const { sendLink, withGoogle } = useAccount();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const problem = await sendLink(email.trim());
    setBusy(false);
    if (problem) setError(problem);
    else setSentTo(email.trim());
  }

  async function google() {
    setBusy(true);
    setError("");
    const problem = await withGoogle();
    if (problem) {
      setError(problem);
      setBusy(false);
    }
  }

  if (sentTo)
    return (
      <div className="starter-sent" role="status">
        <b>Check your email</b>
        <span>
          We sent a sign-in link to {sentTo}. {sentNote}
        </span>
        <button type="button" className="starter-link" onClick={() => setSentTo("")}>
          Use a different email
        </button>
      </div>
    );
  return (
    <>
      <button type="button" className="starter-google" disabled={busy} onClick={() => void google()}>
        <GoogleMark />
        Continue with Google
      </button>
      <p className="starter-or">or use your email</p>
      <form onSubmit={submit}>
        <input
          id="join-email"
          type="email"
          required
          autoComplete="email"
          placeholder="Your email"
          aria-label="Your email"
          aria-describedby={error ? "join-error" : undefined}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="starter-button light" disabled={busy}>
          {action}
        </button>
      </form>
      {error && (
        <p id="join-error" className="starter-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function SignInDialog({ onClose }: { onClose: () => void }) {
  const { id, playOnThisDevice } = useAccount();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="auth-modal-backdrop" onClick={onClose}>
      <div className="auth-modal" role="dialog" aria-modal="true" aria-label="Log in or sign up" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="auth-modal__close" aria-label="Close" onClick={onClose}>
          ✕
        </button>
        <h2>Log in or sign up</h2>
        <p className="auth-modal__sub">
          {id ? "Keep your Finiboos safe and see them on any device." : "Save your official three across devices, or skip for now and try on this device."}
        </p>
        <SignIn action="Email me a link" sentNote="Open it on this device to carry on." />
        <button
          type="button"
          className="starter-link auth-modal__guest"
          onClick={() => {
            // Start the guest account first, so closing keeps them here at the pack instead of going home.
            if (!id) playOnThisDevice();
            onClose();
          }}
        >
          Continue on this device without signing in →
        </button>
      </div>
    </div>,
    document.body,
  );
}

function Pick({ onKept }: { onKept: () => void }) {
  const { hand, keep, email, logOut } = useAccount();
  const cards = finis(hand);
  // Remember an opened pack (and flipped cards) across reloads, for this exact hand only.
  const packKey = "fini-pack-open:" + cards.map((f) => f.tokenId).join(",");
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(packKey) ?? "null") as number[] | null;
    } catch {
      return null;
    }
  })();
  const [packState, setPackState] = useState<"sealed" | "ripping" | "open">(saved ? "open" : "sealed");
  const [revealed, setRevealed] = useState<number[]>(saved ?? []);
  useEffect(() => {
    if (packState === "open") localStorage.setItem(packKey, JSON.stringify(revealed));
  }, [packState, revealed, packKey]);
  const [picked, setPicked] = useState<number[]>([]);
  const left = PICKS - picked.length;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  function ripPack() {
    if (packState !== "sealed") return;
    setPackState("ripping");
    setTimeout(() => setPackState("open"), 520);
  }

  function flipCard(tokenId: number) {
    setRevealed((cur) => (cur.includes(tokenId) ? cur : [...cur, tokenId]));
  }

  function revealAll() {
    const hidden = cards.map((f) => f.tokenId).filter((id) => !revealed.includes(id));
    hidden.forEach((id, i) => {
      setTimeout(() => {
        setRevealed((cur) => (cur.includes(id) ? cur : [...cur, id]));
      }, i * 75);
    });
  }

  const allRevealed = revealed.length >= cards.length;

  if (packState !== "open") {
    return (
      <div className="pack-stage">
        <h1 ref={heading} tabIndex={-1}>
          Your booster pack is ready!
        </h1>
        <p className="starter-lead">
          Ten random Finiboos are sealed inside. Rip it open and pick the three you love most — you'll discover their rarity only after you choose.
        </p>
        <button
          type="button"
          className={`booster-pack${packState === "ripping" ? " is-ripping" : ""}`}
          onClick={ripPack}
          aria-label="Rip open starter pack"
        >
          <div className="booster-pack__top">TEAR HERE ✂</div>
          <div className="booster-pack__body">
            <span className="booster-pack__tag">SERIES 1</span>
            <div className="booster-pack__emblem" aria-hidden="true">✨</div>
            <img className="booster-pack__logo" src="/finiboo-logo.svg" alt="Finiboo" />
            <div className="booster-pack__stars">10 random cards · keep 3</div>
          </div>
        </button>
        <button type="button" className="starter-button" onClick={ripPack} disabled={packState === "ripping"}>
          {packState === "ripping" ? "Opening…" : "Rip open pack →"}
        </button>
        {!email && (
          <p className="starter-fine starter-centre">
            Already have an account?{" "}
            <button type="button" className="starter-link" onClick={() => void logOut()}>
              Log in
            </button>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="starter-pick">
      <div className="pack-toolbar">
        <div>
          <h1 ref={heading} tabIndex={-1} style={{ fontSize: "clamp(32px, 4.4vw, 52px)" }}>
            {allRevealed ? "Choose your three" : "Tap cards to reveal"}
          </h1>
          <p className="starter-lead" style={{ margin: "8px 0 0" }}>
            {allRevealed
              ? "Pick the three you love most — their rarity stays a surprise until you lock them in."
              : "Flip them one by one or reveal all to meet all ten Finiboos inside."}
          </p>
        </div>
        {!allRevealed && (
          <button type="button" className="starter-button light" onClick={revealAll}>
            Reveal all ({cards.length - revealed.length})
          </button>
        )}
      </div>

      <div className="starter-hand">
        {cards.map((f) => {
          const isRevealed = revealed.includes(f.tokenId);
          const on = picked.includes(f.tokenId);
          return (
            <button
              key={f.tokenId}
              type="button"
              className={`starter-card pack-card${isRevealed ? " is-revealed" : ""}`}
              aria-pressed={on}
              disabled={isRevealed && !on && left === 0}
              onClick={() => {
                if (!isRevealed) {
                  flipCard(f.tokenId);
                  return;
                }
                setPicked(on ? picked.filter((x) => x !== f.tokenId) : [...picked, f.tokenId]);
              }}
            >
              <div className="pack-card-inner">
                <div className="pack-face pack-face--back" aria-hidden="true">
                  <span>★</span>
                  <img src="/finiboo-logo.svg" alt="" />
                </div>
                <div className="pack-face pack-face--front">
                  {isRevealed && (
                    <div className="mystery-card">
                      <div className="mystery-card__top">
                        <b>{f.name}</b>
                        <span title={ROLE_META[f.role].name}>{ROLE_META[f.role].icon}</span>
                      </div>
                      <div className="mystery-card__art"><Tile f={f} dance={on} picked={on} /></div>
                      <div className="mystery-card__kind">{CUTE_FAMILY[f.family].name} · {ROLE_META[f.role].name}</div>
                      <div className="mystery-card__stats" aria-label="Stats are a surprise until you keep this card">
                        <span>❤️ ?</span><span>⚔️ ?</span><span>✨ ???</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              {!isRevealed && (
                <>
                  <strong>???</strong>
                  <small>Tap to flip</small>
                </>
              )}
            </button>
          );
        })}
      </div>

      <div className="starter-confirm">
        <span role="status">
          {!allRevealed && picked.length === 0
            ? `Flip cards (${revealed.length}/${cards.length})`
            : left === 0
              ? finis(picked).map((f) => f.name).join(", ")
              : left === PICKS
                ? "Choose three"
                : `Choose ${left} more`}
        </span>
        <button
          type="button"
          className="starter-button"
          disabled={left > 0}
          onClick={() => {
            keep(picked);
            const snacks = drawSnacks(Date.now(), 3);
            useEnergy.getState().addSnacks(snacks);
            packSnacks = snacks;
            onKept();
            window.scrollTo(0, 0);
          }}
        >
          Keep these three
        </button>
      </div>
    </div>
  );
}

function Name({ starters, onDone }: { starters: number[]; onDone: () => void }) {
  const setName = useFiniNames((s) => s.setName);
  const accountId = useAccount((s) => s.id);
  const chooseBud = useBestBud((s) => s.choose);
  const [bud, setBud] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!bud || !accountId) return;
    chooseBud(accountId, bud);
    const names = new FormData(e.currentTarget);
    for (const f of finis(starters)) {
      const name = String(names.get(String(f.tokenId)) ?? "").trim();
      setName(f.tokenId, name === f.name ? "" : name);
    }
    onDone();
    window.scrollTo(0, 0);
  }

  const chosen = finis(starters);
  const luckText = packLuckSummary(chosen);

  return (
    <form className="starter-naming" onSubmit={submit}>
      <h1 ref={heading} tabIndex={-1}>
        Name your companions, and pick your best bud
      </h1>
      <p className="starter-lead">
        {luckText}
        {packSnacks.length > 0 && ` Your pack also had ${packSnacks.map((k) => PANTRY_SNACKS[k].icon).join("")} snacks for the pantry!`}{" "}
        Keep the names they came with, or choose your own. Then choose your best bud: your
        true Finiboo. They're the face of your account, and they can never be lost, traded or put up in a duel.
      </p>
      <div className="starter-names starter-names--cards">
        {chosen.map((f) => {
          const isBud = bud === f.tokenId;
          return (
            <div key={f.tokenId} className={`bud-pick${isBud ? " is-bud" : ""}`}>
              <div
                className="bud-pick__card"
                role="radio"
                aria-checked={isBud}
                tabIndex={0}
                aria-label={`Make ${displayFiniName(f)} your best bud`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setBud(f.tokenId);
                  }
                }}
              >
                <FiniTile fini={f} selected={isBud} dance onClick={() => setBud(f.tokenId)} />
                <span className="bud-pick__heart" aria-hidden="true">{isBud ? "💛" : "♡"}</span>
              </div>
              <input
                className="bud-pick__name"
                name={String(f.tokenId)}
                defaultValue={displayFiniName(f)}
                maxLength={24}
                autoComplete="off"
                aria-label={`Name for ${f.name}`}
              />
            </div>
          );
        })}
      </div>
      <p className="starter-fine">{bud ? "💛 Best bud chosen. Tap another card to change." : "Tap a card to make them your best bud."}</p>
      <button className="starter-button" disabled={!bud}>
        {bud ? "Next: link their world →" : "Pick your best bud to continue"}
      </button>
    </form>
  );
}

const DEFAULT_STARTER_LINKS: MoodLink[] = [
  { sourceId: "weather", config: { city: "London" } },
  { sourceId: "sports", config: { team: "Arsenal" } },
  { sourceId: "daycycle", config: {} },
];

function linkSummary(link?: MoodLink): string {
  if (!link) return "💤 Unlinked";
  const src = moodSourceById(link.sourceId);
  if (!src) return "💤 Unlinked";
  const val = Object.values(link.config)[0]?.trim();
  return `${src.emoji} ${val || src.label}`;
}

function Connect({ starters, onDone }: { starters: number[]; onDone: () => void }) {
  const existing = useMoodLinks((s) => s.linksByToken);
  const setLink = useMoodLinks((s) => s.setLink);
  const clearLink = useMoodLinks((s) => s.clearLink);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  const [drafts, setDrafts] = useState<Record<string, MoodLink | null>>(() => {
    const init: Record<string, MoodLink | null> = {};
    starters.forEach((id, i) => {
      init[String(id)] = existing[String(id)] ?? DEFAULT_STARTER_LINKS[i] ?? { sourceId: "daycycle", config: {} };
    });
    return init;
  });

  function pickSource(tokenId: number, sourceId: string) {
    const key = String(tokenId);
    if (sourceId === "none") {
      setDrafts((d) => ({ ...d, [key]: null }));
      return;
    }
    const src = moodSourceById(sourceId);
    const config: Record<string, string> = {};
    if (src) {
      for (const field of src.fields) {
        const cur = drafts[key]?.sourceId === sourceId ? drafts[key]?.config[field.key] : "";
        config[field.key] = cur || field.presets?.[0] || "";
      }
    }
    setDrafts((d) => ({ ...d, [key]: { sourceId, config } }));
  }

  function updateField(tokenId: number, fieldKey: string, value: string) {
    const key = String(tokenId);
    const cur = drafts[key];
    if (!cur) return;
    setDrafts((d) => ({
      ...d,
      [key]: { ...cur, config: { ...cur.config, [fieldKey]: value } },
    }));
  }

  function saveAll(e: FormEvent) {
    e.preventDefault();
    for (const id of starters) {
      const chosen = drafts[String(id)];
      if (!chosen) {
        clearLink(id);
        continue;
      }
      const src = moodSourceById(chosen.sourceId);
      const missingRequired = src?.fields.some((field) => !(chosen.config[field.key] ?? "").trim());
      if (missingRequired) clearLink(id);
      else setLink(id, chosen);
    }
    onDone();
    window.scrollTo(0, 0);
  }

  return (
    <form className="starter-connect" onSubmit={saveAll}>
      <h1 ref={heading} tabIndex={-1}>
        Link their{" "}
        <span className="starter-circled">
          world
          <img src="/doodle-circle.svg" alt="" />
        </span>
      </h1>
      <p className="starter-lead">
        Give each Finiboo something real to feel — local weather, your favourite team, Mars skies, or your bedtime clock. You can change these anytime.
      </p>

      <div className="connect-grid">
        {finis(starters).map((f) => {
          const draft = drafts[String(f.tokenId)];
          const activeSource = draft ? moodSourceById(draft.sourceId) : null;
          return (
            <div key={f.tokenId} className="connect-card">
              <div className="connect-card__head">
                <div className="connect-card__art">
                  <Tile f={f} dance={!!draft} showRarity />
                </div>
                <div className="connect-card__title">
                  <strong>{displayFiniName(f)}</strong>
                  <small>{linkSummary(draft ?? undefined)}</small>
                </div>
              </div>

              <div className="connect-sources" role="radiogroup" aria-label={`Data source for ${displayFiniName(f)}`}>
                {MOOD_SOURCES.map((src) => {
                  const on = draft?.sourceId === src.id;
                  return (
                    <button
                      key={src.id}
                      type="button"
                      className={`connect-pill${on ? " is-on" : ""}`}
                      aria-pressed={on}
                      onClick={() => pickSource(f.tokenId, src.id)}
                    >
                      <span aria-hidden="true">{src.emoji}</span>
                      {src.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`connect-pill${!draft ? " is-on" : ""}`}
                  aria-pressed={!draft}
                  onClick={() => pickSource(f.tokenId, "none")}
                >
                  <span aria-hidden="true">💤</span>
                  Just chill
                </button>
              </div>

              {activeSource && activeSource.fields.length > 0 && draft ? (
                <div className="connect-config">
                  {activeSource.fields.map((field) => (
                    <div key={field.key}>
                      <SuggestInput
                        value={draft.config[field.key] ?? ""}
                        onChange={(v) => updateField(f.tokenId, field.key, v)}
                        suggest={field.suggest}
                        placeholder={field.placeholder}
                        ariaLabel={`${field.label} for ${displayFiniName(f)}`}
                      />
                      {field.presets && field.presets.length > 0 && (
                        <div className="connect-presets">
                          {field.presets.map((preset) => {
                            const selected = (draft.config[field.key] ?? "").toLowerCase() === preset.toLowerCase();
                            return (
                              <button
                                key={preset}
                                type="button"
                                className={`connect-chip${selected ? " is-on" : ""}`}
                                onClick={() => updateField(f.tokenId, field.key, preset)}
                              >
                                {preset}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="connect-blurb">
                  {activeSource ? activeSource.blurb : "Leaves this Finiboo gently idling until you connect something later."}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="connect-footer">
        <button type="submit" className="starter-button">
          Enter Finiboo World →
        </button>
        <button
          type="button"
          className="starter-link"
          onClick={() => {
            onDone();
            window.scrollTo(0, 0);
          }}
        >
          Skip for now
        </button>
      </div>
    </form>
  );
}

function Team({ starters, onEditLinks }: { starters: number[]; onEditLinks: () => void }) {
  const linksByToken = useMoodLinks((s) => s.linksByToken);
  const { teamName, setTeamName } = useTeamStore();
  const [editingTeam, setEditingTeam] = useState(false);
  const [teamDraft, setTeamDraft] = useState(teamName);
  const accountId = useAccount((s) => s.id);
  const { bestBud, load: loadBud, choose: chooseBud } = useBestBud();
  useEffect(() => loadBud(accountId), [accountId, loadBud]);
  const [selectedId, setSelectedId] = useState<number | null>(bestBud ?? starters[0] ?? null);

  const team = finis(starters);
  const budFini = team.find((f) => f.tokenId === bestBud);
  const summary = readTeamSummary(starters);
  const [bannerOpen, setBannerOpen] = useState(false);
  const selectedFini = team.find((f) => f.tokenId === selectedId);
  const selectedName = selectedFini ? displayFiniName(selectedFini) : null;

  return (
    <div className="room-page">
    <div className="room-shell">
      {/* Full-bleed interactive 3D world IS the page */}
      <div className="room-canvas" aria-label="Your team room">
        <Suspense fallback={<div className="my-guys__room-loading">Setting up the room…</div>}>
          <TeamRoom3D team={team} selectedId={selectedId} onSelect={setSelectedId} teamName={teamName} onBanner={() => setBannerOpen(true)} />
        </Suspense>
      </div>

      {/* Floating top HUD */}
      <header className="room-top">
        <div className="room-title-cluster">
          {editingTeam ? (
            <form
              className="my-guys__rename-form"
              onSubmit={(e) => {
                e.preventDefault();
                setTeamName(teamDraft);
                setEditingTeam(false);
              }}
            >
              <input
                autoFocus
                value={teamDraft}
                maxLength={28}
                onChange={(e) => setTeamDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Escape") setEditingTeam(false); }}
                aria-label="Team name"
                style={{ height: 42, fontSize: 16 }}
              />
              <button type="submit" className="room-pill-btn is-dark">Save</button>
              <button type="button" className="room-pill-btn" onClick={() => setEditingTeam(false)}>Cancel</button>
            </form>
          ) : (
            <div className="room-name-row">
              <h1>{teamName}</h1>
              <button
                type="button"
                className="room-icon-btn"
                title="Rename team"
                aria-label="Rename team"
                onClick={() => { setTeamDraft(teamName); setEditingTeam(true); }}
              >
                ✏️
              </button>
            </div>
          )}
          {!budFini && selectedFini && accountId && (
            <div className="room-stats-pills">
              <button type="button" className="is-badge" onClick={() => chooseBud(accountId, selectedFini.tokenId)}>
                💛 Make {selectedName} my best bud
              </button>
            </div>
          )}
        </div>

        {bannerOpen && <BannerPicker name={teamName} xp={summary.totalXp} onClose={() => setBannerOpen(false)} />}
        <div className="room-top-actions">
          <Link className="room-pill-btn" to="/race">Race →</Link>
          <Link className="room-pill-btn is-dark" to="/run">
            Do battle →
          </Link>
          {import.meta.env.DEV && (
            <button
              type="button"
              className="room-pill-btn"
              title="Local testing only: wipes this account's team and best bud"
              onClick={() => {
                if (window.confirm("Start over? This wipes this account's team and best bud (testing only)."))
                  void useAccount.getState().startOver();
              }}
            >
              Start over (dev)
            </button>
          )}
        </div>
      </header>

      {/* Quiet floating walk hint only — team cards & stats live in the Dojo Chronicle below */}
      <div className="room-bottom">
        <div className="room-walk-hint" aria-live="polite">
          {selectedName
            ? <><span className="room-hint-more">{selectedName}: </span>tap again for a cuddle · pick a treat<span className="room-hint-more"> from the tray · tap the floor to walk</span></>
            : "Tap a Finiboo to be with them"}
        </div>
      </div>
    </div>

    <TeamChronicle
      top={<TeamEnergyStrip team={team} selectedId={selectedId} onSelect={setSelectedId} />}
      teamName={teamName}
      team={team}
      linksByToken={linksByToken}
      onEditLinks={onEditLinks}
    />
    </div>
  );
}

/** Each Fini's energy as a power bar, in a row just under the room. */
function TeamEnergyStrip({ team, selectedId, onSelect }: { team: { tokenId: number; name?: string }[]; selectedId: number | null; onSelect: (id: number) => void }) {
  const energy = useEnergy((s) => s.energy);
  useFiniNames((s) => s); // re-render on rename
  if (!team.length) return null;
  return (
    <div className="energy-strip" aria-label="Energy">
      {team.map((f) => {
        const e = Math.max(0, Math.min(MAX_ENERGY, energyNow(energy[f.tokenId], Date.now())));
        const pct = (e / MAX_ENERGY) * 100;
        return (
          <button key={f.tokenId} type="button" className={`energy-strip__item${selectedId === f.tokenId ? " is-on" : ""}`} onClick={() => onSelect(f.tokenId)}>
            <span className="energy-strip__name">{displayFiniName(f)}</span>
            <span className="energy-strip__bar"><span style={{ width: `${pct}%`, background: pct > 60 ? "#5fd38a" : pct > 30 ? "#ffc94d" : "#ff7a7a" }} /></span>
          </button>
        );
      })}
    </div>
  );
}
