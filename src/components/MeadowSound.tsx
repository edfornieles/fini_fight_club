// Soft breeze and bird calls adapted from fini-companion/src/audio.js.
import { useState, useEffect, useRef } from "react";

function startMeadow() {
  const context = new AudioContext();
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.15;
  const source = context.createBufferSource(),
    filter = context.createBiquadFilter(),
    volume = context.createGain();
  source.buffer = buffer;
  source.loop = true;
  filter.type = "lowpass";
  filter.frequency.value = 420;
  volume.gain.value = 0.18;
  source.connect(filter).connect(volume).connect(context.destination);
  source.start();
  function chirp() {
    const now = context.currentTime,
      osc = context.createOscillator(),
      gain = context.createGain();
    osc.frequency.setValueAtTime(1600 + Math.random() * 600, now);
    osc.frequency.exponentialRampToValueAtTime(2900, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(1400, now + 0.18);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.018, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(now + 0.25);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  const visibility = () => {
    if (document.hidden) void context.suspend();
    else void context.resume();
  };
  document.addEventListener("visibilitychange", visibility);
  visibility();
  chirp();
  const interval = window.setInterval(() => {
    if (!document.hidden) chirp();
  }, 3200);
  return () => {
    document.removeEventListener("visibilitychange", visibility);
    clearInterval(interval);
    void context.close();
  };
}

export function MeadowSound() {
  const stop = useRef<() => void>();
  const [enabled, setEnabled] = useState(false);
  useEffect(() => () => stop.current?.(), []);
  if (typeof AudioContext === "undefined") return null;
  return (
    <button
      type="button"
      aria-label="Meadow sounds"
      aria-pressed={enabled}
      title="Birdsong and breeze"
      onClick={() => {
        if (stop.current) {
          stop.current();
          stop.current = undefined;
        } else stop.current = startMeadow();
        setEnabled(!!stop.current);
      }}
    >
      ♫ {enabled ? "On" : "Off"}
    </button>
  );
}
