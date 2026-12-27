/**
 * "Connect your Fini to…" — lets the owner link a Fini to a data source so it
 * reacts to something they care about. Shows the current link + live reading,
 * a grid of sources to choose from, and per-source config fields.
 */
import { useState } from "react";
import { SuggestInput } from "./SuggestInput";
import { Link } from "react-router-dom";
import { MOOD_SOURCES, moodSourceById } from "../lib/moodSources";
import { useMoodLinks } from "../state/moodLinkStore";
import { useLinkedMood } from "../hooks/useLinkedMood";

const S = { fontFamily: "'Nunito', system-ui, sans-serif" };

const card: React.CSSProperties = {
  ...S, background: "#fff", border: "1.5px solid #f0e0ea",
  borderRadius: 16, padding: 16,
};

export function MoodSourcePicker({ tokenId }: { tokenId: number }) {
  const link = useMoodLinks((s) => s.linksByToken[String(tokenId)]);
  const setLink = useMoodLinks((s) => s.setLink);
  const clearLink = useMoodLinks((s) => s.clearLink);
  const reading = useLinkedMood(tokenId);

  // Which source is being configured (null = showing the chooser)
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const activeSource = link ? moodSourceById(link.sourceId) : null;
  const editSource = editing ? moodSourceById(editing) : null;

  function beginEdit(id: string) {
    setEditing(id);
    setDraft(link?.sourceId === id ? { ...link.config } : {});
  }
  function save() {
    if (!editSource) return;
    setLink(tokenId, { sourceId: editSource.id, config: { ...draft } });
    setEditing(null);
  }

  return (
    <div style={card}>
      <div style={{ fontWeight: 800, fontSize: 16, color: "#3a2a33", marginBottom: 2 }}>
        Connect your Finiboo to something ✨
      </div>
      <div style={{ fontSize: 13, color: "#8a7a83", marginBottom: 14 }}>
        Link it to a piece of data and it'll feel it — happy, sad, sleepy. Leave it
        unlinked and it just idles happily.
      </div>

      {/* Current status */}
      {activeSource ? (
        <div style={{
          display: "flex", alignItems: "center", gap: 10, padding: "10px 12px",
          background: "#fdf2f8", border: "1.5px solid #f3d9e8", borderRadius: 12, marginBottom: 14,
        }}>
          <span style={{ fontSize: 22 }}>{activeSource.emoji}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: "#3a2a33" }}>
              {reading.subject ? <>Represents {reading.subject}</> : <>Connected to {activeSource.label}</>}
            </div>
            <div style={{ fontSize: 13, color: "#a06a86" }}>
              {reading.loading ? "Checking…" : reading.headline ?? "…"}
            </div>
          </div>
          <Link to={`/widget/${tokenId}`} style={{ ...ghostBtn, textDecoration: "none", color: "#be185d", borderColor: "#f3d9e8" }}>Widget ↗</Link>
          <button onClick={() => clearLink(tokenId)} style={ghostBtn}>Disconnect</button>
        </div>
      ) : (
        <div style={{ fontSize: 13, color: "#b0a0a8", marginBottom: 14 }}>
          Not connected — idling happily. Pick something below.
        </div>
      )}

      {/* Config panel */}
      {editSource ? (
        <div style={{ padding: 14, background: "#faf6f8", borderRadius: 12, border: "1.5px solid #f0e0ea" }}>
          <div style={{ fontWeight: 800, fontSize: 14, color: "#3a2a33", marginBottom: 2 }}>
            {editSource.emoji} {editSource.label}
          </div>
          <div style={{ fontSize: 12.5, color: "#8a7a83", marginBottom: 10 }}>{editSource.blurb}</div>
          {editSource.fields.map((f) => (
            <div key={f.key} style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: "#6a5a63", display: "block", marginBottom: 4 }}>
                {f.label}
              </label>
              <SuggestInput
                value={draft[f.key] ?? ""}
                onChange={(v) => setDraft((d) => ({ ...d, [f.key]: v }))}
                onEnter={save}
                suggest={f.suggest}
                placeholder={f.placeholder}
                autoFocus
                style={{
                  ...S, width: "100%", boxSizing: "border-box", padding: "9px 12px",
                  borderRadius: 10, border: "1.5px solid #e4d4de", fontSize: 14,
                }}
              />
              {f.presets && f.presets.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                  {f.presets.map((preset) => {
                    const active = (draft[f.key] ?? "").toLowerCase() === preset.toLowerCase();
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, [f.key]: preset }))}
                        style={{
                          ...S, cursor: "pointer", padding: "4px 11px", borderRadius: 999,
                          fontSize: 12, fontWeight: 700,
                          border: active ? "1.5px solid #ec4899" : "1.5px solid #ead8e3",
                          background: active ? "#fdf2f8" : "#fff",
                          color: active ? "#be185d" : "#6a5a63",
                        }}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <button onClick={save} style={primaryBtn}>Connect</button>
            <button onClick={() => setEditing(null)} style={ghostBtn}>Cancel</button>
          </div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {MOOD_SOURCES.map((src) => {
            const isActive = link?.sourceId === src.id;
            return (
              <button
                key={src.id}
                onClick={() => beginEdit(src.id)}
                style={{
                  ...S, textAlign: "left", cursor: "pointer", padding: "11px 12px",
                  borderRadius: 12, display: "flex", alignItems: "center", gap: 9,
                  border: isActive ? "2px solid #ec4899" : "1.5px solid #ecdfe6",
                  background: isActive ? "#fdf2f8" : "#fff",
                }}
              >
                <span style={{ fontSize: 20 }}>{src.emoji}</span>
                <span style={{ fontWeight: 800, fontSize: 13.5, color: "#3a2a33" }}>{src.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const primaryBtn: React.CSSProperties = {
  ...S, cursor: "pointer", padding: "9px 18px", borderRadius: 999, border: "none",
  background: "#111", color: "#fff", fontWeight: 800, fontSize: 13.5,
};
const ghostBtn: React.CSSProperties = {
  ...S, cursor: "pointer", padding: "7px 14px", borderRadius: 999,
  border: "1.5px solid #e4d4de", background: "#fff", color: "#6a5a63", fontWeight: 700, fontSize: 12.5,
};
