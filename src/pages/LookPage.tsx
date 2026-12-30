/** /make/look: the things people have sent, for whoever decides (library_lookers, migration 0055). Everyone else is told
 *  there's nothing here, and the database refuses them whatever this page shows. */
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { checkThing } from "../lib/thingFile";
import { HoneyPlays, type HoneyTotals } from "../components/make/HoneyPlays";
import { useAccount } from "../state/accountStore";
import { BUCKET } from "./SendThingPage";
import "../styles/finiboo.css";
import "./make.css";

const ThingStage = lazy(() => import("../components/three/ThingStage"));
type Verdict = "yes" | "no" | "change";
type Waiting = { id: number; path: string; name: string; credit: string; size: number; stage: string; note: string; sent_at: string };
const SAID: Record<string, string> = { yes: "Yes", no: "No", change: "Asked for a change", in: "In the pack", out: "Maker wants it out" };

export function LookPage() {
  const { email } = useAccount();
  const [all, setAll] = useState<Waiting[] | null>(null), [open, setOpen] = useState<number | null>(null);
  const load = useCallback(async () => {
    const { data } = email ? await supabase.rpc("library_waiting") : { data: null };
    const list = data as Waiting[] | null;
    setAll(list);
    setOpen(list?.find((w) => w.stage === "sent")?.id ?? null);
  }, [email]);
  useEffect(() => { void load(); }, [load]);
  const [toys, setToys] = useState<Toys | null>(null);
  useEffect(() => { if (email) void supabase.rpc("toy_totals").then(({ data }) => setToys(data as Toys | null)); }, [email]);
  const [honey, setHoney] = useState<HoneyTotals | null>(null);
  useEffect(() => { if (email) void supabase.rpc("honey_totals").then(({ data }) => setHoney(data as HoneyTotals | null)); }, [email]);
  if (!all) return <div className="make"><main className="make__look"><h1>Nothing here</h1></main></div>;
  const now = all.find((w) => w.id === open), left = all.filter((w) => w.stage === "sent").length;
  return (
    <div className="make">
      <main className="make__look">
        {honey && <HoneyPlays all={honey} />}
        {toys && <SoftToys all={toys} />}
        <h1>{left ? `${left} to look at` : "All done"}</h1>
        {now && <Look key={now.path} it={now} onDone={() => void load()} />}
        <ul className="make__entries">
          {all.filter((w) => w.id !== open).map((w) => (
            <li key={w.id}>
              <b>{w.name}</b><span>by {w.credit}{SAID[w.stage] ? `. ${SAID[w.stage]}` : ""}</span>{w.note && <q>{w.note}</q>}
              {w.stage !== "in" && w.stage !== "out" && <button type="button" onClick={() => { setOpen(w.id); window.scrollTo({ top: 0 }); }}>Look</button>}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

type Toys = Record<"aliboo" | "jenboo" | "pair", { votes: number; emails: number }>;
/** Honey Trap's soft toy vote (0058_soft_toys.sql). Counts only: the emails themselves are in the Supabase dashboard, in toy_news. */
function SoftToys({ all }: { all: Toys }) {
  const rows = ([["Aliboo", all.aliboo], ["Jenboo", all.jenboo], ["The pair", all.pair]] as const), sum = (k: "votes" | "emails") => rows.reduce((n, [, t]) => n + t[k], 0), say = (n: number, one: string) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : `${one}s`}`;
  return (
    <section>
      <h2>Soft toys: {say(sum("votes"), "vote")}, {say(sum("emails"), "email")}</h2>
      <ul className="make__entries">{rows.map(([name, t]) => <li key={name}><b>{name}</b><span>{say(t.votes, "vote")}, {say(t.emails, "email")}</span></li>)}</ul>
    </section>
  );
}

function Look({ it, onDone }: { it: Waiting; onDone: () => void }) {
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null), [facts, setFacts] = useState("Opening it"), [words, setWords] = useState(it.note), [wrong, setWrong] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      const { data } = await supabase.storage.from(BUCKET).download(it.path);
      if (!live) return;
      if (!data) return setFacts("The file wouldn't open.");
      // Checked again here: the form can be got round.
      try {
        const t = checkThing(await data.arrayBuffer());
        if (!live) return;
        setBytes(t.bytes);
        setFacts(`${t.triangles.toLocaleString("en-GB")} triangles, ${(data.size / 1048576).toFixed(1)} MB`);
      } catch (e) { if (live) setFacts(e instanceof Error ? e.message : "The file wouldn't open."); }
    })();
    return () => { live = false; };
  }, [it.path]);
  async function say(verdict: Verdict) {
    if (verdict === "change" && !words.trim()) return setWrong("Say what needs to change.");
    setBusy(true);
    const { error } = await supabase.rpc("library_judge", { entry: it.id, seen: it.path, verdict, words });
    setBusy(false);
    if (error) return setWrong(/changed since/.test(error.message) ? "They've sent a newer one. Load this page again." : "That didn't save. Try again.");
    onDone();
  }
  return (
    <section className="make__judge">
      <div className="make__stage">{bytes && <Suspense fallback={null}><ThingStage bytes={bytes} size={it.size} tokenId={1004} onWrong={() => { setBytes(null); setFacts("The file wouldn't open."); }} /></Suspense>}</div>
      <div className="make__form">
        <h2>{it.name}</h2>
        <p>by {it.credit}<br />{facts}</p>
        <label>A note to its maker
          <textarea rows={3} maxLength={600} value={words} onChange={(e) => setWords(e.target.value)} />
        </label>
        <div className="make__verdict">
          <button type="button" className="fb-button" disabled={busy || !bytes} onClick={() => void say("yes")}>Yes</button>
          <button type="button" className="fb-button" disabled={busy} onClick={() => void say("change")}>Ask for a change</button>
          <button type="button" className="fb-button" disabled={busy} onClick={() => void say("no")}>No</button>
        </div>
        {wrong && <p role="alert">{wrong}</p>}
      </div>
    </section>
  );
}
