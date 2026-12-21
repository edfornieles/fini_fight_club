import { useState, useEffect } from "react";
import { asset } from "../lib/assetUrl";
import { useParams, Link } from "react-router-dom";
import { useFiniRecords, computeFiniPower, tierFor, xpToNextLevel, fmtRestTime } from "../state/finiRecords";
import { fetchOwnedFini } from "../game/wallet/metadata";
import type { OwnedFini } from "../game/wallet/types";
import { useUIStore } from "../state/uiStore";
import { useWalletRoster } from "../hooks/useWalletRoster";
import { useFiniNames } from "../state/finiNamesStore";

const S = { fontFamily: "'Nunito', system-ui, sans-serif" };

const CLAN_TINTS: Record<string, string> = {
  "Arms of the State": "#b8c8d8", "Hourly": "#c8b4a0", "Townspeople": "#d4cfa0",
  "Artists": "#d4a4a0", "Soldiers": "#b0b0c8", "Twice Daily": "#a8c8d8",
  "Miners": "#b8a890", "Farmers": "#a8b8a0",
};

const FAMILY_INFO: Record<string, { name: string; color: string; emoji: string }> = {
  BTC:  { name: "Bitcoin",   color: "#f7931a", emoji: "👑" },
  ETH:  { name: "Ethereum",  color: "#627eea", emoji: "🔮" },
  SOL:  { name: "Solana",    color: "#9945ff", emoji: "⚡" },
  DOGE: { name: "Dogecoin",  color: "#c3a634", emoji: "🐕" },
  LINK: { name: "Chainlink", color: "#2a5ada", emoji: "🔗" },
  UNI:  { name: "Uniswap",   color: "#ff007a", emoji: "🦄" },
  AVAX: { name: "Avalanche", color: "#e84142", emoji: "🏔" },
  BNB:  { name: "BNB",       color: "#f3ba2f", emoji: "⭕" },
  MATIC:{ name: "Polygon",   color: "#8247e5", emoji: "🔷" },
  XTZ:  { name: "Tezos",     color: "#a6e000", emoji: "🧊" },
};

const CONTRACT_ADDR = "0x5a0121a0a21232ec0d024dab9017314509026480"; // real Finiliar contract

function slugify(s: string) { return s.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""); }

