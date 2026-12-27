import { useEffect, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { finiModelUrl } from "../../lib/finiAssets";
import { cardPicture } from "../cards/FiniCard";
import { useSwipe } from "../../hooks/useSwipe";

/** How long to look at someone before the next card comes up. */
const LOOK_MS = 1500;

/** Turning over the cards from a pack, in any order. `known`: there is nothing to turn, everyone is already here. */
export function useTurning(ids: number[], { ready, known = false }: { ready: boolean; known?: boolean }) {
  const [turned, setTurned] = useState<number[]>([]);
  const [focus, setFocus] = useState(0);
  const [settled, setSettled] = useState(false);
  const wait = useRef<number>();
  const done = known || (ids.length > 0 && turned.length === ids.length);
  useEffect(() => () => window.clearTimeout(wait.current), []);
  // The last one gets looked at too, before the question of who it will be.
  useEffect(() => {
    if (!done) return setSettled(false);
    const t = window.setTimeout(() => setSettled(true), known ? 0 : LOOK_MS);
    return () => window.clearTimeout(t);
  }, [done, known]);

  function press(i: number) {
    if (!ready) return;
    window.clearTimeout(wait.current);
    setFocus(i);
    if (done || turned.includes(i)) return;
    const now = [...turned, i];
    setTurned(now);
    const next = ids.map((_, k) => (i + 1 + k) % ids.length).find((k) => !now.includes(k));
    if (next !== undefined) wait.current = window.setTimeout(() => setFocus(next), LOOK_MS);
  }
  /** The button: turns the one in front, or the next one still face down. */
  const turnNext = () => press(turned.includes(focus) ? ids.findIndex((_, k) => !turned.includes(k)) : focus);
  const swipe = useSwipe((by) => { if (ready) { window.clearTimeout(wait.current); setFocus((i) => Math.min(ids.length - 1, Math.max(0, i + by))); } });
  return { turned: known ? ids.map((_, i) => i) : turned, focus, setFocus, press, turnNext, swipe, all: done && settled };
}

/** Fetches who is inside while the pack is still being torn. */
export const fetchInside = (ids: number[]) => ids.forEach((id) => { new Image().src = cardPicture(id); });
export const fetchModel = (id: number) => useGLTF.preload(finiModelUrl(id), true);

/** False while the cards are still in the air, so a small screen can show all of them before it goes to the first. */
export function useLanded(out: boolean, known = false) {
  const [landed, setLanded] = useState(known);
  useEffect(() => {
    if (!out || known) return;
    const t = window.setTimeout(() => setLanded(true), 1300);
    return () => window.clearTimeout(t);
  }, [out, known]);
  return landed;
}
