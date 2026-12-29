/** /make: download the pack of real Finiboos and build a game with it. The pack is its own GitHub page; pack/ and scripts/pack here make it. */
import { Link } from "react-router-dom";
import { FooterSection } from "../components/FooterSection";
import "../styles/finiboo.css";
import "./make.css";

const PACK = "https://github.com/edfornieles/finiboo-pack";

export function MakePage() {
  return (
    <div className="make">
      <main className="make__main">
        <div className="make__top">
          <h1>What would you make?</h1>
          <p>Here are the real Finiboos. Take them and build a game.</p>
        </div>
        <div className="make__more">
          <h2>In the pack</h2>
          <ul>
            <li>28 Finiboos as 3D models, all on the same skeleton, and <a href={`${PACK}#get-every-finiboo-in-3d`}>the other thousand</a> when you want them</li>
            <li>108 moves, from a wave to a full dance, and every one works on every Finiboo</li>
            <li>Faces to swap, for every mood</li>
            <li>1,039 Finiboos as pictures, with everything that's on their cards</li>
            <li>Snack Rain, a small game that already works, for you to take apart</li>
          </ul>
          <h2>The deal</h2>
          <ul>
            <li>It's free, for games that are free to play. Say that the characters are Finiboo's.</li>
            <li>Want to charge for your game? <a href="mailto:help@fini.boo">Ask us first</a>.</li>
            <li>Keep it right for players of 14.</li>
          </ul>
          <p>Already made something? <Link to="/make/submit">Show us your game</Link></p>
        </div>
        <div className="make__apply">
          <div className="make__crowd" aria-hidden="true">{[1004, 1095, 1034, 1068].map((id) => <img key={id} src={`/cards/${id}.webp`} alt="" />)}</div>
          <div className="make__form">
            <img className="make__example" src="/make/snack-rain.jpg" width={1190} height={852} alt="Snack Rain on a phone. Twix, a Finiboo with a yellow mane, runs about a meadow catching acorns and potions and avoiding chillies." />
            <p>Catch the snacks. Mind the chillies. Then open the file and change whatever you like.</p>
            <a className="fb-button" href={`${PACK}/archive/refs/heads/main.zip`}>Download the pack</a>
            <p className="make__small">About 75 MB, best on a computer. It comes from GitHub, where you can <a href={PACK}>look through it first</a> and read <a href={`${PACK}/blob/main/LICENSE.md`}>the rules</a>.</p>
          </div>
        </div>
      </main>
      <FooterSection />
    </div>
  );
}
