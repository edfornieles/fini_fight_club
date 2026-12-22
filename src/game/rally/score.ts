import { starReaction } from "./starReaction";
import { courses, stars, wrap } from "./course";
import { driftTier } from "./handling";
import type { Race } from "./race";
// Original 6/8 chase theme. Bowed chords, plucked bass, flute and a little drum.
export function createScore(ctx: AudioContext) {
  const bus = ctx.createGain();
  bus.gain.value = 0.34;
  bus.connect(ctx.destination);
  const motor = ctx.createOscillator(),
    filter = ctx.createBiquadFilter(),
    level = ctx.createGain();
  motor.type = "sawtooth";
  filter.frequency.value = 280;
  level.gain.value = 0;
  motor.connect(filter).connect(level).connect(bus);
  motor.start();
  const note = (
    type: OscillatorType,
    hz: number,
    at: number,
    duration: number,
    volume: number,
    end = hz,
    attack = 0.015,
  ) => {
    const o = ctx.createOscillator(),
      v = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(hz, at);
    o.frequency.exponentialRampToValueAtTime(end, at + duration);
    v.gain.setValueAtTime(0.0001, at);
    v.gain.linearRampToValueAtTime(volume, at + attack);
    v.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    o.connect(v).connect(bus);
    o.start(at);
    o.stop(at + duration + 0.015);
  };
  const chords = [
    [50, 57, 66],
    [45, 52, 64],
    [47, 54, 62],
    [43, 50, 59],
    [50, 57, 66],
    [42, 49, 57],
    [43, 50, 62],
    [45, 52, 61],
  ];
  const tune = [
    74, 0, 76, 78, 81, 78, 76, 0, 73, 69, 73, 76, 78, 0, 81, 83, 81, 78, 79, 0, 76, 74, 0, 71, 69, 74, 78, 81,
    0, 86, 85, 81, 78, 76, 0, 73, 71, 74, 79, 83, 81, 79, 76, 0, 73, 69, 0, 0,
  ];
  const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
  let squealAt = 0;
  let beat = 0,
    next = 0,
    voiceAt = 0,
    pass = false,
    hurt = false,
    jump = false,
    warn = false,
    tier = 0,
    roll = 0;
  function voice(base: number, up: boolean) {
    const t = ctx.currentTime;
    if (t < voiceAt) return;
    voiceAt = t + 0.62;
    for (let i = 0; i < 3; i++) {
      const f = base * (up ? [0.86, 1, 1.28] : [1.35, 1, 0.83])[i];
      note("sine", f, t + i * 0.09, 0.158, 0.26, f * (up ? 1.36 : 0.67));
      note("triangle", f * 2, t + i * 0.09, 0.13, 0.045, f * 2.24);
    }
  }
  return {
    stop() {
      motor.stop();
      bus.disconnect();
    },
    update(r: Race, id: number, playing: boolean) {
      const t = ctx.currentTime;
      bus.gain.setTargetAtTime(playing ? 0.34 : 0, t, 0.025);
      if (!playing) return;
      const c = r.cars[0],
        speed = c.speed / 40;
      motor.frequency.setTargetAtTime(
        42 + speed * 89 + (r.throttle ? 14 : 0) + (r.boost ? 23 : 0) + Math.sin(t * 26) * 2,
        t,
        0.06,
      );
      level.gain.setTargetAtTime(c.air ? 0.03 : r.throttle ? 0.16 : 0.06, t, 0.05);
      filter.frequency.setTargetAtTime(150 + 370 * speed, t, 0.07);
      const charge = driftTier(r.charge);
      if (charge > tier) {
        const f = [0, 660, 880, 1320][charge];
        note("triangle", f, t, 0.14, 0.19, f * 1.5);
        note("sine", f * 1.5, t + 0.07, 0.17, 0.13);
      }
      tier = charge;
      const click = Math.ceil(c.roulette * 12);
      if (click < roll) note("sine", click ? 520 + (7 - click) * 80 : 1318, t, click ? 0.045 : 0.21, 0.15);
      roll = click;
      const danger = r.shots.some((s) => s.target === 0),
        pitch = 450 + (id % 9) * 31;
      if ((r.bump && !hurt) || (danger && !warn)) voice(pitch, false);
      else if ((r.passed && !pass) || (c.air && !jump)) voice(pitch, true);
      pass = !!r.passed;
      hurt = !!r.bump;
      jump = !!c.air;
      warn = danger;
      // Short, wavering cartoon vowel. Leave room for the driver and the next trail.
      if (t >= squealAt && t >= voiceAt) {
        for (let i = 0; i < stars.length; i++) {
          const gap = wrap(courses[r.track].pickups[i][0] - c.distance);
          if (gap > 16 || starReaction(r, i) !== "scream") continue;
          const f = 590 + (i % 4) * 38,
            volume = 0.16 - gap * 0.005;
          const cry = ctx.createOscillator(),
            envelope = ctx.createGain();
          cry.type = "triangle";
          cry.frequency.setValueAtTime(f, t);
          for (const [dt, ratio] of [
            [0.05, 1.65],
            [0.1, 1.45],
            [0.15, 1.63],
            [0.21, 1.41],
            [0.29, 0.81],
          ])
            cry.frequency.exponentialRampToValueAtTime(f * ratio, t + dt);
          envelope.gain.setValueAtTime(0, t);
          envelope.gain.linearRampToValueAtTime(volume, t + 0.025);
          envelope.gain.linearRampToValueAtTime(volume * 0.8, t + 0.19);
          envelope.gain.linearRampToValueAtTime(0, t + 0.3);
          cry.connect(envelope).connect(bus);
          cry.start(t);
          cry.stop(t + 0.31);
          squealAt = t + 2.2;
          break;
        }
      }
      const unit = r.lap === 3 ? 0.127 : 0.151;
      next = Math.max(next, t);
      while (next < t + 0.22) {
        const k = beat % 48,
          chord = chords[Math.floor(k / 6)],
          m = tune[k];
        if (k % 6 === 0)
          for (const n of chord) note("triangle", hz(n + 12), next, unit * 8, 0.074, hz(n + 12) * 1.003, 0.14);
        if (k % 3 === 0) {
          note("triangle", hz(chord[k % 6 === 0 ? 0 : 1] - 12), next, unit * 3, 0.24);
          note("sine", 126, next, 0.14, 0.23, 44);
        }
        if (m) {
          note("sine", hz(m), next, unit * 2.35, 0.18, hz(m) * 1.006);
          note("triangle", hz(m) * 2, next, unit * 1.4, 0.026);
        } else note("triangle", hz(chord[1] + 12), next, 0.14, 0.12);
        beat++;
        next += unit;
      }
    },
  };
}
