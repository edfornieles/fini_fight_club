/** The form for anything that isn't a game or a single 3D thing: one ZIP and a line about it. */
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { SignInDialog } from "../components/SignInDialog";
import { Credit, RULES, ZipPicker, type PickedZip } from "../components/SendParts";
import { sendFiles, type Entry } from "../lib/sending";
import { supabase } from "../lib/supabase";
import { useAccount } from "../state/accountStore";

export function SendOther({ again, onSent }: { again: Entry | null; onSent: () => void }) {
  const { id, email } = useAccount();
  const [zip, setZip] = useState<PickedZip | null>(null), [name, setName] = useState(again?.name ?? ""), [line, setLine] = useState(again?.line ?? ""), [credit, setCredit] = useState(again?.credit ?? "");
  const [mine, setMine] = useState(false), [asking, setAsking] = useState(false), [state, setState] = useState<"" | "sending" | "done">(""), [wrong, setWrong] = useState("");
  async function send(e: FormEvent) {
    e.preventDefault();
    if (state) return;
    if (!zip) return setWrong("Choose your ZIP first.");
    if (!email) return setAsking(true);
    setState("sending");
    setWrong("");
    const problem = await sendFiles(id!, { zip: zip.file }, (file, has) => supabase.rpc("library_send_any", { what: "other", thing: file, title: name, by_name: credit, words: line, has, again: again?.id ?? null }), again);
    setState(problem ? "" : "done");
    setWrong(problem);
  }
  if (state === "done") return (
    <div className="make__form" role="status">
      <h2>{name.trim()} is on its way</h2>
      <p>We'll look at it, and the answer will show up on this page.</p>
      <button type="button" className="fb-button" onClick={onSent}>See how it's doing</button>
    </div>
  );
  return (
    <>
      <form className="make__form" onSubmit={(e) => void send(e)}>
        <ZipPicker label="Your files" hint="One ZIP with everything inside, up to 50 MB." zip={zip} onPick={setZip} />
        <label>What's it called?
          <input required maxLength={40} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rainy day tunes" />
        </label>
        <label>What is it?
          <input required maxLength={120} pattern=".*\S.*" value={line} onChange={(e) => setLine(e.target.value)} placeholder="Six short loops for a wet afternoon." />
        </label>
        <Credit value={credit} onChange={setCredit} />
        <label className="make__tick"><input type="checkbox" required checked={mine} onChange={(e) => setMine(e.target.checked)} /><span>I made all of this myself. Anyone with the pack can use and change it in their games under <a href={RULES} target="_blank" rel="noreferrer">the pack's rules</a>, if they say I made it.</span></label>
        <button className="fb-button" disabled={state === "sending"}>{state === "sending" ? "Sending" : email ? "Send it" : "Log in and send it"}</button>
        {wrong && <p role="alert">{wrong}</p>}
        <p className="make__small">We write back on this page, so you need an account. <Link to="/privacy">Privacy policy</Link></p>
      </form>
      {asking && !email && <SignInDialog why="So we can tell you if it's in. It's free. Then come back to this page and choose your file again." onClose={() => setAsking(false)} />}
    </>
  );
}
