/** Invited without any Finiboos: the same first steps as on the front page, and then the friend. */
import { useState } from "react";
import { HomeHero } from "../home/HomeHero";
import { SignInDialog } from "../SignInDialog";
import "../home/home.css";
import "./versus.css";

export default function FirstPack({ invited, onKept }: { invited: boolean; onKept: () => void }) {
  const [signing, setSigning] = useState(false);
  return (
    <div className="home versus-new">
      <p className="versus-invite">
        <b>{invited ? "A friend wants to play you" : "Playing a friend"}</b>
        <button type="button" onClick={() => setSigning(true)}>
          Log in
        </button>
      </p>
      <HomeHero favourite={null} onKept={onKept} />
      {signing && <SignInDialog why="Log in and your own Finiboos can play." onClose={() => setSigning(false)} />}
    </div>
  );
}
