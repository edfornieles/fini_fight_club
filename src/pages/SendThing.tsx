/** The form for a 3D thing: drop in a GLB and see it next to a Finiboo. */
import { lazy, Suspense, useState, type DragEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { SignInDialog } from "../components/SignInDialog";
import { Credit, RULES } from "../components/SendParts";
import { sendFiles, type Entry } from "../lib/sending";
import { supabase } from "../lib/supabase";
import { checkThing, NotThis, type ThingFile } from "../lib/thingFile";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";

const ThingStage = lazy(() => import("../components/three/ThingStage"));

export function SendThing({ again, onSent }: { again: Entry | null; onSent: () => void }) {
  const { id, email } = useAccount(), { bestBud } = useBestBud();
  const [thing, setThing] = useState<ThingFile | null>(null), [over, setOver] = useState(false);
  const [name, setName] = useState(again?.name ?? ""), [credit, setCredit] = useState(again?.credit ?? ""), [size, setSize] = useState(again?.size ?? 0.8);
  const [mine, setMine] = useState(false), [asking, setAsking] = useState(false);
  const [state, setState] = useState<"" | "sending" | "done">(""), [wrong, setWrong] = useState("");

  async function choose(file?: File) {
    if (!file) return;
    setWrong("");
    try { setThing(checkThing(await file.arrayBuffer())); }
    catch (e) { setThing(null); setWrong(e instanceof NotThis ? e.message : "We couldn't open that file. Try exporting it again."); }
  }
  function drop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    void choose(e.dataTransfer.files[0]);
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    if (state) return;
    if (!thing) return setWrong("Choose your GLB file first.");
    if (!email) return setAsking(true);
    setState("sending");
    setWrong("");
    const problem = await sendFiles(id!, { glb: new Blob([thing.bytes]) }, (file) => supabase.rpc("library_send", { thing: file, title: name, by_name: credit, how_big: size, again: again?.id ?? null }), again);
    setState(problem ? "" : "done");
    setWrong(problem);
  }

  return (
    <>
      <div className={`make__stage${over ? " is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        {thing
          ? <Suspense fallback={null}><ThingStage bytes={thing.bytes} size={size} tokenId={bestBud ?? 1004} onWrong={() => { setThing(null); setWrong("We couldn't open that file. Try exporting it again."); }} /></Suspense>
          : <label className="make__drop"><input type="file" accept=".glb,model/gltf-binary" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} /><b>Put it here</b><span>Choose a GLB file, or drop one in</span></label>}
      </div>
      {state === "done" ? (
        <div className="make__form" role="status">
          <h2>{name.trim()} is on its way</h2>
          <p>We'll look at it, and the answer will show up on this page.</p>
          <button type="button" className="fb-button" onClick={onSent}>See how it's doing</button>
        </div>
      ) : (
        <form className="make__form" onSubmit={(e) => void send(e)}>
          {wrong && <p role="alert">{wrong}</p>}
          {thing && (
            <>
              <label>How big is it?
                <input type="range" min={0.1} max={4} step={0.05} value={size} onChange={(e) => setSize(Number(e.target.value))} />
              </label>
              <label className="make__file make__file--swap">
                <input type="file" accept=".glb,model/gltf-binary" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
                <span>Choose another file</span>
                <small>{thing.triangles.toLocaleString("en-GB")} triangles, {(thing.bytes.byteLength / 1048576).toFixed(1)} MB</small>
              </label>
            </>
          )}
          <label>What is it?
            <input required maxLength={40} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} placeholder="Burnt toast" />
          </label>
          <Credit value={credit} onChange={setCredit} />
          <label className="make__tick"><input type="checkbox" required checked={mine} onChange={(e) => setMine(e.target.checked)} /><span>I made this myself. Anyone with the pack can use and change it in their games under <a href={RULES} target="_blank" rel="noreferrer">the pack's rules</a>, if they say I made it.</span></label>
          <button className="fb-button" disabled={state === "sending"}>{state === "sending" ? "Sending" : email ? "Send it" : "Log in and send it"}</button>
          <p className="make__small">We write back on this page, so you need an account. <Link to="/privacy">Privacy policy</Link></p>
        </form>
      )}
      {asking && !email && <SignInDialog why="So we can tell you if it's in. It's free. Then come back to this page and choose your file again." onClose={() => setAsking(false)} />}
    </>
  );
}
