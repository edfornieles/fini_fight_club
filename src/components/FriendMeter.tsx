/** Hearts toward the next friendship level, and what that level unlocks. */
import { remember } from "../state/diaryStore";
import { useState } from "react";
import { levelFor, useFriendPoints, useFriendship } from "../state/friendshipStore";
import { useAwaken } from "../state/awakenStore";
import { roster } from "../game/run/roster";
import { RARITY_PERKS, rarityForTier } from "../lib/packRarity";
import "./friendMeter.css";

export function FriendMeter({ tokenId, name }: { tokenId: number; name: string }) {
  const points = useFriendPoints(tokenId);
  const { level, index, next } = levelFor(points);
  const nickname = useFriendship((s) => s.nickname);
  const [editing, edit] = useState(false);
  const steps = useAwaken((s) => s.steps[tokenId] ?? 0);
  const tier = roster.find((f) => f.tokenId === tokenId)?.tier ?? 1;
  const now = rarityForTier(tier + steps);
  const up = rarityForTier(Math.min(6, tier + steps + 1));
  const canAwaken = index >= 3 && steps === 0 && tier + steps < 6;
  const [glow, setGlow] = useState(false);
  const pct = next ? Math.round(((points - level.at) / (next.at - level.at)) * 100) : 100;
  return (
    <div className="friend-meter" onClick={(e) => e.preventDefault()}>
      <div className="friend-meter__row">
        <b>{level.icon} {level.name}</b>
        <span>{next ? `${next.at - points} 💗 to ${next.name}` : "Friends forever"}</span>
      </div>
      <div className="friend-meter__bar"><i style={{ width: `${pct}%` }} /></div>
      {next && <small>Next: {next.unlock}</small>}
      {steps > 0 && <small className="friend-meter__awake">✨ Awakened: now {now.label}{RARITY_PERKS[now.id].special ? ` · ${RARITY_PERKS[now.id].special!.icon} ${RARITY_PERKS[now.id].special!.name}` : ""}</small>}
      {canAwaken && (
        <button type="button" className={`friend-meter__awaken ${glow ? "is-glow" : ""}`} onClick={(e) => {
          e.stopPropagation();
          setGlow(true);
          window.setTimeout(() => { useAwaken.getState().awaken(tokenId); remember("awaken", "✨", `Something woke up inside me today. I feel ${up.label.toLowerCase()}!`, [tokenId]); }, 1400);
        }}>
          ✨ Awaken {name}: {now.label} → {up.label}{RARITY_PERKS[up.id].special ? `, wakes ${RARITY_PERKS[up.id].special!.name}` : ""}
        </button>
      )}
      {index >= 1 && (editing ? (
        <form onSubmit={(e) => { e.preventDefault(); edit(false); }}>
          <input autoFocus maxLength={16} defaultValue={nickname} placeholder="Your nickname"
            onChange={(e) => useFriendship.getState().setNickname(e.target.value)} onClick={(e) => e.stopPropagation()} />
        </form>
      ) : (
        <button type="button" onClick={(e) => { e.stopPropagation(); edit(true); }}>
          {nickname ? `${name} calls you “${nickname}” ✏️` : `Pick what ${name} calls you ✏️`}
        </button>
      ))}
    </div>
  );
}
