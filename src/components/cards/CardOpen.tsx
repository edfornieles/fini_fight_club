/** One card out of its pocket: tip it, turn it over, and do things with whoever is on it. */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { displayFiniName } from "../../state/finiNamesStore";
import type { Slot } from "./arrange";
import { FiniCard } from "./FiniCard";
import "./binder.css";

export function CardOpen({ slot, onStep, onClose, children }: { slot: Slot; onStep?: (by: 1 | -1) => void; onClose: () => void; children?: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null), [back, setBack] = useState(false);
  const name = displayFiniName(slot.fini);
  useEffect(() => { box.current?.showModal(); }, []);
  useEffect(() => setBack(false), [slot.fini.tokenId]);
  const keys = (e: KeyboardEvent) => { if (e.key === "ArrowRight") onStep?.(1); else if (e.key === "ArrowLeft") onStep?.(-1); };
  return (
    <dialog ref={box} className="card-open" aria-label={name} onClose={onClose} onKeyDown={keys} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
      <div className="card-open__in">
        <button type="button" className="card-open__card" aria-label={back ? "See the front" : "Turn it over"} onClick={() => setBack(!back)}>
          <FiniCard key={slot.fini.tokenId} fini={slot.fini} level={slot.level} back={back} tilt alive />
        </button>
        <div className="card-open__side">
          {children}
          <div className="card-open__nav">
            {onStep && <><button type="button" onClick={() => onStep(-1)}>Back</button><button type="button" onClick={() => onStep(1)}>Next</button></>}
            <button type="button" onClick={() => box.current?.close()}>Close</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
