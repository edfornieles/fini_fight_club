import "./versus.css";
/** `solo`: the other side is three Finiboos and not a friend. */
export const LiveScore = ({ score: [you, them], solo }: { score: [number, number]; solo?: boolean }) => (
  <p className="live-score" aria-label={`You ${you}, ${solo ? "them" : "your friend"} ${them}`}>
    You <b>{you}</b>–<b>{them}</b> {solo ? "Them" : "Friend"}
  </p>
);
