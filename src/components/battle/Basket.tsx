import type { ReactNode, Ref } from "react";
import { SNACKS, type SnackId } from "../../game/dojo";
import { ItemIcon } from "../ItemIcon";

/** The basket you carry through a cup. Whatever is in it peeks over the rim and can be pressed. */
export function Basket({ bag, label, verb, onPress, held, last, children }: {
  bag: SnackId[];
  label: string;
  /** What pressing a snack does, for screen readers: "Put back". */
  verb: string;
  onPress: (i: number) => void;
  /** The one lifted out to be given. */
  held?: number | null;
  last?: Ref<HTMLButtonElement>;
  children?: ReactNode;
}) {
  return (
    <div className="basket" role="group" aria-label={label}>
      {bag.map((id, i) => (
        <button
          key={i}
          ref={i === bag.length - 1 ? last : undefined}
          type="button"
          className={held === i ? "is-held" : ""}
          aria-pressed={held === undefined ? undefined : held === i}
          aria-label={`${verb} ${SNACKS[id].name}`}
          onClick={() => onPress(i)}
        >
          <ItemIcon id={id} />
        </button>
      ))}
      {children && <b aria-hidden="true">{children}</b>}
    </div>
  );
}
