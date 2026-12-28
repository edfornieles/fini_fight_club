import { useAccount } from "../state/accountStore";
import { sendTrade, useTradeMat } from "../state/tradeMat";

/** One of your three gives up their place to someone from the binder. Nobody loses anything: levels, snacks and gear stay with
 *  each of them. Used by My Guys and by a card in Collection. `moveIn` says whether it went through. */
export function useMoveIn() {
  const swapHere = useAccount((s) => s.swapWithBench), mat = useTradeMat();
  const waiting = mat.online && (mat.busy || !mat.ready);
  async function moveIn(leaving: number, coming: number): Promise<boolean> {
    if (waiting) return false;
    if (mat.online) return !!(await sendTrade({ action: "swap", giving: leaving, wanted: coming }));
    swapHere(leaving, coming);
    return useAccount.getState().starters?.includes(coming) ?? false;
  }
  return { waiting, unreachable: mat.online && !mat.ready && !!mat.error, moveIn };
}
