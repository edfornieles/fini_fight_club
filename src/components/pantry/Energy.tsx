import { MAX_ENERGY } from "../../game/energy";
/** How much energy somebody has left, as small lights. */
export const Energy = ({ of }: { of: number }) => (
  <i className="energy" aria-hidden="true">{Array.from({ length: MAX_ENERGY }, (_, i) => <i key={i} className={i < of ? "is-on" : ""} />)}</i>
);
