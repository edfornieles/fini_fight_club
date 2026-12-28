import { MAX_ENERGY } from "../../game/energy";

/** How much energy they have left: five stitches, the same as along their cushion in My Guys. */
export const Stitches = ({ left }: { left: number }) => (
  <span className="them__energy" role="img" aria-label={`Energy, ${left} of ${MAX_ENERGY}`}>{Array.from({ length: MAX_ENERGY }, (_, n) => <i key={n} className={n < left ? "is-on" : ""} />)}</span>
);
