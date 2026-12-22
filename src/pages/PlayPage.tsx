/** /play: the two games, side by side. Both pay out the same ⭐ Stars. */
import { Link } from "react-router-dom";
import { asset } from "../lib/assetUrl";
import "./playPage.css";

const GAMES = [
  {
    to: "/run",
    name: "Fight Club",
    tag: "Team battles",
    text: "Take your three into a cup of three battles. Win cups to earn Stars and XP.",
    art: asset("/hero/fight_club.webp"),
    tone: "#dff7e6",
  },
  {
    to: "/race",
    name: "Rally",
    tag: "Kart racing",
    text: "Pick a driver and race four rivals round Acornwood. Podiums earn Stars.",
    art: null,
    tone: "#ffe3e8",
  },
];

export function PlayPage() {
  return (
    <main className="play-page">
      <header className="play-page__head">
        <h1>Let's play</h1>
        <p>Every game pays out the same ⭐ Stars. Spend them in the Pantry on treats, gear and packs.</p>
      </header>
      <div className="play-page__grid">
        {GAMES.map((g) => (
          <Link key={g.to} to={g.to} className="play-card" style={{ background: g.tone }}>
            <div className="play-card__art">
              {g.art ? <img src={g.art} alt="" /> : <span aria-hidden>🏎️</span>}
            </div>
            <small>{g.tag}</small>
            <h2>{g.name}</h2>
            <p>{g.text}</p>
            <span className="play-card__go">Play {g.name} →</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
