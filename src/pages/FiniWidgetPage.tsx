/**
 * Standalone Fini widget — one Fini reacting to its linked data source, meant to
 * be installed on a phone/computer home screen (open /widget/:tokenId and "Add to
 * Home Screen"). Self-contained: no nav, no chrome, just the creature, its mood,
 * its playful voice bubble, and tap-to-pet care.
 */
import { countOnce } from "../lib/visits";
import { Suspense, useEffect, useState } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { Fini3DPreview } from "../components/Fini3DPreview";
import { useLinkedMood, type LinkedMood } from "../hooks/useLinkedMood";
import { useMoodLinks } from "../state/moodLinkStore";
import { moodSourceById } from "../lib/moodSources";
import { MOOD_META, type FiniLiveMood } from "../lib/finiMood";
import { useFiniNames } from "../state/finiNamesStore";
import { useAccount } from "../state/accountStore";
import { roster } from "../game/run/roster";
import { CARE, CareBurst, useFiniCare, type CareAction } from "../components/FiniCare";
import { fetchFiniVoiceLine, finiVoiceLine } from "../lib/finiVoice";
import "./finiWidget.css";

const PREVIEWABLE: FiniLiveMood[] = ["happy", "neutral", "sad", "sick"];
const rosterById = new Map(roster.map((f) => [f.tokenId, f]));

