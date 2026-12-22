import { lazy, Suspense, useEffect, useState } from "react";
import { asset } from "../lib/assetUrl";
import type { FiniLiveMood } from "../lib/finiMood";
import type { FiniPropKind } from "../components/three/FiniProps";
import { FINI_ANIMATIONS_URL, FINI_BATTLE_CLIPS } from "../lib/finiAssets";
import { useFiniBackground } from "../hooks/useFiniBackground";

// Fully isolated from FiniModel / FiniStage / Explore. A broken experimental
// clip here can only break THIS page — never the live mood system.
const AnimLabStage = lazy(() => import("../components/three/AnimLabStage"));

type ClipEntry = { label: string; clip: string; url: string; face: FiniLiveMood };
type ClipGroup = { title: string; clips: ClipEntry[] };

// Mood clips ship as individual local GLBs (public/anim). Battle clips live in
// the single R2 bundle (all_animations-opt.glb) and are selected by name.
const moodUrl = (clip: string) => asset(`/anim/${clip}.glb`);
const m = (label: string, clip: string, face: FiniLiveMood): ClipEntry => ({ label, clip, url: moodUrl(clip), face });

const GROUPS: ClipGroup[] = [
  { title: "🛠 Made in Blender (new)", clips: [
    m("walk", "fin_custom_walk", "happy"),
    m("run", "fin_custom_run", "happy"),
    m("jump", "fin_custom_jump", "happy"),
    m("catch & throw", "fin_custom_catch_throw", "happy"),
    m("eat", "fin_custom_eat", "happy"),
    m("faces (rig demo)", "fin_custom_faces", "happy"),
  ]},
  { title: "😀 Happy / great", clips: [
    m("happy workout", "fin_happy_workout", "happy"),
    m("dance", "fin_dance", "happy"),
    m("dancing w/ stars", "fin_dancingwithstars", "happy"),
    m("huge surprise", "fin_hugesurprise", "happy"),
  ]},
  { title: "😐 Neutral", clips: [
    m("neutral workout", "fin_neutral_workout", "neutral"),
    m("neutral idle", "fin_neutral_idle", "neutral"),
    m("bored", "fin_bored", "neutral"),
    m("hungry stomach", "fin_hungrystomach", "neutral"),
  ]},
  { title: "🙁 Sad", clips: [
    m("sad workout", "fin_sad_workout", "sad"),
    m("mope", "fin_mope", "sad"),
    m("angry", "fin_angry", "angry"),
    m("cough", "fin_cough", "sad"),
    m("distress sway", "fin_distresssway", "sad"),
  ]},
  { title: "🤢 Very sad / dying", clips: [
    m("supersad workout", "fin_supersad_workout", "sick"),
    m("near dead", "fin_neardead", "sick"),
    m("rain crying", "fin_raincrying", "sick"),
    m("rain desperate", "fin_raindesperate", "sick"),
    m("rolling in rain", "fin_rollingaroundtherain", "sick"),
    m("banging head", "fin_banginghead", "sick"),
  ]},
  // Newly converted Sad-rig library (assimp rescue pipeline on Blender 4.2).
  { title: "🆕 Sad library (new)", clips: [
    m("🤢 vomit little", "fin_vomit_little", "sick"),
    m("🤮 vomit badly", "fin_vomit_badly", "sick"),
    m("👋 wave", "fin_wave", "sad"),
    m("🚶 walk", "fin_walk", "sad"),
    m("🥶 shiver", "fin_shiver", "sick"),
    m("📺 watching tv", "fin_watchingtv", "neutral"),
    m("☁️ cloud over", "fin_cloud", "sad"),
    m("🌪 thrown by storm", "fin_throwstorm", "sick"),
  ]},
  // Newly converted Happy-rig library (assimp rescue pipeline, Blender 4.2).
  { title: "🆕 Happy library (new)", clips: [
    m("🦘 jump", "fin_happy_jump", "happy"),
    m("👋 jump wave", "fin_happy_jumpwave", "happy"),
    m("🕊 flying", "fin_happy_flying", "happy"),
    m("🙂 happy idle", "fin_happy_idle2", "happy"),
    m("🦋 butterfly", "fin_happy_butterfly", "happy"),
    m("💃 dance sequence", "fin_happy_dancesequence", "happy"),
    m("🚶 happy walk", "fin_happy_walk", "happy"),
    m("📺 happy tv", "fin_happy_watchingtv", "happy"),
    m("🤩 super-happy jump wave", "fin_superhappy_jumpwave", "happy"),
  ]},
  // Newly converted very-sad / on-floor library.
  { title: "🆕 Very-sad library (new)", clips: [
    m("🤮 vomit badly (floor)", "fin_vomit_badly_floor", "sick"),
    m("🤢 vomit little (floor)", "fin_vomit_little_floor", "sick"),
    m("💀 dying", "fin_dying", "sick"),
    m("😞 supersad idle", "fin_supersad_idle", "sick"),
    m("🛌 supersad laying", "fin_supersad_laying", "sick"),
  ]},
  // Newly converted Neutral-rig library (assimp rescue pipeline, Blender 4.2).
  { title: "🆕 Neutral library (new)", clips: [
    m("🥶 little cold", "fin_neutral_littlecold", "neutral"),
    m("🦋 butterfly", "fin_neutral_butterfly", "neutral"),
    m("🕊 flying", "fin_neutral_flying", "neutral"),
    m("😐 neutral idle", "fin_neutral_idle2", "neutral"),
    m("🦘 jump", "fin_neutral_jump", "neutral"),
    m("🥱 yawn", "fin_neutral_yawn", "neutral"),
    m("📺 watching tv", "fin_neutral_watchingtv", "neutral"),
    m("😪 sleepy eyes", "fin_neutral_sleepyeyes", "neutral"),
    m("🚶 walk", "fin_neutral_walk", "neutral"),
    m("👋 wave", "fin_neutral_wave", "neutral"),
  ]},
  // Battle clips — all 48 from the R2 bundle, selected by name.
  { title: "⚔️ Battle (R2 bundle)", clips: FINI_BATTLE_CLIPS.map((clip) => ({
    label: clip.replace("fin_battle_", ""),
    clip,
    url: FINI_ANIMATIONS_URL,
    face: "neutral" as FiniLiveMood,
  })) },
];

