import { useDojoCareer } from "../state/dojoStore";

export function VeteranStamp({ tokenId }: { tokenId: number }) {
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
    </div>
  );
}
