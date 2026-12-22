/**
 * The Fini's diary — recent important events about the thing it represents
 * (Arsenal's last results, Lisbon's week of weather…), each with how it felt.
 */
import { MOOD_META } from "../lib/finiMood";
import type { LinkedMood } from "../hooks/useLinkedMood";

const S = { fontFamily: "'Nunito', system-ui, sans-serif" };

export function FiniDiary({ name, linked }: { name: string; linked: LinkedMood }) {
  if (!linked.linked) return null;
  return (
    <div style={{ ...S, background: "#fff", border: "1.5px solid #f0e0ea", borderRadius: 16, padding: 16 }}>
      <div style={{ fontWeight: 800, fontSize: 16, color: "#3a2a33" }}>📔 {name}'s diary</div>
      <div style={{ fontSize: 13, color: "#8a7a83", marginBottom: 12 }}>
        {linked.subject ? <>What's been happening with <b style={{ color: "#be185d" }}>{linked.subject}</b>, and how it felt.</> : "Recent moods."}
      </div>
      {linked.loading && !linked.diary.length ? (
        <div style={{ fontSize: 13, color: "#b0a0a8" }}>Turning the pages…</div>
      ) : linked.diary.length === 0 ? (
        <div style={{ fontSize: 13, color: "#b0a0a8" }}>Nothing written yet.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column" }}>
          {linked.diary.slice(0, 7).map((e, i) => (
            <div key={i} style={{
              display: "flex", alignItems: "center", gap: 10, padding: "9px 2px",
              borderTop: i ? "1px dashed #f0e0ea" : "none",
            }}>
              <span style={{ fontSize: 20, width: 26, textAlign: "center" }}>{e.emoji}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#3a2a33" }}>{e.text}</div>
                <div style={{ fontSize: 11.5, color: "#a898a2" }}>{e.when}</div>
              </div>
              <span title={MOOD_META[e.mood].label} style={{ fontSize: 16 }}>{MOOD_META[e.mood].emoji}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