export function FiniProfilePage() {
  const { tokenId: idStr } = useParams<{ tokenId: string }>();
  const tokenId = parseInt(idStr ?? "0", 10);
  const record = useFiniRecords(s => s.records[tokenId]) ?? {
    tokenId, wins: 0, losses: 0, draws: 0, xp: 0, level: 1,
    lastBattleAt: null, restingUntil: null, traitsEarned: [],
  };
  const isResting = useFiniRecords(s => s.isResting(tokenId));
  const restMs    = useFiniRecords(s => s.restingMsLeft(tokenId));

  // Nickname — only the owner can set one; it replaces the number in Fight Club.
  // Ownership is checked against the SAME canonical source Fight Club uses
  // (/data/ownership.json → tokenOwners), so any Fini in your Fight Club roster
  // is nameable here. Falls back to the on-chain roster provider.
  const { walletAddress } = useUIStore();
  const { roster } = useWalletRoster(walletAddress);
  const [ownsSnapshot, setOwnsSnapshot] = useState(false);
  useEffect(() => {
    if (!walletAddress) { setOwnsSnapshot(false); return; }
    let on = true;
    fetch("/data/ownership.json")
      .then(r => r.json())
      .then((own: { tokenOwners?: Record<string, string> }) => {
        if (!on) return;
        const owner = own.tokenOwners?.[String(tokenId)];
        setOwnsSnapshot(!!owner && owner.toLowerCase() === walletAddress.toLowerCase());
      })
      .catch(() => { if (on) setOwnsSnapshot(false); });
    return () => { on = false; };
  }, [walletAddress, tokenId]);
  const owns = ownsSnapshot || !!roster?.some(f => Number(f.tokenId) === tokenId);
  const nickname = useFiniNames(s => s.namesByToken[String(tokenId)] ?? "");
  const setName  = useFiniNames(s => s.setName);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");

  // Real metadata from the public Finiliar API (family/clan), not a mock map.
  const [live, setLive] = useState<OwnedFini | null>(null);
  useEffect(() => {
    let on = true;
    if (Number.isInteger(tokenId) && tokenId > 0) {
      fetchOwnedFini(tokenId).then(f => { if (on) setLive(f); }).catch(() => {});
    }
    return () => { on = false; };
  }, [tokenId]);

  // Invalid tokenId (e.g. /fini/abc → NaN) — bail with a friendly not-found.
  // CRITICAL: this return is AFTER every hook above; moving it earlier would
  // change the hook count between renders and reintroduce React error #310.
  if (!Number.isInteger(tokenId) || tokenId <= 0) {
    return (
      <div style={{ ...S, minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, background: "#f8f9fa" }}>
        <div style={{ fontSize: 48 }}>🔍</div>
        <div style={{ fontSize: 20, fontWeight: 800, color: "#111" }}>Fini not found</div>
        <div style={{ fontSize: 14, color: "#888" }}>That token ID isn't valid.</div>
        <Link to="/" style={{ marginTop: 8, fontSize: 14, color: "#f472b6", fontWeight: 700, textDecoration: "none" }}>← Back home</Link>
      </div>
    );
  }

  // Real family/clan from the metadata API; neutral placeholders until it loads.
  const famCode = live?.traits.family ?? "";
  const clanName = live?.traits.clan ?? "";
  const family = FAMILY_INFO[famCode] ?? { name: famCode || "Finiliar", color: "#888", emoji: "🪙" };
  const clanTint = CLAN_TINTS[clanName] ?? "#d4d4d4";
  const power = computeFiniPower(record);
  const tier = tierFor(power);
  const xpInfo = xpToNextLevel(record.xp);
  const totalBattles = record.wins + record.losses + record.draws;
  const winRate = totalBattles > 0 ? Math.round((record.wins / totalBattles) * 100) : 0;
  const openseaUrl = `https://opensea.io/assets/ethereum/${CONTRACT_ADDR}/${tokenId}`;
  const etherscanUrl = `https://etherscan.io/token/${CONTRACT_ADDR}?a=${tokenId}`;

  return (
    <div style={{ ...S, background: "#f8f9fa", minHeight: "100vh" }}>
      {/* Hero */}
      <div style={{
        background: `linear-gradient(135deg, ${family.color}18 0%, ${family.color}06 100%)`,
        borderBottom: "1px solid #f0f0f0",
        padding: "32px 48px 28px",
      }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <Link to="/fight-club" style={{ fontSize: 13, color: "#888", textDecoration: "none", fontWeight: 600 }}>
            ← Back to your Fight Club team
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: 24, marginTop: 14 }}>
            {/* Artwork */}
            <div style={{
              width: 156, height: 156, borderRadius: 24,
              background: clanTint, position: "relative",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 8px 24px rgba(0,0,0,0.10)",
              flexShrink: 0,
            }}>
              <img src={asset(`/clan-art/${slugify(clanName)}.gif`)} alt={clanName} style={{ height: 130, width: "auto", objectFit: "contain", filter: isResting ? "grayscale(0.6)" : "none" }} onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
              {/* Level badge */}
              <div style={{
                position: "absolute", bottom: 8, left: 8,
                background: "linear-gradient(135deg, #fde047, #f59e0b)",
                color: "#854d0e", fontSize: 12, fontWeight: 900,
                padding: "3px 11px", borderRadius: 100,
                boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
              }}>
                LVL {record.level}
              </div>
              {isResting && (
                <div style={{ position: "absolute", inset: 0, background: "rgba(255,255,255,0.55)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", borderRadius: 24 }}>
                  <div style={{ fontSize: 24 }}>💤</div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#666" }}>Resting</div>
                  <div style={{ fontSize: 10, color: "#888", fontFamily: "monospace" }}>{fmtRestTime(restMs)}</div>
                </div>
              )}
            </div>

            {/* Name + meta */}
            <div style={{ flex: 1 }}>
              <h1 style={{ fontSize: 34, fontWeight: 900, color: "#111", margin: 0, display: "flex", alignItems: "center", gap: 14 }}>
                {nickname || `Fini #${tokenId}`}
                <span style={{ fontSize: 14, fontWeight: 700, padding: "4px 12px", borderRadius: 100, background: family.color + "22", color: family.color }}>
                  {family.emoji} {famCode || "…"}
                </span>
              </h1>
              <div style={{ fontSize: 15, color: "#666", marginTop: 6, fontWeight: 600 }}>
                {nickname ? `#${tokenId} · ` : ""}{clanName ? `${clanName} · ` : ""}{family.name} family
              </div>

              {/* Nickname editor — owner only. The nickname replaces the Fini's
                  number in Fight Club; leave blank to go back to the number. */}
              {owns && (
                editingName ? (
                  <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}>
                    <input
                      autoFocus
                      value={draftName}
                      maxLength={24}
                      onChange={e => setDraftName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === "Enter") { setName(tokenId, draftName); setEditingName(false); }
                        if (e.key === "Escape") setEditingName(false);
                      }}
                      placeholder={`Fini #${tokenId}`}
                      style={{ padding: "8px 12px", borderRadius: 10, border: "1.5px solid #f0c8dc", fontSize: 14, fontWeight: 700, fontFamily: "inherit", outline: "none", width: 220 }}
                    />
                    <button onClick={() => { setName(tokenId, draftName); setEditingName(false); }}
                      style={{ padding: "8px 16px", borderRadius: 10, border: "none", background: "#f472b6", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>Save</button>
                    <button onClick={() => setEditingName(false)}
                      style={{ padding: "8px 12px", borderRadius: 10, border: "1.5px solid #e5e7eb", background: "#fff", color: "#888", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>Cancel</button>
                  </div>
                ) : (
                  <button
                    onClick={() => { setDraftName(nickname); setEditingName(true); }}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 12, padding: "6px 14px", borderRadius: 100, border: "1.5px solid #f0c8dc", background: "#fdf2f8", color: "#be185d", fontWeight: 800, fontSize: 13, cursor: "pointer" }}
                  >✏️ {nickname ? "Rename" : "Give a nickname"}</button>
                )
              )}
              {record.traitsEarned.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
                  {record.traitsEarned.map(t => (
                    <span key={t} style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: "#fdf0f7", color: "#be185d" }}>✦ {t}</span>
                  ))}
                </div>
              )}
            </div>

            {/* Power tier */}
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: "#aaa", textTransform: "uppercase", letterSpacing: "0.08em" }}>Power Rating</div>
              <div style={{ fontSize: 32, fontWeight: 900, color: "#111", lineHeight: 1 }}>{power.toLocaleString()}</div>
              <div style={{ marginTop: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 800, padding: "4px 12px", borderRadius: 100, background: tier.color + "22", color: tier.color }}>
                  {tier.name}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 48px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>

        {/* Left column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Card title="Battle Record" subtitle="Lifetime stats for this Fini">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 14 }}>
              <Stat label="Wins"   value={record.wins}    color="#16a34a" />
              <Stat label="Losses" value={record.losses}  color="#dc2626" />
              <Stat label="Draws"  value={record.draws}   color="#888" />
            </div>
            <div style={{ background: "#f9fafb", borderRadius: 12, padding: "12px 14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#666", marginBottom: 6 }}>
                <span>Win rate</span><span style={{ fontWeight: 800, color: "#111" }}>{winRate}%</span>
              </div>
              <div style={{ height: 8, borderRadius: 100, background: "#e5e7eb", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${winRate}%`, background: "linear-gradient(90deg, #22c55e, #16a34a)" }} />
              </div>
              <div style={{ fontSize: 11, color: "#888", marginTop: 8 }}>{totalBattles} total battles</div>
            </div>
          </Card>

          <Card title="Experience" subtitle={`Level ${record.level} · ${record.xp.toLocaleString()} XP total`}>
            <div style={{ background: "linear-gradient(135deg, #fef3c7, #fde68a)", borderRadius: 12, padding: "16px 18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#854d0e", fontWeight: 700, marginBottom: 8 }}>
                <span>Level {record.level}</span>
                <span>{xpInfo.current} / {xpInfo.needed} XP</span>
              </div>
              <div style={{ height: 10, borderRadius: 100, background: "rgba(133,77,14,0.2)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${xpInfo.pct}%`, background: "linear-gradient(90deg, #f59e0b, #d97706)", borderRadius: 100 }} />
              </div>
              <div style={{ fontSize: 11, color: "#854d0e", marginTop: 6, fontWeight: 600 }}>
                {xpInfo.needed - xpInfo.current} XP to Level {record.level + 1}
              </div>
            </div>
            <div style={{ fontSize: 11, color: "#888", lineHeight: 1.6, marginTop: 10 }}>
              XP is earned through battle: <strong>+30</strong> for a win, <strong>+12</strong> for a draw, <strong>+6</strong> for a loss. <strong>Combat stats grow +6% per level</strong> — a levelled Fini hits harder and tanks more — and higher levels shorten rest cooldowns. <strong>XP follows the NFT</strong> through every sale.
            </div>
          </Card>

        </div>

        {/* Right column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Card title="External Links" subtitle="Full transfer history & traits live on-chain">
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <ExtLink href={openseaUrl}  icon="🌊" label="View on OpenSea"        sub="Marketplace listing & traits" />
              <ExtLink href={etherscanUrl} icon="⛓" label="View on Etherscan"      sub="Transaction history" />
              <ExtLink href={`https://looksrare.org/collections/${CONTRACT_ADDR}/${tokenId}`} icon="👁" label="View on LooksRare" sub="Alternative marketplace" />
            </div>
            <div style={{ fontSize: 10, color: "#bbb", marginTop: 12, fontFamily: "monospace", wordBreak: "break-all", padding: "8px 10px", background: "#f9fafb", borderRadius: 8 }}>
              Contract: {CONTRACT_ADDR}<br />Token ID: {tokenId}
            </div>
          </Card>

          <Card title="Rest Cooldown" subtitle="When this Fini can battle next">
            {isResting ? (
              <div style={{ background: "linear-gradient(135deg, #dbeafe, #bfdbfe)", borderRadius: 12, padding: "16px 18px", textAlign: "center" }}>
                <div style={{ fontSize: 24, marginBottom: 6 }}>💤</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#1e40af" }}>Resting</div>
                <div style={{ fontSize: 20, fontWeight: 900, color: "#111", marginTop: 4, fontFamily: "monospace" }}>{fmtRestTime(restMs)}</div>
                <div style={{ fontSize: 11, color: "#1e40af", marginTop: 8, fontWeight: 600 }}>
                  Only losing Finis rest. Winners stay fresh and can battle again immediately.
                </div>
              </div>
            ) : (
              <div style={{ background: "#dcfce7", borderRadius: 12, padding: "16px 18px", textAlign: "center" }}>
                <div style={{ fontSize: 24, marginBottom: 6 }}>⚔️</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#15803d" }}>Ready for battle</div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "#fff", borderRadius: 20, border: "1.5px solid #f0f0f0", padding: "22px 24px" }}>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: "#111" }}>{title}</div>
        {subtitle && <div style={{ fontSize: 12, color: "#aaa", marginTop: 2 }}>{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ background: "#f9fafb", borderRadius: 12, padding: "12px", textAlign: "center" }}>
      <div style={{ fontSize: 10, color: "#aaa", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 900, color, marginTop: 2 }}>{value}</div>
    </div>
  );
}

function ExtLink({ href, icon, label, sub }: { href: string; icon: string; label: string; sub: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" style={{
      display: "flex", alignItems: "center", gap: 12,
      padding: "12px 14px", borderRadius: 12,
      background: "#f9fafb", border: "1.5px solid transparent",
      textDecoration: "none", transition: "all 0.12s",
    }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#fdf0f7"; (e.currentTarget as HTMLElement).style.borderColor = "#f472b6"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "#f9fafb"; (e.currentTarget as HTMLElement).style.borderColor = "transparent"; }}
    >
      <span style={{ fontSize: 22 }}>{icon}</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#111" }}>{label}</div>
        <div style={{ fontSize: 11, color: "#888" }}>{sub}</div>
      </div>
      <span style={{ color: "#bbb" }}>↗</span>
    </a>
  );
}
