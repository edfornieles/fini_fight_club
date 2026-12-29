/** /make: download the pack of real Finiboos and build a game with it. The pack is its own GitHub page; pack/ and scripts/pack here make it. */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SendDoors } from "../components/SendDoors";
import { FooterSection } from "../components/FooterSection";
import { supabase } from "../lib/supabase";
import { useAccount } from "../state/accountStore";
import "../styles/finiboo.css";
import "./make.css";

const PACK = "https://github.com/edfornieles/finiboo-pack";

export function MakePage() {
  return (
    <div className="make">
      <img className="make__everyone" src="/make/everyone.webp" width={2400} height={795} alt="Hundreds of Finiboos in 3D, standing in rows: wizards, foxes, dragons, clouds, cooks, acorns and more." />
      <main className="make__main">
        <div className="make__top">
          <h1>What would you make?</h1>
          <p>Here are all 1,038 Finiboos in 3D. Take them and build a game.</p>
          <ToLookAt />
        </div>
        <div className="make__more">
          <h2>In the pack</h2>
          <ul>
            <li>1,038 Finiboos as 3D models, all on the same skeleton. Ask for any of them by name</li>
            <li>A page for finding the one you want, turning it round and saving it</li>
            <li>108 moves, from a wave to a full dance, and every one works on every Finiboo</li>
            <li>85 things in 3D for them to eat, drive and find</li>
            <li>Faces to swap, for every mood</li>
            <li>1,039 Finiboos as pictures, with everything that's on their cards</li>
            <li>Snack Rain, a small game that already works, for you to take apart</li>
          </ul>
          <h2>Not making a web page?</h2>
          <p className="make__whole">Everybody comes as ordinary GLB files for <a href={`${PACK}/archive/refs/heads/everyone.zip`}>Unity, Godot, Unreal and Blender</a>, 1.1 GB. There's a <a href={`${PACK}/archive/refs/heads/everyone-small.zip`}>smaller set for the web</a> too, 470 MB.</p>
          <h2>The deal</h2>
          <ul>
            <li>It's free, for games that are free to play. Say that the characters are Finiboo's.</li>
            <li>Want to charge for your game? <a href="mailto:help@fini.boo">Ask us first</a>.</li>
            <li>Keep it right for players of 14.</li>
          </ul>
        </div>
        <div className="make__apply">
          <div className="make__crowd" aria-hidden="true">{[1004, 1095, 1034, 1068].map((id) => <img key={id} src={`/cards/${id}.webp`} alt="" />)}</div>
          <div className="make__form">
            <img className="make__example" src="/make/snack-rain.jpg" width={1190} height={852} alt="Snack Rain on a phone. Twix, a Finiboo with a yellow mane, runs about a meadow catching acorns and potions and avoiding chillies." />
            <p>Catch the snacks. Mind the chillies. Then open the file and change whatever you like.</p>
            <a className="fb-button" href={`${PACK}/archive/refs/heads/main.zip`}>Download the pack</a>
            <p className="make__small">About 80 MB, best on a computer. It comes from GitHub, where you can <a href={PACK}>look through it first</a> and read <a href={`${PACK}/blob/main/LICENSE.md`}>the rules</a>.</p>
          </div>
        </div>
        <section className="make__send">
          <h2>Made something?</h2>
          <p>Send it to us. If it's a yes, it goes into Finiboo or into the pack, with your name on it.</p>
          <SendDoors />
        </section>
      </main>
      <FooterSection />
    </div>
  );
}

/** Only for whoever decides what goes in the pack (library_lookers): the way to what people have sent. */
function ToLookAt() {
  const { id, email } = useAccount();
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    setLeft(null);
    if (email) void (async () => {
      const { data: looker } = await supabase.rpc("library_looker");
      if (looker !== true) return;
      const { data } = await supabase.rpc("library_waiting");
      if (live && Array.isArray(data)) setLeft(data.filter((w) => w.stage === "sent").length);
    })();
    return () => { live = false; };
  }, [id, email]);
  if (left === null) return null;
  return <Link className="fb-button make__waiting" to="/make/look">{left ? `${left} to look at` : "Nothing new to look at"}</Link>;
}
