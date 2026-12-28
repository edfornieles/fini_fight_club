/** Talking over a Finiboo. While it babbles the speech recogniser is shut, because it makes words out of babble, so this
 *  only listens for how loud you are, on the device, with the Finiboo's own voice taken out by the browser. It keeps nothing.
 *  Computers only, and only where the microphone is already allowed: on a phone, opening the microphone this way turns the
 *  voice down and gets in the recogniser's way, so there you tap the microphone instead. */
export class Loud {
  private floor = 0.004;
  private began = 0;
  private since = 0;
  private looks = 0;
  /** One look at how loud it is, at `now` in ms. True once somebody is clearly talking: a click or a knock is too short.
   *  It goes by the clock, not by how many looks, because a busy page looks less often. */
  feed(rms: number, now: number): boolean {
    this.began ||= now;
    const over = rms > Math.max(0.02, this.floor * 3.5), settling = now - this.began < 300;
    if (!over || settling) this.floor += (rms - this.floor) * 0.1;
    if (!over || settling) { this.looks = 0; return false; }
    if (!this.looks++) this.since = now;
    return this.looks > 2 && now - this.since >= 150;
  }
}

let ctx: AudioContext | null = null;
/** Calls back once if somebody talks. Returns a way to stop, which also closes the microphone. */
export function hearsOver(then: () => void): () => void {
  let off = false, stream: MediaStream | null = null, timer = 0;
  const stop = () => { off = true; window.clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); stream = null; };
  void (async () => {
    try {
      if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      if ((await navigator.permissions.query({ name: "microphone" as PermissionName })).state !== "granted" || off) return;
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
      if (off) return stop();
      ctx ??= new AudioContext();
      await ctx.resume();
      if (off) return;
      const ear = ctx.createAnalyser(), wave = new Float32Array(ear.fftSize), loud = new Loud();
      ctx.createMediaStreamSource(stream).connect(ear);
      timer = window.setInterval(() => {
        ear.getFloatTimeDomainData(wave);
        if (!loud.feed(Math.sqrt(wave.reduce((n, x) => n + x * x, 0) / wave.length), performance.now())) return;
        stop(); // the recogniser needs the microphone to itself
        then();
      }, 40);
    } catch { stop(); /* tapping still works */ }
  })();
  return stop;
}
