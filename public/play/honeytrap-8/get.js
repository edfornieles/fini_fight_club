// Fetching with patience, but not for ever. If nothing arrives for a while it asks again, and after three goes it gives up and says so.
export const sleep = (ms) => new Promise((yes) => setTimeout(yes, ms));
const STALL = 12000;
/** line.film says a film is coming in as it plays: then files come one at a time. line.busy says it's running short: then nothing new starts, and all but the oldest step aside and ask again later. */
export const line = { film: () => false, busy: () => false }; const flying = [];
const room = async () => { while (line.film() && (flying.length || line.busy())) await sleep(150); };
async function ask(url, go, low, tiny) {
  if (!tiny) await room(); const stop = new AbortController(); if (!tiny) flying.push(stop); const aside = setInterval(() => { if (!tiny && flying[0] !== stop && line.busy()) { stop.aside = true; stop.abort(); } }, 250); let t = 0; const still = () => { clearTimeout(t); t = setTimeout(() => stop.abort(), STALL); }; still();
  try {
    const r = await fetch(url, { signal: stop.signal, ...(go ? { cache: "reload" } : {}), ...(low ? { priority: "low" } : {}) }); if (!r.ok) throw new Error(`${r.status} ${url}`);
    if (!r.body?.getReader) return await r.arrayBuffer(); const read = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await read.read(); if (done) break; still(); parts.push(value); n += value.length; }
    const all = new Uint8Array(n); n = 0; for (const p of parts) { all.set(p, n); n += p.length; } return all.buffer;
  } catch (e) { throw stop.aside ? Object.assign(new Error("aside"), { aside: true }) : e; } finally { clearTimeout(t); clearInterval(aside); const i = flying.indexOf(stop); if (i >= 0) flying.splice(i, 1); }
}
/** The bytes of a file beside this one. */
export async function bytes(path, low = false, tiny = false) { const url = new URL(path, import.meta.url).href; for (let go = 0; ; go++) { try { return await ask(url, go, low, tiny); } catch (e) { if (e.aside) { go--; continue; } if (go === 2) throw e; await sleep(400 + go * 900); } } }
export const json = async (path, low) => JSON.parse(new TextDecoder().decode(await bytes(path, low)));
/** A picture, or null if it won't come. */
export const picture = async (path, type) => { try { const url = URL.createObjectURL(new Blob([await bytes(path, false, true)], { type })), i = new Image(); await Promise.race([new Promise((yes, no) => { i.onload = yes; i.onerror = no; i.src = url; }), sleep(8000).then(() => { throw new Error(path); })]); return i; } catch { return null; } };
