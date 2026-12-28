/** Invited to a game without any Finiboos: the first pack from the home page, with who is waiting written above it. */
import { useState } from "react";
import { type Choice, GAMES } from "../../live/table";
import { HomeHero } from "../home/HomeHero";
import { SignInDialog } from "../SignInDialog";
import "../home/home.css";
import "./versus.css";

export default function FirstPack({ dare, onKept }: { dare?: Choice; onKept: () => void }) {
  const [signing, setSigning] = useState(false);
  return (
    <div className="home versus-new">
      <p className="versus-invite">
        <span>
          {dare && <b>{dare === "set" ? "Your friend is waiting" : `${GAMES[dare].name} with your friend`}</b>}
          Open a free pack to join in.
        </span>
        <button type="button" onClick={() => setSigning(true)}>
          Log in
        </button>
      </p>
      <HomeHero favourite={null} onKept={onKept} />
      {signing && <SignInDialog why="Log in and your own Finiboos can play." onClose={() => setSigning(false)} />}
    </div>
  );
}
