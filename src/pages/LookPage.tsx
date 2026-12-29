/** /make/look: the games, 3D things and everything else people have sent, for whoever decides (library_lookers, migrations 0055 and 0056). Everyone else is told
 *  there's nothing here, and the database refuses them whatever this page shows. Nobody's game or code ever runs on this
 *  page: a game is played at its own address, and a ZIP is only listed, with its models and pictures shown. */
import { lazy, Suspense, useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { checkThing } from "../lib/thingFile";
import { useAccount } from "../state/accountStore";
import { storeOf, RAYS, type Part, type What } from "../lib/sending";
import { counted, readZip, takeOut, type Inside } from "../lib/zipFile";
import "../styles/finiboo.css";
import "./make.css";

const ThingStage = lazy(() => import("../components/three/ThingStage"));
type Verdict = "yes" | "no" | "change";
type Waiting = { id: number; path: string; name: string; credit: string; size: number; stage: string; note: string; sent_at: string; kind: What; link: string | null; line: string; colour: number; parts: Part[]; share: boolean };
const KINDS: Record<What, string> = { game: "A game", thing: "A 3D thing", other: "Something else" };
const SAID: Record<string, string> = { yes: "Yes", no: "No", change: "Asked for a change", in: "It's in", out: "Maker wants it out" };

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
        {!all.length && <p>What people send from <Link to="/make/send">this page</Link> waits here for you to say yes or no.</p>}
        {now && <Look key={now.path} it={now} onDone={() => void load()} />}
        <ul className="make__entries">
          {all.filter((w) => w.id !== open).map((w) => (
            <li key={w.id}>
              <b>{w.name}</b><span>{KINDS[w.kind]} by {w.credit}{SAID[w.stage] ? `. ${SAID[w.stage]}` : ""}</span>{w.note && <q>{w.note}</q>}
              {w.stage !== "in" && w.stage !== "out" && <button type="button" onClick={() => { setOpen(w.id); window.scrollTo({ top: 0 }); }}>Look</button>}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

function Look({ it, onDone }: { it: Waiting; onDone: () => void }) {
  const [ok, setOk] = useState(it.kind === "game"), [words, setWords] = useState(it.note), [wrong, setWrong] = useState(""), [busy, setBusy] = useState(false);
  async function say(verdict: Verdict) {
    if (verdict === "change" && !words.trim()) return setWrong("Say what needs to change.");
    setBusy(true);
    const { error } = await supabase.rpc("library_judge", { entry: it.id, seen: it.path, verdict, words });
    setBusy(false);
    if (error) return setWrong(/changed since/.test(error.message) ? "They've sent a newer one. Load this page again." : "That didn't save. Try again.");
    onDone();
  }
  const facts = it.kind === "thing" ? null : it.parts.includes("zip") && (it.share ? "The files can go in the pack." : "The files are only for us to look at.");
  return (
    <section className="make__judge">
      {it.kind === "thing" ? <OneThing it={it} onOpen={() => setOk(true)} /> : it.kind === "game" ? <Game it={it} /> : <Files it={it} onOpen={() => setOk(true)} />}
      <div className="make__form">
        <h2>{it.name}</h2>
        <p>{KINDS[it.kind]} by {it.credit}{it.line && <><br />{it.line}</>}{facts && <><br />{facts}</>}</p>
        <label>A note to its maker
          <textarea rows={3} maxLength={600} value={words} onChange={(e) => setWords(e.target.value)} />
        </label>
        <div className="make__verdict">
          <button type="button" className="fb-button" disabled={busy || !ok} onClick={() => void say("yes")}>Yes</button>
          <button type="button" className="fb-button" disabled={busy} onClick={() => void say("change")}>Ask for a change</button>
          <button type="button" className="fb-button" disabled={busy} onClick={() => void say("no")}>No</button>
        </div>
        {wrong && <p role="alert">{wrong}</p>}
      </div>
      {it.kind === "game" && it.parts.includes("zip") && <Files it={it} />}
    </section>
  );
}

const fetchPart = async (it: Waiting, part: Part) => (await supabase.storage.from(storeOf(part)).download(it.path.replace(/glb$/, part))).data;

function OneThing({ it, onOpen }: { it: Waiting; onOpen: () => void }) {
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null), [facts, setFacts] = useState("");
  useEffect(() => {
    let live = true;
    void (async () => {
      const data = await fetchPart(it, "glb");
      if (!live) return;
      if (!data) return setFacts("The file wouldn't open.");
      // Checked again here: the form can be got round.
      try {
        const t = checkThing(await data.arrayBuffer());
        if (!live) return;
        setBytes(t.bytes);
        setFacts(`${t.triangles.toLocaleString("en-GB")} triangles, ${(data.size / 1048576).toFixed(1)} MB`);
        onOpen();
      } catch (e) { if (live) setFacts(e instanceof Error ? e.message : "The file wouldn't open."); }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it.path]);
  return <div className="make__stage">{bytes && <Suspense fallback={null}><ThingStage bytes={bytes} size={it.size} tokenId={1004} onWrong={() => { setBytes(null); setFacts("The file wouldn't open."); }} /></Suspense>}<small>{facts}</small></div>;
}

/** Its button as it would look, and the way to it. It opens on its own site, so it can't reach anything on ours. */
function Game({ it }: { it: Waiting }) {
  const [picture, setPicture] = useState(""), part: Part = it.parts.includes("png") ? "png" : "jpg", [, a, b] = RAYS[it.colour] ?? RAYS[0];
  useEffect(() => {
    let url = "", live = true;
    void fetchPart(it, part).then((d) => { if (d && live) setPicture((url = URL.createObjectURL(d))); });
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it.path]);
  const link = it.link?.startsWith("https://") ? it.link : "";
  return (
    <div className="make__play">
      <div className={`make__game make__game--yours${part === "jpg" ? " is-photo" : ""}`} style={{ "--ray": a, "--ray2": b, "--letters": Math.max(6, it.name.length) } as CSSProperties}>
        {picture && <img src={picture} alt="" />}<b>{it.name}</b><small>{it.line}</small>
      </div>
      {link && <a className="fb-button" href={link} target="_blank" rel="noopener noreferrer">Play it on {new URL(link).hostname}</a>}
    </div>
  );
}

/** What is in a ZIP. It's only fetched when asked for, because every download counts towards the free plan. */
function Files({ it, onOpen }: { it: Waiting; onOpen?: () => void }) {
  const [zip, setZip] = useState<Blob | null>(null), [inside, setInside] = useState<Inside[]>([]), [facts, setFacts] = useState(""), [showing, setShowing] = useState<{ name: string; model?: ArrayBuffer; picture?: string } | null>(null);
  useEffect(() => () => { if (showing?.picture) URL.revokeObjectURL(showing.picture); }, [showing]);
  async function open() {
    setFacts("Opening it");
    const data = await fetchPart(it, "zip");
    if (!data) return setFacts("The files wouldn't open. Try again.");
    try {
      const all = await readZip(data);
      setZip(data);
      setInside(all);
      setFacts(`${counted(all)}, ${(data.size / 1048576).toFixed(1)} MB`);
      onOpen?.();
    } catch (e) { setFacts(e instanceof Error ? e.message : "The files wouldn't open."); }
  }
  async function show(f: Inside) {
    try {
      const bytes = await takeOut(zip!, f, 30 * 1048576), end = f.name.split(".").pop()!.toLowerCase();
      setShowing(end === "glb" ? { name: f.name, model: bytes } : { name: f.name, picture: URL.createObjectURL(new Blob([bytes], { type: `image/${end === "jpg" ? "jpeg" : end}` })) });
    } catch { setFacts(`${f.name} wouldn't open.`); }
  }
  function save() {
    const a = document.createElement("a"), url = URL.createObjectURL(zip!);
    a.href = url;
    a.download = `${it.name.replace(/[^\w -]+/g, "").trim() || "files"}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  return (
    <div className="make__files">
      {!zip ? <button type="button" className="fb-button" onClick={() => void open()}>Look through the files</button> : (
        <>
          <div className="make__stage">
            {showing?.model && <Suspense fallback={null}><ThingStage bytes={showing.model} size={1} tokenId={1004} onWrong={() => { setShowing(null); setFacts(`${showing.name} wouldn't open.`); }} /></Suspense>}
            {showing?.picture && <img src={showing.picture} alt="" />}
            <small>{showing?.name ?? "Press a model or a picture"}</small>
          </div>
          <ul>{inside.slice(0, 500).map((f) => <li key={f.name}>{/\.(glb|png|jpe?g|webp|gif)$/i.test(f.name) ? <button type="button" onClick={() => void show(f)}>{f.name}</button> : f.name}</li>)}{inside.length > 500 && <li>and {inside.length - 500} more</li>}</ul>
          <button type="button" className="make__save" onClick={save}>Download the ZIP</button>
        </>
      )}
      {facts && <p>{facts}</p>}
    </div>
  );
}
