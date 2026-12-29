/** Whoever has just heard something hard stands quietly with you for a while: no laughing, no jumping, a softer voice.
 *  Only on this page, never kept or sent. */
import { create } from "zustand";

const A_WHILE = 120_000;
export const useGentle = create<{ id: number | null }>(() => ({ id: null }));
let over: ReturnType<typeof setTimeout> | undefined;
export function beGentle(tokenId: number) {
  clearTimeout(over);
  useGentle.setState({ id: tokenId });
  over = setTimeout(() => useGentle.setState({ id: null }), A_WHILE);
}
export const isGentle = (tokenId: number) => useGentle.getState().id === tokenId;
