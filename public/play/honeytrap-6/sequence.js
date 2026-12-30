// Runs a story made of separate pieces: dramas and games, one after the other. It knows nothing about what's inside them.
// A piece is { id, name, kind: "drama" | "game", run(ctx), video?, until? }. Give a drama a video address and the finished film plays instead of the live scene.
// video can also be a function that picks the address, for a film that depends on how things went.
// If a piece breaks, the story goes on to the next one.
// until names the piece the film leads into, when one film covers several scenes. If the film can't play, the live scenes do.
export const GONE = Symbol("gone");
export class Sequence {
  constructor(steps, { enter, video, done } = {}) { Object.assign(this, { steps, enter, video, done }); this.turn = 0; this.at = -1; }
  /** A piece holds on to its ctx. Once another piece starts, everything the old one is waiting for stops. */
  async from(i) {
    const mine = ++this.turn, ctx = { get live() { return mine === seq.turn; }, check: () => { if (mine !== seq.turn) throw GONE; } }, seq = this; this.stop?.();
    try { for (let k = i; k < this.steps.length; k++) { const s = this.steps[k]; this.at = k; await this.enter?.(s, k); ctx.check(); const film = typeof s.video === "function" ? s.video() : s.video; if (film && this.video && await this.video(film, ctx, s)) { ctx.check(); if (s.until) k = this.steps.findIndex((q) => q.id === s.until) - 1; } else { ctx.check(); try { await s.run(ctx); } catch (e) { if (e === GONE || k === this.steps.length - 1) throw e; console.warn(s.id, e); } } ctx.check(); } this.done?.(); } catch (e) { if (e !== GONE) throw e; }
  }
  go(id) { return this.from(this.steps.findIndex((s) => s.id === id)); }
  skip() { return this.from(Math.min(this.at + 1, this.steps.length - 1)); }
  again() { return this.from(this.at); }
  get now() { return this.steps[this.at]; }
}
