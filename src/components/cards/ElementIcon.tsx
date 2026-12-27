/** An element's sign: a white shape on its own colour. */
import { ELEMENTS, type Element } from "../../world/cards";
import { SHAPES } from "./signs";

export const ElementIcon = ({ of, label = true }: { of: Element; label?: boolean }) => (
  <svg className="element" viewBox="0 0 24 24" role={label ? "img" : undefined} aria-label={label ? ELEMENTS[of].name : undefined} aria-hidden={!label}>
    <circle cx="12" cy="12" r="12" fill={ELEMENTS[of].color} />
    <path d={SHAPES[of]} fill="#fff" fillRule="evenodd" />
  </svg>
);
