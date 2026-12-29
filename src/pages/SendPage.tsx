/** /make/send: one place to send us a game (/make/submit), a 3D thing (/make/thing) or anything else (/make/other), and to
 *  see how each is doing. Nothing here puts anything in front of players: see src/lib/sending.ts. */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FooterSection } from "../components/FooterSection";
import { SendDoors } from "../components/SendDoors";
import { FIELDS, removeFiles, type Entry, type Stage, type What } from "../lib/sending";
import { supabase } from "../lib/supabase";
import { useAccount } from "../state/accountStore";
import { SendGame } from "./SendGame";
import { SendOther } from "./SendOther";
import { SendThing } from "./SendThing";
import "../styles/finiboo.css";
import "./make.css";

const FORMS = { game: SendGame, thing: SendThing, other: SendOther }, PAGES: Record<What, string> = { game: "/make/submit", thing: "/make/thing", other: "/make/other" };
const STAGES: Record<Stage, string> = { sent: "Sent. We'll look at it soon.", change: "Nearly. Something needs to change first.", yes: "It's a yes. It goes in with the next version of the pack.", in: "It's in.", no: "Not this one.", out: "It's coming out." };
const said = (e: Entry) => (e.kind === "game" && e.stage === "yes" ? "It's a yes. We'll work out with you how it goes in." : STAGES[e.stage]);

const ABOUT: Record<What, { top: string; more: ReactNode }> = {
  game: {
    top: "Send a link and we'll play it. If it belongs in the Finiboo world, it gets its own button in My Guys.",
    more: (
      <>
        <h2>What we look for</h2>
        <ul>
          <li>It's free, and right for players of 14</li>
          <li>The Finiboos are themselves: same characters, same stats</li>
          <li>It doesn't ask players for their details or let strangers chat</li>
          <li>It's fun the second time</li>
        </ul>
        <h2>Why send the files?</h2>
        <p>If it's a yes, we need them to put your game in. And if you made models, pictures or sounds for it, you can let other people use those in their games too. That part is up to you.</p>
      </>
    ),
  },
  thing: {
    top: "If it goes in the pack, anyone making a Finiboo game can use it, and your name goes with it.",
    more: (
      <>
        <h2>What works</h2>
        <ul>
          <li>One GLB file, up to 5 MB. Blender and most 3D programs can save one</li>
          <li>Under 50,000 triangles. Under 5,000 is better</li>
          <li>One thing, not a whole room</li>
          <li>Soft, chunky shapes sit best next to a Finiboo</li>
        </ul>
      </>
    ),
  },
  other: {
    top: "Music, sounds, moves, textures, a font, a whole set of furniture. If a game could use it, send it.",
    more: (
      <>
        <h2>What works</h2>
        <ul>
          <li>One ZIP, up to 50 MB, with everything inside</li>
          <li>Ordinary files that other people can open, not only the project file</li>
          <li>Moves made on the skeleton in the pack</li>
        </ul>
      </>
    ),
  },
};

export function SendPage({ what }: { what?: What }) {
  const { id, email } = useAccount(), go = useNavigate();
  const [entries, setEntries] = useState<Entry[]>([]), [again, setAgain] = useState<Entry | null>(null), [form, setForm] = useState(0), [wrong, setWrong] = useState("");
  const load = useCallback(async () => {
    if (!email) return setEntries([]);
    const { data } = await supabase.from("library_entries").select(FIELDS).order("sent_at", { ascending: false });
    setEntries((data as Entry[] | null) ?? []);
  }, [email]);
  useEffect(() => { void load(); }, [load, id]);
  async function takeBack(e: Entry) {
    setWrong("");
    const { data: gone, error } = await supabase.rpc("library_take_back", { entry: e.id });
    if (error) return setWrong("That didn't work. Try again in a while.");
    if (gone) await removeFiles(`${id}/${gone}`, e.parts);
    if (again?.id === e.id) setAgain(null);
    void load();
  }
  const Form = what && FORMS[what], mine = again?.kind === what ? again : null;
  return (
    <div className="make">
      <main className={`make__main ${what ? "make__main--submit" : "make__main--send"}`}>
        <div className="make__top">
          <h1>What did you make?</h1>
          <p>{what ? ABOUT[what].top : "Send it here. A person looks at everything, and the answer comes back to this page."}</p>
        </div>
        <div className="make__apply">
          <SendDoors open={what} />
          {Form && <Form key={`${what} ${form} ${mine?.id}`} again={mine} onSent={() => { setAgain(null); setForm((n) => n + 1); void load(); window.scrollTo({ top: 0 }); }} />}
        </div>
        <div className="make__more">
          {entries.length > 0 && (
            <>
              <h2>What you've sent</h2>
              <ul className="make__entries">
                {entries.map((e) => (
                  <li key={e.id}>
                    <b>{e.name}</b>
                    <span>{said(e)}</span>
                    {e.note && <q>{e.note}</q>}
                    <div className="make__choices">
                      {e.stage === "change" && <button type="button" onClick={() => { setAgain(e); go(PAGES[e.kind]); window.scrollTo({ top: 0 }); }}>Send it again</button>}
                      {e.stage !== "out" && <button type="button" onClick={() => void takeBack(e)}>Take it back</button>}
                    </div>
                  </li>
                ))}
              </ul>
              {wrong && <p role="alert">{wrong}</p>}
            </>
          )}
          {what && ABOUT[what].more}
          {what && (
            <>
              <h2>What doesn't work</h2>
              <ul>
                <li>Somebody else's work, character or logo, even if it was free to download</li>
                <li>Anything that isn't right for players of 14</li>
                <li>Your face, your real name or your school in it anywhere</li>
              </ul>
            </>
          )}
          <h2>What happens next</h2>
          <ol>
            <li>A person looks at it. Until then, only you and we can see it.</li>
            <li>You get a yes, a no, or the one thing to change. It shows up here.</li>
            <li>{what === "game" ? "If it's a yes, we connect it to players' Finiboos and Stars with you." : "A yes goes in the next version, with your made-up name."}</li>
          </ol>
          <p>It stays yours. You can take it back whenever you like, and it comes out of the next version. People who already have it can keep using it.</p>
          <p>No pack yet? <Link to="/make">Get it here</Link></p>
        </div>
      </main>
      <FooterSection />
    </div>
  );
}
