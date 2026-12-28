import "./versus.css";
export const LiveScore = ({ score: [you, them] }: { score: [number, number] }) => (
  <p className="live-score" aria-label={`You ${you}, your friend ${them}`}>
    You <b>{you}</b>–<b>{them}</b> Friend
  </p>
);
