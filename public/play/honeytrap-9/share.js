// The Share button on the last card, and talking to the website when the game runs inside it (window.parent.honeyHost).
import { SHARE } from "./names.js";
export const host = (() => { try { return window.parent !== window && window.parent.honeyHost || null; } catch { return null; } })();
/** Starts again from the top. Inside the website it's the whole page that starts again, so a newer version of the game is found if there is one. */
export const afresh = () => { try { if (host) { window.parent.location.reload(); return; } } catch {} location.reload(); };
/** One more for the website's daily totals. Nothing about who. */
export const count = (what) => { try { host?.count?.(what); } catch {} };
/** Tells the website a game has ended. Shows the Stars it paid, if it paid any. */
export async function report(game, won, chips) { if (!host?.done) return; try { const n = await host.done({ game, won: !!won, chips: Number(chips) || 0 }); if (n > 0) { const e = document.createElement("div"); e.id = "paid"; e.textContent = `+${n} Stars`; document.body.append(e); setTimeout(() => e.remove(), 2600); } } catch {} }
const pic = (src) => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = new URL(src, import.meta.url).href; });
const base = () => host?.link || SHARE.link, address = () => base().replace(/^https?:\/\//, "").replace(/\/$/, "");
/** The front page, 1080 by 1350: the same whoever plays, apart from the photo (win, lose or bin) and a line across it, if there is one. */
export async function frontPage(photo, line) {
  const [im] = await Promise.all([pic(`ph/share-${photo}.webp`), document.fonts.load("700 60px Fam")]), W = 1080, H = 1350, m = 50, w = W - m * 2, c = document.createElement("canvas"), g = c.getContext("2d"); c.width = W; c.height = H; g.fillStyle = "#fffaf0"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic";
  const put = (t, x, y, size, color, gap, weight = 700) => { g.font = `${weight} ${size}px Fam`; g.letterSpacing = gap * size + "px"; g.fillStyle = color; g.fillText(t, x, y); };
  put("The Daily Fini", m, 112, 71, "#211a24", -.04); g.fillRect(m, 130, w, 7); put("HONEY TRAP", m, 296, 163, "#c8203f", -.055); put("SPECIAL", m, 436, 163, "#c8203f", -.055);
  const y = 470, h = 716, k = Math.max(w / im.width, h / im.height), a = w / k, b = h / k; g.drawImage(im, (im.width - a) / 2, (im.height - b) / 2, a, b, m, y, w, h);
  if (line) { let z = 62; do { g.font = `700 ${z}px Fam`; g.letterSpacing = -.03 * z + "px"; z -= 2; } while (g.measureText(line).width > w - 70 && z > 30); g.fillStyle = "#c8203f"; g.fillRect(m, y + h - 104, w, 104); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(line, m + 35, y + h - 50); g.textBaseline = "alphabetic"; }
  put("Read all about it!", m, 1284, 59, "#211a24", -.03); const t = address(); let s = 36; do { g.font = `700 ${s}px Fam`; g.letterSpacing = "0px"; if (g.measureText(t).width < 430) break; s -= 2; } while (s > 18); const tw = g.measureText(t).width, bw = tw + 72; g.fillStyle = "#5b3fe0"; g.beginPath(); g.roundRect(W - m - bw, 1222, bw, 84, 42); g.fill(); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(t, W - m - bw + 36, 1266);
  const blob = await new Promise((yes) => c.toBlob(yes, "image/jpeg", .92)); return new File([blob], "honey-trap.jpg", { type: "image/jpeg" });
}
/** What's sent. The link is part of the words, because apps often drop a link that travels beside a picture. It carries a score to beat and nothing about the player. */
export const parcel = (say, chips) => { const n = Math.max(0, Math.round(Number(chips) || 0)); return { text: `${say} ${base()}${n ? "?beat=" + n : ""}` }; };
/** Makes the button work. The picture is made straight away, because a phone only opens its menu during a tap. */
export function shares(button, note, { say, photo, line, chips }) {
  const what = parcel(say, chips), word = button.querySelector("span"); let file = null; frontPage(photo, line).then((f) => { file = f; button.dataset.ready = "1"; }).catch(() => {});
  const phone = matchMedia("(pointer:coarse)").matches && !!navigator.share;
  const copy = async () => { let copied = true; try { await navigator.clipboard.writeText(what.text); } catch { const t = document.createElement("textarea"); t.value = what.text; document.body.append(t); t.select(); try { copied = document.execCommand("copy"); } catch { copied = false; } t.remove(); } if (file) { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } note.textContent = copied ? (file ? "Link copied and picture saved" : "Link copied") : what.text; word.textContent = copied ? "Copied" : "Share"; setTimeout(() => { word.textContent = "Share"; }, 2400); };
  button.addEventListener("click", async () => { count("share"); if (!phone) return copy(); try { const all = file && navigator.canShare?.({ files: [file] }) ? { ...what, files: [file] } : what; await navigator.share(all); } catch (e) { if (e?.name !== "AbortError") await copy(); } });
}
