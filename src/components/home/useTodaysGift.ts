/** Today's gift, held out by your favourite at the top of the home page. The same gift as on its own page and in the app
 *  (src/world/home.ts), so taking it in one place takes it everywhere. */
import { useCallback, useEffect, useRef, useState } from "react";
import { burstSound, chargeSound } from "../../lib/packSound";
import { STREAK_GIFTS, useDaily } from "../../state/dailyStore";
import { POP_AT } from "../battle/pop";
import { giftWords, mainThing } from "../fini/treats";
import { questionFor } from "../../world/questions";

export function useTodaysGift(favourite: number | null) {
  const ready = useDaily((s) => s.gift.ready), day = useDaily((s) => s.gift.day);
  /** The one being opened: already theirs, and about to pop. */
  const [opening, setOpening] = useState<number | null>(null), [told, setTold] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const take = useCallback(() => {
    const got = useDaily.getState().claim();
    if (!got) return;
    const next = (got.day % 7) + 1;
    setOpening(got.day);
    chargeSound();
    const later = (f: () => void, s: number) => timers.current.push(window.setTimeout(f, s * 1000));
    later(() => {
      burstSound();
      setTold(`${giftWords(got.day)}. ${got.day === 7 ? "Seven days in a row. Look at us." : `Come back tomorrow and it's ${giftWords(next, false)}.`} Now, I've been wondering. ${questionFor()}`);
    }, POP_AT);
    later(() => setOpening(null), POP_AT + 0.8);
  }, []);
  const held = favourite === null ? null : opening ?? (ready ? day : null);
  return { held, thing: held && mainThing(STREAK_GIFTS[held - 1]), opening: opening !== null, take, told };
}
