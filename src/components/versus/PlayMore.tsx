/** The same way out of every game: play a friend, or pick something else. The friend picks the game, so neither names one. */
import { Link } from "react-router-dom";
import "./playMore.css";

export const GAMES_PAGE = "/versus?solo", INVITE = "/versus";
export const PlayMore = ({ friend = true, games = true }: { friend?: boolean; games?: boolean }) => (
  <p className="play-more">
    {friend && <Link to={INVITE}>Play a friend</Link>}
    {games && <Link to={GAMES_PAGE}>All games</Link>}
  </p>
);
