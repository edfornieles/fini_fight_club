/** A back and forth by voice. One press starts it: it hears you out, hands your words over, waits until the answer has
 *  been read, then listens again, until you press stop, go quiet for a while, or leave.
 *  It opens a fresh recogniser for each turn: Chrome on Android has no unbroken listening, and the pause while the
 *  Finiboo talks keeps its babble and the room's chatter out of the conversation. */
export type Rec = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence?: number }>> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
/** off, getting ready, hearing you, or waiting while they think and talk. */
export type Phase = "off" | "opening" | "hearing" | "waiting";
/** Why it stopped by itself: "quiet", or the browser's own word for what went wrong. */
export type Ended = "quiet" | string;

/** With nobody talking for this long, the microphone goes off. */
export const QUIET_MS = 25_000;
const NOISE = /^(u+[hm]+|h+m+|m+h*m+|e+r+m*|a+h+|o+h+|huh)$/i;
/** Nobody stops here on purpose: "I think that", "because", "it was a". The next words belong to it. */
const UNFINISHED = /\b(and|but|or|so|because|cos|if|that|than|the|a|an|to|of|for|with|my|your|is|are|was|like|um+|uh+|er+m*)$/i;
const FATAL = /^(not-allowed|service-not-allowed|audio-capture|language-not-supported)$/;

type Setup = {
  make: () => Rec;
  /** Something to do before each turn's listening. See wakeEars below. */
  ready?: () => Promise<void>;
  lang?: string;
  onPhase: (p: Phase) => void;
  onHeard: (words: string) => void;
  /** A whole message. Call resume() once the answer has been read. */
  onSay: (words: string) => void;
  onEnd: (why: Ended) => void;
  now?: () => number;
};

export class HandsFree {
  private phase: Phase = "off";
  private rec: Rec | null = null;
  private turn = 0;
  private kept = "";
  private lastVoice = 0;
  private quick = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private s: Setup) {}

  get on() { return this.phase !== "off"; }
  private get now() { return (this.s.now ?? Date.now)(); }
  private go(p: Phase) { if (p !== this.phase) { this.phase = p; this.s.onPhase(p); } }

  start() {
    if (this.on) return;
    this.kept = ""; this.quick = 0;
    this.lastVoice = this.now;
    this.open();
  }
  /** Off at once: whatever was half heard is thrown away. */
  stop() {
    this.turn++;
    clearTimeout(this.timer);
    this.rec?.abort();
    this.rec = null;
    this.kept = "";
    this.s.onHeard("");
    this.go("off");
  }
  /** The answer has been read: your turn. */
  resume() {
    if (this.phase !== "waiting") return;
    this.lastVoice = this.now;
    this.open();
  }
  private end(why: Ended) { this.stop(); this.s.onEnd(why); }

  private open() {
    const turn = ++this.turn;
    this.go("opening");
    const listen = () => { if (turn === this.turn && this.on) this.listen(turn); };
    if (this.s.ready) void this.s.ready().then(listen, listen);
    else listen(); // straight away, while the press still counts as a press
  }

  private listen(turn: number) {
    const r = this.s.make(), began = this.now;
    let words = "", sure = 1, trouble = "";
    r.lang = this.s.lang ?? "en-GB";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      if (turn !== this.turn) return;
      const parts = Array.from(e.results, (x) => x[0]);
      words = parts.map((p) => p.transcript).join(" ").replace(/\s+/g, " ").trim();
      sure = Math.max(0, ...parts.map((p) => p.confidence ?? 0));
      if (words) this.lastVoice = this.now;
      this.s.onHeard(`${this.kept} ${words}`.trim());
    };
    r.onerror = (e) => { trouble = e.error ?? ""; };
    r.onend = () => {
      if (turn !== this.turn) return;
      this.rec = null;
      if (FATAL.test(trouble)) return this.end(trouble);
      // 0 means the browser doesn't say how sure it is.
      if (words && !(sure > 0 && sure < 0.4) && !NOISE.test(words)) {
        const all = `${this.kept} ${words}`.trim();
        this.quick = 0;
        if (UNFINISHED.test(all) && all.split(" ").length < 60) { this.kept = all; return this.open(); }
        return this.say(all);
      }
      if (this.kept) return this.say(this.kept); // they left it there after all
      this.s.onHeard("");
      if (this.now - this.lastVoice >= QUIET_MS) return this.end("quiet");
      // A browser that keeps giving up at once isn't going to listen.
      this.quick = this.now - began < 400 ? this.quick + 1 : 0;
      if (this.quick >= 4) return this.end(trouble || "network");
      this.go("opening");
      this.timer = setTimeout(() => { if (turn === this.turn) this.open(); }, 250);
    };
    this.rec = r;
    this.go("hearing");
    try { r.start(); } catch { this.end("network"); }
  }

  private say(words: string) {
    this.kept = "";
    this.go("waiting");
    this.s.onHeard("");
    this.s.onSay(words);
  }
}

const onApple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** iPhones and iPads go deaf after the first listen (WebKit bug 321436, still open in iOS 27). What people report works is a
 *  short spoken phrase before every listen, starting just after it ends, so this says one too quietly to hear. */
export function wakeEars(): (() => Promise<void>) | undefined {
  if (typeof window === "undefined" || !onApple() || !window.speechSynthesis) return undefined;
  return () => new Promise((done) => {
    const u = new SpeechSynthesisUtterance("hm");
    u.volume = 0.01;
    const over = setTimeout(done, 2000);
    u.onend = u.onerror = () => { clearTimeout(over); setTimeout(done, 300); };
    window.speechSynthesis.speak(u);
  });
}
