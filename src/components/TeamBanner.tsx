/** A hanging cloth banner for your team, and a picker showing which designs are unlocked by XP. */
import { useState } from "react";
import { BANNERS, bannerById } from "../game/banners";
import { shrinkImage, useBanner } from "../state/bannerStore";
import "./teamBanner.css";

export function BannerCloth({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const { id, own } = useBanner();
  const b = bannerById(id);
  const custom = b.id === "own" && own;
  return (
    <div className={`banner-cloth is-${size}`} style={{ background: custom ? `center / cover url(${own})` : b.bg, color: b.ink }} aria-label={`${name} banner: ${b.name}`}>
      {!custom && <span className="banner-cloth__icon">{b.icon}</span>}
      {!custom && <span className="banner-cloth__name">{name}</span>}
    </div>
  );
}

export function BannerPicker({ name, xp, onClose }: { name: string; xp: number; onClose: () => void }) {
  const { id, pick, setOwn } = useBanner();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="banner-picker" role="dialog" aria-label="Choose your team banner">
      <div className="banner-picker__head"><b>🎌 Team banner</b><button type="button" onClick={onClose} aria-label="Close">✕</button></div>
      <div className="banner-picker__grid">
        {BANNERS.map((b) => {
          const locked = xp < b.at;
          return (
            <div key={b.id} className={`banner-picker__item ${id === b.id ? "is-on" : ""} ${locked ? "is-locked" : ""}`}>
              {b.id === "own" && !locked ? (
                <label className="banner-picker__swatch" style={{ background: b.bg, color: b.ink }}>
                  <span>{b.icon}</span>
                  <input type="file" accept="image/*" hidden onChange={async (e) => {
                    const f = e.target.files?.[0]; if (!f) return;
                    try { setOwn(await shrinkImage(f)); setErr(null); } catch { setErr("That picture didn't load. Try another?"); }
                  }} />
                </label>
              ) : (
                <button type="button" className="banner-picker__swatch" style={{ background: b.bg, color: b.ink }} disabled={locked} onClick={() => pick(b.id)}>
                  <span>{locked ? "🔒" : b.icon}</span>
                </button>
              )}
              <small>{b.name}</small>
              <small className="banner-picker__xp">{locked ? `${b.at} XP` : b.id === "own" ? "Upload a picture" : "Ready"}</small>
            </div>
          );
        })}
      </div>
      {err && <p className="banner-picker__err">{err}</p>}
      <p className="banner-picker__note">Your team has {xp} XP. Your own banner stays on this device.</p>
      <BannerCloth name={name} />
    </div>
  );
}
