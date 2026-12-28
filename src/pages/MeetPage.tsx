/** /meet: rip a first pack and pick a favourite (the same as at the top of the home page), then link it to something
 *  you love, watch it react, and take away a picture. /meet?link=1207 starts at the link, for one you already have. */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Fini3DPreview } from "../components/Fini3DPreview";
import { HomeHero } from "../components/home/HomeHero";
import { SuggestInput } from "../components/SuggestInput";
import { firstReaction, linkFailed } from "../game/meet";
import { roster } from "../game/run/roster";
import { useLinkedMood } from "../hooks/useLinkedMood";
import { clanColor } from "../lib/clanColor";
import { moodSourceById, plain } from "../lib/moodSources";
import { drawShareCard } from "../lib/shareCard";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { remember } from "../state/diaryStore";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import { useMoodLinks } from "../state/moodLinkStore";
import "../styles/finiboo.css";
import "../components/home/home.css";
import "./meet.css";

const LOVES = [
  { id: "sports", label: "My team", ask: "Which team?", key: "team" },
  { id: "weather", label: "The weather", ask: "Which town or city?", key: "city" },
  { id: "daycycle", label: "My day and night" },
  { id: "game", label: "Our battles" },
] as const;
type Love = (typeof LOVES)[number];

export function MeetPage() {
  const { starters, bench } = useAccount();
  const [params] = useSearchParams();
  const asked = Number(params.get("link"));
  const [mine, setMine] = useState<number | null>(() => ([...(starters ?? []), ...bench].includes(asked) ? asked : null));
  if (mine !== null) return <LinkThem tokenId={mine} />;
  if (starters) return <Navigate to="/" replace />; // already has their Finiboos
  return <div className="home"><HomeHero favourite={null} onKept={setMine} /></div>;
}

function LinkThem({ tokenId }: { tokenId: number }) {
  const { email, starters, bench } = useAccount();
  const [step, setStep] = useState<"link" | "react">("link");
  const [love, setLove] = useState<Love | null>(null);
  const [answer, setAnswer] = useState("");
  const setLink = useMoodLinks((s) => s.setLink);
  const heading = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);

  useFiniNames((s) => s.namesByToken);
  const fini = roster.find((f) => f.tokenId === tokenId)!;
  const linked = useLinkedMood(tokenId);
  const name = displayFiniName(fini);
  const link = useMoodLinks((s) => s.linksByToken[String(tokenId)]);

  const waiting = step === "react" && linked.headline === null;
  const failed = step === "react" && !waiting && (!!linked.error || linkFailed(linked.headline));
  const reaction = step === "react" && !waiting && !failed && link ? firstReaction(link.sourceId, linked.mood, linked.headline ?? "", linked.subject, linked.weather) : null;
  const reacted = reaction?.line;
  useEffect(() => {
    if (reacted && linked.subject) remember("link", "💫", `I've been given ${linked.subject} to look after. The whole thing. I start immediately.`, [tokenId]);
  }, [reacted, linked.subject, tokenId]);

  function connect(source: Love, value = "") {
    setLink(tokenId, { sourceId: source.id, config: "key" in source ? { [source.key]: value.trim() } : {} });
    setStep("react");
  }

  const page = useBestBud((s) => s.bestBud) === tokenId ? "/" : `/fini/${tokenId}`;
  const mood = reaction?.mood ?? (failed || waiting ? "neutral" : "happy");
  const bubble =
    step === "link" ? "So what are you into? I'll take an interest."
    : waiting ? "Hang on. Looking it up."
    : failed ? "I looked everywhere. Nothing."
    : reaction?.line ?? "";
  const field = love && moodSourceById(love.id)?.fields[0];

  return (
    <main className="meet" style={{ "--fb-theirs": clanColor(fini.clan) } as CSSProperties}>
      <p className="meet__bubble" role="status" key={bubble}>{bubble}</p>
      <div className="meet__stage" ref={stage}>
        <Fini3DPreview key={tokenId} tokenId={tokenId} mood={mood} interactive={false} aura={!!reaction} capture />
      </div>
      <section className="meet__panel">
        {step === "link" && (
          <>
            <h1 ref={heading} tabIndex={-1}>{love && "ask" in love ? love.ask : `What should ${name} care about?`}</h1>
            {!love ? (
              <>
                <div className="meet__loves">
                  {LOVES.map((l) => (
                    <button key={l.id} type="button" onClick={() => { setAnswer(""); if ("ask" in l) setLove(l); else connect(l); }}>{l.label}</button>
                  ))}
                </div>
                <Link className="meet__quiet" to={page}>Not now</Link>
              </>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); if (answer.trim()) connect(love, answer); }}>
                <SuggestInput value={answer} onChange={setAnswer} suggest={field?.suggest} ariaLabel={field?.label} autoFocus
                  placeholder={love.id === "sports" ? "Arsenal, Lakers, Yankees…" : "Leeds, Tokyo…"} />
                <button className="meet__go" disabled={!answer.trim()}>Show {name}</button>
                <button type="button" className="meet__quiet" onClick={() => setLove(null)}>Something else</button>
              </form>
            )}
          </>
        )}
        {step === "react" && (
          <>
            <h1 ref={heading} tabIndex={-1}>{waiting ? `${name} is looking` : failed ? "Shall we try again?" : `${name} felt that`}</h1>
            {reaction && <p className="meet__why">{plain(linked.headline)}</p>}
            {failed && <button type="button" className="meet__go" onClick={() => setStep("link")}>Try another</button>}
            {reaction && (
              <>
                <Link className="meet__go" to={page}>Talk to {name}</Link>
                <SharePicture stage={stage} name={name} line={reaction.card} colour={clanColor(fini.clan)} />
                <div className="meet__next">
                  {!email && <Link to="/start?login=1">Keep {name} safe on every device</Link>}
                  <Link to="/collection">See your collection: {(starters?.length ?? 0) + bench.length} of {roster.length}</Link>
                  <button type="button" onClick={() => { setLove(null); setStep("link"); }}>Link something else</button>
                </div>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}

function SharePicture({ stage, name, line, colour }: { stage: React.RefObject<HTMLDivElement>; name: string; line: string; colour: string }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function share() {
    const canvas = stage.current?.querySelector("canvas");
    if (!canvas) return setNote(`${name} isn't ready for a picture yet. Try again in a moment.`);
    setBusy(true);
    setNote("");
    const blob = await drawShareCard({ stage: canvas, name, line, colour });
    setBusy(false);
    if (!blob) return setNote("That picture didn't come out. Try again?");
    const file = new File([blob], "my-finiboo.png", { type: "image/png" });
    const phone = matchMedia("(pointer: coarse)").matches;
    if (phone && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // closed the share sheet
      }
    }
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: "my-finiboo.png" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNote("Picture saved. Send it to someone who'd get it.");
  }
  return (
    <>
      <button type="button" className="meet__go meet__go--light" disabled={busy} onClick={() => void share()}>{busy ? "Hold still…" : `Get a picture of ${name}`}</button>
      {note && <p className="meet__note" role="status">{note}</p>}
    </>
  );
}
