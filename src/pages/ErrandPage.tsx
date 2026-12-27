/** /errand: ask your Fini for an Uber or cinema tickets. It gets things ready; you make the last tap.
 *  Private while we try it: the server only answers people on its list (api/errand.js). */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Fini3DPreview } from "../components/Fini3DPreview";
import { AgeQuestion, Approval, BuyingSwitch } from "../components/FiniBuying";
import { roster } from "../game/run/roster";
import { speakCute } from "../lib/finiBabble";
import { standing, waiting, type Purchase, type Standing } from "../lib/finiBuying";
import { supabase } from "../lib/supabase";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName } from "../state/finiNamesStore";
import "./meet.css";
import "./visit.css";
import "./errand.css";

type Card =
  | { kind: "ride"; name: string; address: string; url: string }
  | { kind: "cinema"; film: string; date: string; near: string; times: { time: string; cinema: string; url: string }[] };
type Line = { role: "user" | "assistant"; text: string };

const TRY = ["Get me an Uber to Somerset House", "Find me a film for tomorrow night"];
const PROBLEM: Record<number, string> = {
  403: "I can only run errands for people on my list so far. Are you signed in?",
  503: "I'm not set up for errands yet.",
};

export function ErrandPage() {
  const { id, starters, email } = useAccount();
  const { bestBud, load } = useBestBud();
  useEffect(() => load(id), [id, load]);
  const fini = roster.find((f) => f.tokenId === (bestBud ?? starters?.[0])) ?? roster[0];
  const name = displayFiniName(fini);
  const [says, setSays] = useState("Where to? Or shall we see a film?");
  const [cards, setCards] = useState<Card[]>([]);
  const [draft, setDraft] = useState("");
  const [asked, setAsked] = useState("");
  const [busy, setBusy] = useState(false);
  const history = useRef<Line[]>([]);
  const [me, setMe] = useState<Standing | null | "unknown">("unknown");
  const [toApprove, setToApprove] = useState<Purchase[]>([]);
  useEffect(() => {
    let here = true;
    if (!email) { setMe("unknown"); setToApprove([]); return; }
    standing().then((s) => here && setMe(s), () => { /* stays unknown: the server still checks */ });
    waiting().then((w) => here && setToApprove(w), () => {});
    return () => { here = false; };
  }, [email]);

  const ready = me === "unknown" || me?.adult === true;

  async function ask(text: string) {
    if (!text.trim() || busy) return;
    setBusy(true); setAsked(text); setCards([]); setDraft(""); setSays("On it…");
    const lines: Line[] = [...history.current, { role: "user", text }];
    let reply = "I couldn't get through. Try me again?";
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch("/api/errand", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ fini: { name }, history: lines }),
      });
      if (r.ok) {
        const out: { text: string; cards: Card[] } = await r.json();
        reply = out.text;
        setCards(out.cards);
        history.current = [...lines, { role: "assistant" as const, text: reply }].slice(-12);
      } else reply = PROBLEM[r.status] ?? reply;
    } catch { /* offline: the line above */ }
    if (me !== "unknown" && me?.buying) setToApprove(await waiting().catch(() => []));
    setSays(reply); setBusy(false);
    speakCute(reply, fini.tokenId, "happy");
  }

  return (
    <main className="meet visit" data-mood="happy">
      <p className="meet__bubble" role="status">{says}</p>
      <div className="meet__stage errand__stage">
        <Fini3DPreview key={fini.tokenId} tokenId={fini.tokenId} mood="happy" interactive={false}
          fallback={<img className="visit__flat" src={`/og/${fini.tokenId}.jpg`} alt="" />} />
      </div>
      <section className="meet__panel">
        {me === null && <AgeQuestion name={name} onDone={(adult) => setMe({ adult, buying: false })} />}
        {me !== "unknown" && me?.adult === false && <p>Errands are for over-18s. {name} would still love to <Link to="/start">play</Link>.</p>}
        {toApprove.map((p) => (
          <Approval key={p.id} name={name} purchase={p} onDone={(line) => { setToApprove((all) => all.filter((x) => x.id !== p.id)); setSays(line); }} />
        ))}
        {asked && <p className="visit__fine">You asked: “{asked}”</p>}
        {cards.map((c, i) => c.kind === "ride" ? (
          <div className="errand__card" key={i}>
            <h2>{c.name}</h2>
            <p>{c.address}</p>
            <a className="meet__go" href={c.url} target="_blank" rel="noopener noreferrer">Check it in Uber</a>
            <p className="visit__fine">Nothing is ordered until you confirm in Uber.</p>
          </div>
        ) : (
          <div className="errand__card" key={i}>
            <h2>{c.film}</h2>
            <p>{new Date(c.date + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, near {c.near}</p>
            <ul>
              {c.times.map((t) => (
                <li key={t.url}><a href={t.url} target="_blank" rel="noopener noreferrer"><b>{t.time}</b>{t.cinema}</a></li>
              ))}
            </ul>
            <p className="visit__fine">Pick a time to choose seats and pay on the cinema's page.</p>
          </div>
        ))}
        {ready && !asked && !toApprove.length && <div className="errand__try">{TRY.map((t) => <button key={t} type="button" onClick={() => ask(t)}>{t}</button>)}</div>}
        {ready && <form onSubmit={(e: FormEvent) => { e.preventDefault(); void ask(draft); }}>
          <input value={draft} maxLength={300} placeholder={`Ask ${name}…`} aria-label={`Ask ${name}`} onChange={(e) => setDraft(e.target.value)} />
          <button className="meet__go" disabled={busy || !draft.trim()}>{busy ? `${name} is looking…` : "Ask"}</button>
        </form>}
        {me !== "unknown" && me?.adult && <BuyingSwitch name={name} now={me} onChange={(buying) => { setMe({ adult: true, buying }); if (!buying) setToApprove([]); }} />}
        {!email && <p className="visit__fine">You need to be <Link to="/start">signed in</Link>.</p>}
        <p className="visit__fine">Places from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a></p>
      </section>
    </main>
  );
}
