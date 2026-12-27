/** Pictures that many cards share, drawn once. */
import { PACK_H, PACK_W, paintPack } from "../../lib/packWrapper";
import type { Fini } from "../../game/run/roster";
import { getCosmosBackdrop } from "../three/RunPortraits";

let foil = "";
/** The foil of a pack, from the middle where it has no crimps. */
export function foilUrl() {
  if (foil) return foil;
  const whole = document.createElement("canvas"), cut = document.createElement("canvas");
  whole.width = PACK_W;
  whole.height = PACK_H;
  paintPack(whole.getContext("2d")!, null);
  cut.width = PACK_W / 2;
  cut.height = 400;
  cut.getContext("2d")!.drawImage(whole, 0, 190, PACK_W, 800, 0, 0, cut.width, cut.height);
  return (foil = `url(${cut.toDataURL("image/webp", 0.9)})`);
}

const scenes = new Map<unknown, string>();
/** Where it is standing. Clans with the same kind of home share one. */
export function backdropUrl(f: Pick<Fini, "clan" | "family">) {
  const at = getCosmosBackdrop("rare", f.clan, f.family)!;
  if (!scenes.has(at)) scenes.set(at, `url(${(at.image as HTMLCanvasElement).toDataURL("image/webp", 0.9)})`);
  return scenes.get(at)!;
}