const ALL = GROUPS.flatMap(g => g.clips);
const ENTRY_OF = new Map(ALL.map(c => [c.clip, c] as const));
const TOTAL = ALL.length;

// ── Sign-off persistence (per clip: approved / rejected / untouched) ─────────
type Verdict = "ok" | "bad";
const SIGNOFF_KEY = "fini-anim-signoff-v1";
function loadSignoff(): Record<string, Verdict> {
  try { return JSON.parse(localStorage.getItem(SIGNOFF_KEY) || "{}"); } catch { return {}; }
}

export function AnimLabPage() {
  const [tokenInput, setTokenInput] = useState("4104");
  const [tokenId, setTokenId] = useState("4104");
  const [clip, setClip] = useState("fin_neutral_idle");
  const [prop, setProp] = useState<FiniPropKind | null>(null);
  const [rainOn, setRainOn] = useState(false);
  const [fwOn, setFwOn] = useState(false);
  const [sunnyOn, setSunnyOn] = useState(false);
  const [coldOn, setColdOn] = useState(false);
  const [stormOn, setStormOn] = useState(false);
  const [moneyOn, setMoneyOn] = useState(false);
  const [vomitOn, setVomitOn] = useState(false);
  const [signoff, setSignoff] = useState<Record<string, Verdict>>(loadSignoff);
  // Rain auto-shows for rain clips; fireworks auto-show for dance clips; the
  // toggles force either on/off for any clip.
  const rain = rainOn || /rain/i.test(clip);
  const fireworks = fwOn || /dance/i.test(clip);
  const cold = coldOn || /littlecold|shiver/i.test(clip);
  const storm = stormOn || /throwstorm|cloud/i.test(clip);
  const vomit = vomitOn || /vomit/i.test(clip);
  // The loaded Fini's own metadata background colour (tints the stage).
  const finiBg = useFiniBackground(tokenId);
  const stageBg = finiBg ?? "#0e0f12";

  const entry = ENTRY_OF.get(clip);
  const mood: FiniLiveMood = entry?.face ?? "happy";
  const clipUrl = entry?.url ?? moodUrl(clip);

  useEffect(() => {
    try { localStorage.setItem(SIGNOFF_KEY, JSON.stringify(signoff)); } catch { /* quota */ }
  }, [signoff]);

  const approved = Object.values(signoff).filter(v => v === "ok").length;
  const rejected = Object.values(signoff).filter(v => v === "bad").length;
  const reviewed = approved + rejected;

  function setVerdict(c: string, v: Verdict) {
    setSignoff(s => ({ ...s, [c]: v }));
  }
  function jumpNextUnreviewed(from: string) {
    const idx = ALL.findIndex(c => c.clip === from);
    for (let i = 1; i <= ALL.length; i++) {
      const cand = ALL[(idx + i) % ALL.length];
      if (!signoff[cand.clip]) { setClip(cand.clip); return; }
    }
  }
  function copyApproved() {
    const list = ALL.filter(c => signoff[c.clip] === "ok").map(c => c.clip);
    navigator.clipboard?.writeText(JSON.stringify(list, null, 2)).catch(() => {});
  }

  const PROP_OPTS: { label: string; kind: FiniPropKind | null }[] = [
    { label: "none", kind: null },
    { label: "⚽ football", kind: "football" },
    { label: "🎄 christmas tree", kind: "christmas_tree" },
    { label: "🏆 trophy", kind: "trophy" },
    { label: "🎈 balloon", kind: "balloon" },
    { label: "📺 tv", kind: "tv" },
    { label: "🎮 remote", kind: "remote" },
    { label: "📱 phone", kind: "phone" },
    { label: "🍄 mushroom", kind: "mushroom" },
    { label: "🌼 flower", kind: "flower" },
    { label: "🛋 cushion", kind: "cushion" },
    { label: "🎁 gift", kind: "gift" },
  ];

  const dot = (v?: Verdict) => v === "ok" ? "✓ " : v === "bad" ? "✗ " : "";

  return (
    <div style={{ padding: 24, fontFamily: "system-ui, sans-serif", color: "#111" }}>
      <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Animation Lab</h1>
      <p style={{ marginTop: 4, color: "#555", fontSize: 13 }}>
        {TOTAL} Fini-rig clips ({ALL.filter(c => c.url !== FINI_ANIMATIONS_URL).length} local mood · {FINI_BATTLE_CLIPS.length} battle from R2).
        Pick a token, step through each clip, and sign it off. Progress is saved on this device.
      </p>

      {/* Review progress + actions */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "10px 0", flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, fontWeight: 800 }}>
          Reviewed {reviewed}/{TOTAL} · <span style={{ color: "#16a34a" }}>{approved} ✓</span> · <span style={{ color: "#dc2626" }}>{rejected} ✗</span>
        </span>
        <div style={{ flex: 1, maxWidth: 320, height: 8, background: "#eee", borderRadius: 99, overflow: "hidden" }}>
          <div style={{ width: `${(reviewed / TOTAL) * 100}%`, height: "100%", background: "#16a34a" }} />
        </div>
        <button type="button" onClick={copyApproved}
          style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #16a34a", background: "#16a34a", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
          Copy approved list
        </button>
        <button type="button" onClick={() => { if (confirm("Reset all sign-off marks?")) setSignoff({}); }}
          style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #ccc", background: "#fff", color: "#666", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
          Reset
        </button>
      </div>

      <div style={{ display: "flex", gap: 12, alignItems: "center", margin: "12px 0 12px" }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Token ID</span>
        <input
          type="number" min={0} max={9999} value={tokenInput}
          onChange={(e) => setTokenInput(e.target.value)}
          style={{ padding: "6px 8px", border: "1px solid #ccc", borderRadius: 6, width: 90 }}
        />
        <button type="button"
          onClick={() => setTokenId(String(Math.max(0, Math.min(9999, Number(tokenInput) || 0))))}
          style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #333", background: "#111", color: "#fff", cursor: "pointer" }}>
          Load
        </button>
        <span style={{ fontSize: 12, color: "#777" }}>token #{tokenId} · {clip}</span>
        {finiBg && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: "#777" }}>
            <span style={{ width: 14, height: 14, borderRadius: 3, background: finiBg, border: "1px solid #ccc", display: "inline-block" }} />
            {finiBg}
          </span>
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginBottom: 14 }}>
        {GROUPS.map(g => (
          <div key={g.title} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#444" }}>{g.title}</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, maxWidth: 300 }}>
              {g.clips.map(c => {
                const v = signoff[c.clip];
                const active = clip === c.clip;
                const border = v === "ok" ? "#16a34a" : v === "bad" ? "#dc2626" : active ? "#111" : "#ccc";
                return (
                  <button key={c.clip} type="button" onClick={() => setClip(c.clip)}
                    style={{
                      padding: "5px 9px", borderRadius: 6, cursor: "pointer", fontSize: 11, fontWeight: 700,
                      border: `1.5px solid ${border}`,
                      background: active ? "#111" : v === "ok" ? "#eafaf0" : v === "bad" ? "#fdecec" : "#fff",
                      color: active ? "#fff" : "#333",
                    }}>
                    {dot(v)}{c.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#444" }}>Prop</span>
        {PROP_OPTS.map(o => (
          <button key={o.label} type="button" onClick={() => setProp(o.kind)}
            style={{
              padding: "5px 10px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700,
              border: prop === o.kind ? "1px solid #111" : "1px solid #ccc",
              background: prop === o.kind ? "#111" : "#fff",
              color: prop === o.kind ? "#fff" : "#333",
            }}>
            {o.label}
          </button>
        ))}
        <span style={{ width: 12 }} />
        <span style={{ fontSize: 12, fontWeight: 700, color: "#444" }}>VFX</span>
        <button type="button" onClick={() => setRainOn(v => !v)}
          style={{
            padding: "5px 10px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700,
            border: rain ? "1px solid #2563eb" : "1px solid #ccc",
            background: rain ? "#2563eb" : "#fff",
            color: rain ? "#fff" : "#333",
          }}>
          🌧 rain{!rainOn && /rain/i.test(clip) ? " (auto)" : ""}
        </button>
        <button type="button" onClick={() => setFwOn(v => !v)}
          style={{
            padding: "5px 10px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700,
            border: fireworks ? "1px solid #db2777" : "1px solid #ccc",
            background: fireworks ? "#db2777" : "#fff",
            color: fireworks ? "#fff" : "#333",
          }}>
          🎆 fireworks{!fwOn && /dance/i.test(clip) ? " (auto)" : ""}
        </button>
        <button type="button" onClick={() => setSunnyOn(v => !v)}
          style={{
            padding: "5px 10px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700,
            border: sunnyOn ? "1px solid #f59e0b" : "1px solid #ccc",
            background: sunnyOn ? "#f59e0b" : "#fff",
            color: sunnyOn ? "#fff" : "#333",
          }}>
          ☀️ sunbeams
        </button>
        <button type="button" onClick={() => setColdOn(v => !v)}
          style={{
            padding: "5px 10px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700,
            border: cold ? "1px solid #38bdf8" : "1px solid #ccc",
            background: cold ? "#38bdf8" : "#fff",
            color: cold ? "#fff" : "#333",
          }}>
          ❄️ cold{!coldOn && /littlecold|shiver/i.test(clip) ? " (auto)" : ""}
        </button>
        <button type="button" onClick={() => setStormOn(v => !v)}
          style={{
            padding: "5px 10px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700,
            border: storm ? "1px solid #475569" : "1px solid #ccc",
            background: storm ? "#475569" : "#fff",
            color: storm ? "#fff" : "#333",
          }}>
          ⛈ storm{!stormOn && /throwstorm|cloud/i.test(clip) ? " (auto)" : ""}
        </button>
        <button type="button" onClick={() => setMoneyOn(v => !v)}
          style={{
            padding: "5px 10px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700,
            border: moneyOn ? "1px solid #16a34a" : "1px solid #ccc",
            background: moneyOn ? "#16a34a" : "#fff",
            color: moneyOn ? "#fff" : "#333",
          }}>
          💸 money
        </button>
        <button type="button" onClick={() => setVomitOn(v => !v)}
          style={{
            padding: "5px 10px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700,
            border: vomit ? "1px solid #84a017" : "1px solid #ccc",
            background: vomit ? "#84a017" : "#fff",
            color: vomit ? "#fff" : "#333",
          }}>
          🤮 vomit{!vomitOn && /vomit/i.test(clip) ? " (auto)" : ""}
        </button>
      </div>

      {/* Sign-off bar for the CURRENT clip */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ fontSize: 13, fontWeight: 800 }}>Sign off “{entry?.label ?? clip}”:</span>
        <button type="button" onClick={() => { setVerdict(clip, "ok"); jumpNextUnreviewed(clip); }}
          style={{ padding: "7px 16px", borderRadius: 8, border: "none", background: "#16a34a", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>
          ✓ Approve &amp; next
        </button>
        <button type="button" onClick={() => { setVerdict(clip, "bad"); jumpNextUnreviewed(clip); }}
          style={{ padding: "7px 16px", borderRadius: 8, border: "none", background: "#dc2626", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>
          ✗ Reject &amp; next
        </button>
        {signoff[clip] && (
          <span style={{ fontSize: 12, color: "#888" }}>
            current: {signoff[clip] === "ok" ? "approved ✓" : "rejected ✗"}
          </span>
        )}
      </div>

      <div style={{ width: "100%", height: "58vh", background: stageBg, borderRadius: 12, overflow: "hidden", transition: "background 0.4s" }}>
        <Suspense fallback={<div style={{ padding: 16, color: "#bbb" }}>Loading 3D…</div>}>
          <AnimLabStage tokenId={tokenId} clipUrl={clipUrl} clipName={clip} mood={mood} prop={prop} rain={rain} background={finiBg} fireworks={fireworks} sunny={sunnyOn} cold={cold} storm={storm} money={moneyOn} vomit={vomit} />
        </Suspense>
      </div>
    </div>
  );
}
