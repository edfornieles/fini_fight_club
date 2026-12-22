/** Which banner your team flies, and your own painted banner (kept on this device only). */
import { create } from "zustand";
import { useAccount } from "./accountStore";

type Saved = { id: string; own: string | null };
const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.banner`;
const load = (o: string): Saved => { try { return { id: "acorn", own: null, ...(JSON.parse(localStorage.getItem(key(o)) ?? "null") ?? {}) }; } catch { return { id: "acorn", own: null }; } };

export const useBanner = create<Saved & { owner: string; pick: (id: string) => void; setOwn: (dataUrl: string) => void }>((set, get) => {
  const write = (p: Partial<Saved>) => { set(p); try { localStorage.setItem(key(get().owner), JSON.stringify({ id: get().id, own: get().own })); } catch { /* full */ } };
  return { owner: owner(), ...load(owner()), pick: (id) => write({ id }), setOwn: (own) => write({ own, id: "own" }) };
});
useAccount.subscribe(() => { const o = owner(); if (o !== useBanner.getState().owner) useBanner.setState({ owner: o, ...load(o) }); });

/** Shrink an uploaded picture to a small banner-sized image so it fits in storage. */
export function shrinkImage(file: File, w = 240, h = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d")!;
      const s = Math.max(w / img.width, h / img.height);
      g.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
