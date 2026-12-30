// "Should we make them as soft toys?" under Share on the last card. "I want one" opens the website's page about them (honeyHost.toys). Hidden when the website doesn't offer it.
import { SPY, BOSS } from "./names.js";
import { host } from "./share.js";
import * as A from "./sound.js";
export function toys(after) {
  if (typeof host?.toys !== "function") return; const d = document.createElement("div"); d.className = "toy";
  d.innerHTML = `<img src="${new URL("ph/pair-small.webp", import.meta.url).href}" alt="${SPY} and ${BOSS} as soft toys"><div><b>Should we make them as soft toys?</b><button type="button">I want one</button></div>`;
  d.querySelector("button").addEventListener("click", async (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; A.pause(true); try { await host.toys(); } catch {} A.pause(false); b.disabled = false; b.focus({ preventScroll: true }); }); after.after(d);
}
