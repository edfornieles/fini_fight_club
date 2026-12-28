/** Finiboos on their way. Most are packed in the app, but the rest are fetched the first time they are needed (Fetched.java),
 *  which takes a moment, and longer with no signal. */
import { create } from "zustand";
import { finiBody } from "./models";

export type Coming = "slow" | "lost";
export const useComing = create<{ on: Record<number, Coming> }>(() => ({ on: {} }));
const tell = (fini: number, how?: Coming) => {
  const { [fini]: was, ...on } = useComing.getState().on;
  if (was !== how) useComing.setState({ on: how ? { ...on, [fini]: how } : on });
};
/** How long to wait before trying again: soon at first, then once a minute. */
export const pause = (tries: number) => Math.min(60, 4 * 2 ** tries) * 1000;

/** Brings a Finiboo, and keeps trying until it is here. Returns a way to stop. */
export function bring(fini: number, onHere: (body: Awaited<ReturnType<typeof finiBody>>) => void) {
  let live = true, tries = 0, again: ReturnType<typeof setTimeout> | undefined;
  const slow = setTimeout(() => tell(fini, "slow"), 2500);
  const go = () => {
    clearTimeout(again);
    again = undefined;
    finiBody(fini).then((body) => { if (live) { stop(); onHere(body); } }, () => {
      if (!live) return;
      clearTimeout(slow);
      tell(fini, "lost");
      again = setTimeout(go, pause(tries++));
    });
  };
  const back = () => { if (again && !document.hidden) go(); }; // looking again is a good moment to try again
  const stop = () => {
    live = false;
    clearTimeout(slow);
    clearTimeout(again);
    document.removeEventListener("visibilitychange", back);
    tell(fini);
  };
  document.addEventListener("visibilitychange", back);
  go();
  return stop;
}

/** What it calls out from the road. */
export const onTheWay = (how: Coming | undefined) =>
  how === "slow" ? "I'm on my way! Give me a minute." : how === "lost" ? "I can't find you without a signal. I'll keep trying." : "";