export function FiniWidgetPage() {
  const { tokenId: idStr } = useParams<{ tokenId: string }>();
  const tokenId = parseInt(idStr ?? "0", 10);
  const live = useLinkedMood(tokenId);
  // `?mood=happy|neutral|sad|sick` previews a state without changing the link.
  const [params] = useSearchParams();
  const previewMood = PREVIEWABLE.find((m) => m === params.get("mood"));
  const linked: LinkedMood = previewMood
    ? { ...live, mood: previewMood, loading: false, headline: `Previewing: ${previewMood}` }
    : live;
  const link = useMoodLinks((s) => s.linksByToken[String(tokenId)]);
  const source = link ? moodSourceById(link.sourceId) : null;
  const nickname = useFiniNames((s) => s.namesByToken[String(tokenId)] ?? "");
  const allNames = useFiniNames((s) => s.namesByToken);
  const starters = useAccount((s) => s.starters);
  const recordCare = useFiniCare((s) => s.care);

  // Explicit `?mood=` or `?preview=1` keeps designer previews accessible.
  const isPreview = !!previewMood || params.get("preview") === "1";
  const ownsThisFini = !!starters?.includes(tokenId);
  const needsPack = !isPreview && !starters;
  const notYours = !isPreview && !!starters && !ownsThisFini;

  const [cheer, setCheer] = useState<{ action: CareAction; key: number } | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const [showInstall, setShowInstall] = useState(false);
  const [copied, setCopied] = useState(false);

  const valid = Number.isInteger(tokenId) && tokenId > 0;
  const name = nickname || `Finiboo #${tokenId}`;
  const shownMood: FiniLiveMood = cheer ? "happy" : linked.mood;

  const voiceInput = {
    tokenId,
    name,
    mood: shownMood,
    sourceId: linked.sourceId,
    subject: linked.subject,
    weather: linked.weather,
    headline: linked.headline,
    care: cheer?.action ?? null,
    variant: tapCount,
  };
  const [voiceLine, setVoiceLine] = useState(() => finiVoiceLine(voiceInput));

  useEffect(() => {
    setVoiceLine(finiVoiceLine(voiceInput));
    let active = true;
    const ctrl = new AbortController();
    fetchFiniVoiceLine(voiceInput, ctrl.signal).then((line) => {
      if (active) setVoiceLine(line);
    });
    return () => {
      active = false;
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenId, shownMood, linked.sourceId, linked.subject, linked.weather, cheer?.key, tapCount]);

  useEffect(() => {
    if (!cheer) return;
    const t = setTimeout(() => setCheer(null), 3200);
    return () => clearTimeout(t);
  }, [cheer]);

  function triggerCare(action: CareAction) {
    recordCare(tokenId, action);
    setTapCount((n) => n + 1);
    setCheer({ action, key: Date.now() });
  }

  async function shareWidget() {
    const url = `${window.location.origin}/widget/${tokenId}`;
    const text = `Meet ${name}: "${voiceLine}"`;
    try {
      if (navigator.share) {
        await navigator.share({ title: name, text, url });
        void countOnce("link");
        return;
      }
      await navigator.clipboard.writeText(url);
      void countOnce("link");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* User dismissed share sheet or clipboard blocked. */
    }
  }

  return (
    <main className="fini-widget" data-mood={shownMood}>
      {needsPack ? (
        <div className="fini-widget__gate">
          <div className="fini-widget__gate-pack" aria-hidden="true">✨</div>
          <div className="fini-widget__name">Open your starter pack first!</div>
          <div className="fini-widget__headline" style={{ maxWidth: 300 }}>
            Sign in, rip open a pack of ten random Finiboos, and pick your official three. Then unlock their living widgets!
          </div>
          <Link to="/meet" className="fini-widget__gate-cta">
            Rip open a test pack →
          </Link>
          <Link to={`/widget/${tokenId}?preview=1`} className="fini-widget__plush">
            Preview demo widget instead
          </Link>
        </div>
      ) : notYours ? (
        <div className="fini-widget__gate">
          <div className="fini-widget__gate-pack" aria-hidden="true">🧸</div>
          <div className="fini-widget__name">Pick one of your official three</div>
          <div className="fini-widget__headline" style={{ maxWidth: 300 }}>
            Finiboo #{tokenId} isn't in your squad. Open one of your own Finiboos below:
          </div>
          <div className="fini-widget__gate-list">
            {starters.map((id) => {
              const f = rosterById.get(id);
              const label = allNames[String(id)] || f?.name || `Finiboo #${id}`;
              return (
                <Link key={id} to={`/widget/${id}`} className="fini-widget__gate-cta">
                  {label} ↗
                </Link>
              );
            })}
          </div>
          <Link to="/start" className="fini-widget__plush">
            Back to my official three →
          </Link>
        </div>
      ) : valid ? (
        <>
          <div className="fini-widget__top">
            {source ? `${source.emoji} ${linked.subject ?? source.label}` : "💤 Ready to connect"}
          </div>

          <div key={`${voiceLine}-${tapCount}`} className="fini-widget__bubble" role="status" aria-live="polite">
            {voiceLine}
          </div>

          <button
            type="button"
            className={`fini-widget__stage${cheer ? " is-bouncing" : ""}`}
            onClick={() => triggerCare("pet")}
            aria-label={`Pet ${name}`}
          >
            <Suspense fallback={<div style={{ color: "#c0a8b4", fontSize: 13, textAlign: "center" }}>Loading…</div>}>
              <Fini3DPreview tokenId={tokenId} mood={shownMood} interactive={false} aura weather={linked.weather} />
            </Suspense>
            {cheer && <CareBurst key={cheer.key} action={cheer.action} />}
          </button>

          <div className="fini-widget__name">
            {MOOD_META[shownMood].emoji} {name}
          </div>

          <div className="fini-widget__headline">
            {linked.loading
              ? "Checking in…"
              : linked.headline ?? "Tap me for a wiggle, or link me to your world ✨"}
          </div>

          <div className="fini-widget__care">
            {(Object.keys(CARE) as CareAction[]).map((a) => (
              <button key={a} type="button" onClick={() => triggerCare(a)}>
                <span aria-hidden="true">{CARE[a].emoji}</span>
                {CARE[a].label}
              </button>
            ))}
          </div>

          <div className="fini-widget__actions">
            <Link to={`/fini/${tokenId}`} className="fini-widget__pill">
              {source ? "Change link" : "Connect data"}
            </Link>
            <button type="button" className="fini-widget__pill" onClick={() => void shareWidget()}>
              {copied ? "Link copied ✓" : "Share"}
            </button>
            <button type="button" className="fini-widget__pill" onClick={() => setShowInstall(true)}>
              Home screen
            </button>
          </div>

          <Link to="/#shop" className="fini-widget__plush">
            Meet the real plushie →
          </Link>

          {showInstall && (
            <div className="fini-widget__sheet-backdrop" onClick={() => setShowInstall(false)}>
              <div className="fini-widget__sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Add to Home Screen">
                <h2>Keep {name} on your home screen</h2>
                <ol>
                  <li><strong>iPhone / iPad:</strong> tap the <strong>Share</strong> button in Safari, then choose <strong>Add to Home Screen</strong>.</li>
                  <li><strong>Android:</strong> tap the <strong>⋮ menu</strong> in Chrome, then choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li>Launch the icon anytime for your pocket companion — tap it for a wiggle!</li>
                </ol>
                <button type="button" onClick={() => setShowInstall(false)}>Got it</button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div style={{ color: "#8a6a7a", fontWeight: 700 }}>No such Finiboo.</div>
      )}
    </main>
  );
}
