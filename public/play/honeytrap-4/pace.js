// Decides when a phone can't keep up. Give it the time between pictures; it says how many levels simpler the picture should get.
// It goes by the middle of the last 24, so one hiccup while something loads doesn't count. A phone in Low Power Mode gives a steady
// 30 pictures a second, and that's fine as it is.
export class Pace {
  constructor() { this.fresh(12); }
  /** After a change, or a new chapter: look again from the start. */
  fresh(n = 14, extra = 0) { this.list = []; this.wait = n; this.sum = 0; this.gone = -extra; }
  /** secs: since the last picture. cap: true when we're holding it at 30 a second ourselves. */
  add(secs, cap = false) {
    if (secs > 1.2) return 0; this.gone += secs; if (this.wait-- > 0 && this.gone < 1) return 0; this.list.push(secs); this.sum += secs; this.wait = 0;
    // Really slow: don't make them sit through it.
    const n = this.list.length; if (n < 24 && n > 3 && (n === 10 || this.sum > 2) && [...this.list].sort((p, q) => p - q)[n >> 1] > .075) { this.fresh(6); return 2; } if (this.list.length < 24) return 0; if (this.list.length > 24) this.list.shift();
    const a = [...this.list].sort((p, q) => p - q), mid = a[12], loose = a[19] - a[4]; if (mid > .046 || (!cap && mid > .026 && loose > .008)) { this.fresh(); return 1; } return 0;
  }
}
