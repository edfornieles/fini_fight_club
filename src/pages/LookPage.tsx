/** /make/look: the things people have sent, for whoever decides (library_lookers, migration 0055). Everyone else is told
 *  there's nothing here, and the database refuses them whatever this page shows. */
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { checkThing } from "../lib/thingFile";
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
  const [all, setAll] = useState<Waiting[] | "asking" | "refused" | "failed">("asking"), [open, setOpen] = useState<number | null>(null);
  const load = useCallback(async () => {
    // The account's name arrives a moment after the page does, so ask for the login itself.
    if (!(await supabase.auth.getSession()).data.session) return setAll("refused");
    const { data, error } = await supabase.rpc("library_waiting");
    if (error) return setAll(error.code ? "refused" : "failed"); // no code: no answer came
    const list = data as Waiting[];
    setAll(list);
    setOpen(list.find((w) => w.stage === "sent")?.id ?? null);
  }, [email]);
  useEffect(() => { void load(); }, [load]);
  if (all === "asking") return <div className="make"><main className="make__look" aria-busy="true" /></div>;
  if (all === "refused") return <div className="make"><main className="make__look"><h1>Nothing here</h1></main></div>;
  if (all === "failed") return <div className="make"><main className="make__look"><h1>That didn't load</h1><button type="button" className="fb-button" style={{ justifySelf: "start" }} onClick={() => void load()}>Try again</button></main></div>;
  const now = all.find((w) => w.id === open), left = all.filter((w) => w.stage === "sent").length;
  return (
    <div className="make">
      <main className="make__look">
        <h1>{left ? `${left} to look at` : all.length ? "All done" : "Nobody has sent anything yet"}</h1>
        {!all.length && <p>Things people send from <Link to="/make/thing">Make a thing</Link> wait here for you to say yes or no.</p>}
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
