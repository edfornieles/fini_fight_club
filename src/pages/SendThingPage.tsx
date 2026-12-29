/** /make/thing: send us a 3D thing you made, for the open pack. Saved by migration 0055, privately: nothing reaches the
 *  pack until somebody has looked at it on /make/look and it has been put in by hand. */
import { lazy, Suspense, useCallback, useEffect, useState, type DragEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { FooterSection } from "../components/FooterSection";
import { SignInDialog } from "../components/SignInDialog";
import { supabase } from "../lib/supabase";
import { checkThing, NotThis, type ThingFile } from "../lib/thingFile";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import "../styles/finiboo.css";
import "./make.css";

const ThingStage = lazy(() => import("../components/three/ThingStage"));
export const BUCKET = "library-things";
type Stage = "sent" | "change" | "yes" | "in" | "no" | "out";
type Entry = { id: number; file: string; name: string; credit: string; size: number; stage: Stage; note: string };
const STAGES: Record<Stage, string> = { sent: "Sent. We'll look at it soon.", change: "Nearly. Something needs to change first.", yes: "It's a yes. It goes in with the next version of the pack.", in: "It's in the pack.", no: "Not this one.", out: "It's coming out of the pack." };

export function SendThingPage() {
  const { id, email } = useAccount();
  const [entries, setEntries] = useState<Entry[]>([]), [again, setAgain] = useState<Entry | null>(null), [form, setForm] = useState(0), [wrong, setWrong] = useState("");
  const load = useCallback(async () => {
    if (!email) return setEntries([]);
    const { data } = await supabase.from("library_entries").select("id,file,name,credit,size,stage,note").order("sent_at", { ascending: false });
    setEntries((data as Entry[] | null) ?? []);
  }, [email]);
  useEffect(() => { void load(); }, [load, id]);
  async function takeBack(e: Entry) {
    setWrong("");
    const { data: gone, error } = await supabase.rpc("library_take_back", { entry: e.id });
    if (error) return setWrong("That didn't work. Try again in a while.");
    if (gone) await supabase.storage.from(BUCKET).remove([`${id}/${gone}.glb`]);
    if (again?.id === e.id) setAgain(null);
    void load();
  }
  return (
    <div className="make">
      <main className="make__main make__main--submit">
        <div className="make__top">
          <h1>Make a thing</h1>
          <p>A snack, a car, a very small sofa. If it goes in the pack, anyone making a Finiboo game can use it, and your name goes with it.</p>
        </div>
        <SendThing key={`${form} ${again?.id}`} again={again} onSent={() => { setAgain(null); setForm((n) => n + 1); void load(); }} />
        <div className="make__more">
          {entries.length > 0 && (
            <>
              <h2>Your things</h2>
              <ul className="make__entries">
                {entries.map((e) => (
                  <li key={e.id}>
                    <b>{e.name}</b>
                    <span>{STAGES[e.stage]}</span>
                    {e.note && <q>{e.note}</q>}
                    <div className="make__choices">
                      {e.stage === "change" && <button type="button" onClick={() => { setAgain(e); window.scrollTo({ top: 0 }); }}>Send it again</button>}
                      {e.stage !== "out" && <button type="button" onClick={() => void takeBack(e)}>Take it back</button>}
                    </div>
                  </li>
                ))}
              </ul>
              {wrong && <p role="alert">{wrong}</p>}
            </>
          )}
          <h2>What works</h2>
          <ul>
            <li>One GLB file, up to 5 MB. Blender and most 3D programs can save one</li>
            <li>Under 50,000 triangles. Under 5,000 is better</li>
            <li>One thing, not a whole room</li>
            <li>Soft, chunky shapes sit best next to a Finiboo</li>
          </ul>
          <h2>What doesn't</h2>
          <ul>
            <li>Somebody else's model, character or logo, even if it was free to download</li>
            <li>Anything that isn't right for players of 14</li>
            <li>Your face, your real name or your school on it anywhere</li>
          </ul>
          <h2>What happens next</h2>
          <ol>
            <li>A person looks at it. Until then, only you and we can see it.</li>
            <li>You get a yes, a no, or the one thing to change. It shows up here.</li>
            <li>A yes goes in the next version of the pack, with your made-up name.</li>
          </ol>
          <p>It stays yours. You can take it back whenever you like, and it comes out of the next version. People who already have it can keep using it.</p>
          <p>Want to see what's there already? <Link to="/make">Get the pack</Link></p>
        </div>
      </main>
      <FooterSection />
    </div>
  );
}

function SendThing({ again, onSent }: { again: Entry | null; onSent: () => void }) {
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
    const file = crypto.randomUUID(), path = `${id}/${file}.glb`, box = supabase.storage.from(BUCKET);
    const up = await box.upload(path, new Blob([thing.bytes], { type: "model/gltf-binary" }), { contentType: "model/gltf-binary" });
    const { error } = up.error ? up : await supabase.rpc("library_send", { thing: file, title: name, by_name: credit, how_big: size, again: again?.id ?? null });
    // Don't leave a file behind that nothing points to.
    if (error && !up.error) await box.remove([path]);
    if (!error && again) await box.remove([`${id}/${again.file}.glb`]);
    setState(error ? "" : "done");
    if (error) setWrong(/thirty/.test(error.message) ? "That's thirty things, which is as many as we can look at from one person." : "That didn't send. Try again in a while.");
  }

  return (
    <div className="make__apply">
      <div className={`make__stage${over ? " is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        {thing
          ? <Suspense fallback={null}><ThingStage bytes={thing.bytes} size={size} tokenId={bestBud ?? 1004} onWrong={() => { setThing(null); setWrong("We couldn't open that file. Try exporting it again."); }} /></Suspense>
          : <label className="make__drop"><input type="file" accept=".glb,model/gltf-binary" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} /><b>Put it here</b><span>Choose a GLB file, or drop one in</span></label>}
      </div>
      {state === "done" ? (
        <div className="make__form" role="status">
          <h2>{name.trim()} is on its way</h2>
          <p>We'll look at it, and the answer will show up on this page.</p>
          <button type="button" className="fb-button" onClick={onSent}>See your things</button>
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
          <label>Who made it?
            <input required maxLength={24} pattern="[^@\/]*[^@\/\s][^@\/]*" title="A made-up name, without @ or /" autoComplete="off" value={credit} onChange={(e) => setCredit(e.target.value)} placeholder="mossbyte" />
            <small>Everyone will see this. Make a name up, and don't use your real one.</small>
          </label>
          <label className="make__tick"><input type="checkbox" required checked={mine} onChange={(e) => setMine(e.target.checked)} /><span>I made this myself. Anyone with the pack can use and change it in their games under <a href="https://github.com/edfornieles/finiboo-pack/blob/main/LICENSE.md" target="_blank" rel="noreferrer">the pack's rules</a>, if they say I made it.</span></label>
          <button className="fb-button" disabled={state === "sending"}>{state === "sending" ? "Sending" : email ? "Send it" : "Log in and send it"}</button>
          <p className="make__small">We write back on this page, so you need an account. <Link to="/privacy">Privacy policy</Link></p>
        </form>
      )}
      {asking && !email && <SignInDialog why="So we can tell you if it's in. It's free. Then come back to this page and choose your file again." onClose={() => setAsking(false)} />}
    </div>
  );
}
