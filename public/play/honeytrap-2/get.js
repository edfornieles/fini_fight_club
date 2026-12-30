// Fetching with patience, but not for ever. If nothing arrives for a while it asks again, and after three goes it gives up and says so.
export const sleep = (ms) => new Promise((yes) => setTimeout(yes, ms));
const STALL = 12000;
async function ask(url, go, low) {
  const stop = new AbortController(); let t = 0; const still = () => { clearTimeout(t); t = setTimeout(() => stop.abort(), STALL); }; still();
  try {
    const r = await fetch(url, { signal: stop.signal, ...(go ? { cache: "reload" } : {}), ...(low ? { priority: "low" } : {}) }); if (!r.ok) throw new Error(`${r.status} ${url}`);
    if (!r.body?.getReader) return await r.arrayBuffer(); const read = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await read.read(); if (done) break; still(); parts.push(value); n += value.length; }
    const all = new Uint8Array(n); n = 0; for (const p of parts) { all.set(p, n); n += p.length; } return all.buffer;
  } finally { clearTimeout(t); }
}
/** The bytes of a file beside this one. */
export async function bytes(path, low = false) { const url = new URL(path, import.meta.url).href; for (let go = 0; ; go++) { try { return await ask(url, go, low); } catch (e) { if (go === 2) throw e; await sleep(400 + go * 900); } } }
export const json = async (path, low) => JSON.parse(new TextDecoder().decode(await bytes(path, low)));
/** A picture, or null if it won't come. */
export const picture = async (path, type) => { try { const url = URL.createObjectURL(new Blob([await bytes(path)], { type })), i = new Image(); await Promise.race([new Promise((yes, no) => { i.onload = yes; i.onerror = no; i.src = url; }), sleep(8000).then(() => { throw new Error(path); })]); return i; } catch { return null; } };
