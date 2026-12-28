/** Somebody who has just picked a favourite, so it is at home: no adventures yet, for the pictures of the iPhone app: `vite-node widget/scripts/iphone-state.ts`. The same five as the simulator (pretend.ts), never signed in. */
import { roster } from "../../src/game/run/roster";
import { favouriteFood, newHome } from "../../src/world/home";
import { SOMEWHERE } from "../web/src/places";

const t = new Date(), minute = Math.floor(t.getTime() / 60_000) - t.getTimezoneOffset(), finis = [1077, 1068, 1046, 1095, 1003], home = newHome();
const towns = [{ value: "53.79648,-1.54785", label: "Leeds" }, ...SOMEWHERE.filter((p) => /York|Tokyo|Sydney/.test(p.label))];
const big = new Date(t.getTime() + 12 * 86_400_000).toISOString().slice(0, 10);
console.log(JSON.stringify({
  adult: true, finis, favourite: finis[0], met: 0, unwrapped: Math.floor(minute / 1440), finds: ["pond"], kept: { home, waiting: [], joined: false },
  larder: { day: "", treats: home.treats, loves: Object.fromEntries(finis.map((id) => [id, favouriteFood(id)])), fed: {} },
  called: Object.fromEntries(finis.map((id) => [id, roster.find((f) => f.tokenId === id)?.name ?? "Finiboo"])),
  links: { 1077: { source: "weather", config: { ...towns[0], towns } }, 1068: { source: "daylight", config: {} }, 1095: { source: "countdown", config: { value: big, label: "The big day" } } },
}));
