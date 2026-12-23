import { useAccount } from "../state/accountStore";
import { recordKey, readRecord } from "../game/rally/records";
import { useDojoCareer } from "../state/dojoStore";

export function VeteranStamp({ tokenId }: { tokenId: number }) {
  const owner = useAccount((s) => s.id);
  const racing = owner ? readRecord(recordKey(owner, tokenId)) : null;
  const podiums = Object.values(racing?.cups ?? {}).filter((c) => c.place <= 3).length;
  const battles = useDojoCareer((s) => s.bonds[tokenId] ?? 0);
  const wins = useDojoCareer((s) => s.cupsByToken[tokenId] ?? 0);
  return (
    <div className="dojo-belts">
      {battles >= 10 ? <strong>✦ Veteran · {battles}</strong> : <span>{battles}/10 battles</span>}
      {wins >= 3 ? (
        <strong className="gold">Gold belt · {wins} cups</strong>
      ) : wins ? (
        <strong className="mint">Mint belt · {wins}/3 cups</strong>
      ) : (
        <span>Win a Cup for mint</span>
      )}
      {racing && (
        <strong className="gold">
          Rally ·{" "}
          {podiums
            ? podiums + (podiums === 1 ? " cup podium" : " cup podiums")
            : racing.races + (racing.races === 1 ? " race" : " races")}
        </strong>
      )}
    </div>
  );
}
