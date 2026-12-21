import React, { useState, useEffect } from "react";
import { useUIStore } from "../state/uiStore";
import { useLivePrices } from "../hooks/useLivePrices";
import { useWalletRoster } from "../hooks/useWalletRoster";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { api } from "../lib/api";
import { useCoinStore } from "../state/coinStore";
import { supabase, isOnline } from "../lib/supabase";

const GENESIS_CAMPAIGN_ID = "00000000-0000-0000-0000-000000000001";

const S: React.CSSProperties = { fontFamily: "'Nunito', system-ui, sans-serif" };

const BASE_CLAIM = 0;
const PER_FINI   = 10_000;   // one-time, attached to each Fini token (survives sale)
const MAX_CLAIM  = Infinity;

// Daily play allowance — a flat per-WALLET grant, NOT scaled by Fini count.
const DAILY_HOLDER    = 500;  // wallet holding ≥1 Fini
const DAILY_NONHOLDER = 200;  // registered wallet with no Fini (intro period)

type Step = "connect" | "check" | "sign" | "done";

export function ClaimPage() {
  const { walletAddress } = useUIStore();
  const { openConnectModal } = useConnectModal();
  const [step, setStep] = useState<Step>(walletAddress ? "check" : "connect");
  const [loading, setLoading] = useState(false);
  const { prices } = useLivePrices();

  // Real on-chain holdings (snapshot/live provider) — no fabricated eligibility.
  const { roster, loading: rosterLoading } = useWalletRoster(walletAddress);
  const finis = roster ?? [];
  const finiCount = finis.length;
  const totalClaim = finiCount * PER_FINI; // estimate; the server is authoritative on claim
  const short = walletAddress ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}` : "";

  async function handleConnect() {
    openConnectModal?.();
  }

  // Auto-advance to "check" once a real wallet is connected
  useEffect(() => {
    if (walletAddress && step === "connect") setStep("check");
  }, [walletAddress, step]);

  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimResult, setClaimResult] = useState<{ amount: number; tokenIds: number[] } | null>(null);

  // ── Fini one-time-claim lookup ────────────────────────────────────────────
  // Enter any Fini token id to check whether its one-time 10,000 CUTE$ has
  // already been redeemed (the grant is attached to the TOKEN and survives a
  // sale, so a new owner can't claim it again).
  const [lookupId, setLookupId] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupResult, setLookupResult] = useState<{ tokenId: number; claimed: boolean } | { error: string } | null>(null);
  async function checkFiniClaim() {
    const id = Math.trunc(Number(lookupId.trim()));
    if (!Number.isFinite(id) || id < 0 || lookupId.trim() === "") {
      setLookupResult({ error: "Enter a valid Fini number." });
      return;
    }
    if (!isOnline) { setLookupResult({ error: "Lookup needs the live backend (offline in dev)." }); return; }
    setLookupBusy(true);
    setLookupResult(null);
    try {
      const { data, error } = await supabase
        .from("claimed_token_ids")
        .select("token_id")
        .eq("campaign_id", GENESIS_CAMPAIGN_ID)
        .eq("token_id", id)
        .maybeSingle();
      if (error) { setLookupResult({ error: "Couldn't check right now — try again." }); return; }
      setLookupResult({ tokenId: id, claimed: !!data });
    } catch {
      setLookupResult({ error: "Couldn't check right now — try again." });
    } finally {
      setLookupBusy(false);
    }
  }

  async function handleSign() {
    setLoading(true);
    setClaimError(null);
    try {
      const result = await api.claimFini(GENESIS_CAMPAIGN_ID);
      setClaimResult({ amount: result.claimedAmount, tokenIds: result.tokenIds });
      useCoinStore.setState({ balance: result.newBalance, loaded: true });
      setStep("done");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "claim_failed";
      // Friendly errors for common cases
      if (msg.includes("already_claimed")) setClaimError("This wallet has already claimed in this campaign.");
      else if (msg.includes("no_finis_in_snapshot")) setClaimError("No Finis found in the campaign snapshot for this wallet.");
      else if (msg.includes("supply_cap")) setClaimError("Sorry — the campaign supply cap has been reached.");
      else if (msg.includes("offline")) setClaimError("Backend not configured. Claim disabled in offline mode.");
      else setClaimError(msg);
    } finally {
      setLoading(false);
    }
  }

  const STEPS: Step[] = ["connect", "check", "sign", "done"];
  const STEP_LABELS = ["Connect Wallet", "Check Holdings", "Claim", "Done!"];

  return (
    <div style={{ ...S, background: "#f8f9fa", minHeight: "100vh" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "48px 24px" }}>
        {/* Page header */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ fontSize: 52, marginBottom: 12 }}>🪙</div>
          <h1 style={{ fontSize: 34, fontWeight: 900, color: "#111", margin: "0 0 10px" }}>CUTE$ Claim</h1>
          <p style={{ fontSize: 16, color: "#666", maxWidth: 560, margin: "0 auto", lineHeight: 1.7 }}>
            Existing Fini NFT holders can claim an initial CUTE$ allocation to start playing in the Battle Arena.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 32, alignItems: "start" }}>
          {/* Left: how it works */}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

            {/* What is CUTE$ */}
            <InfoCard title="What is CUTE$?">
              <p style={P}>CUTE$ is an <strong>internal, non-transferable game currency</strong> used exclusively inside Fini Crypto Battle Arena. It has no real-world value and cannot be withdrawn, sold, transferred, or exchanged for money, crypto, NFTs, or anything of monetary value.</p>
              <p style={P}>You use CUTE$ to predict battle outcomes, enter arenas, and participate in clan competitions. Think of it as battle energy — the fuel that powers your predictions.</p>
              <div style={{ background: "#fef9c3", border: "1.5px solid #fde047", borderRadius: 12, padding: "12px 16px", fontSize: 12, color: "#854d0e", fontWeight: 600, lineHeight: 1.6, marginTop: 8 }}>
                CUTE$ is a game currency. It may not become money, a token, or anything redeemable. Future ecosystem rewards, if any, are discretionary and subject to legal and regulatory review.
              </div>
            </InfoCard>

            {/* Claim formula */}
            <InfoCard title="Your Claim Allocation">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                <AllocRow label="One-time per Fini" value={`${BASE_CLAIM.toLocaleString()} CUTE$`} color="#f472b6" />
                <AllocRow label="Per Fini NFT (once each)" value={`${PER_FINI.toLocaleString()} CUTE$`} color="#a78bfa" />
                <AllocRow label="Each Fini redeemable once" value={`${MAX_CLAIM.toLocaleString()} CUTE$`} color="#60a5fa" />
                <AllocRow label="Campaign status" value="Active" color="#22c55e" />
              </div>
              <div style={{ background: "#f9fafb", borderRadius: 12, padding: "14px 16px", fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between", color: "#666", marginBottom: 5 }}>
                  <span>One-time per Fini</span><span style={{ fontWeight: 700 }}>{BASE_CLAIM.toLocaleString()} CUTE$</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", color: "#666", marginBottom: 5 }}>
                  <span>Finis held × {PER_FINI} CUTE$</span><span style={{ fontWeight: 700 }}>{finiCount} × {PER_FINI} = {(finiCount * PER_FINI).toLocaleString()} CUTE$</span>
                </div>
                <div style={{ height: 1, background: "#e5e7eb", margin: "8px 0" }} />
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 900, color: "#111", fontSize: 15 }}>
                  <span>Estimated claim</span>
                  <span style={{ color: "#f472b6" }}>~{totalClaim.toLocaleString()} CUTE$</span>
                </div>
              </div>
            </InfoCard>

            {/* Daily play allowance — flat per WALLET, not per Fini. The 10,000
                per-Fini sum is a separate ONE-TIME claim (the flow to the right),
                attached to each token and redeemable only once, ever. */}
            <InfoCard title="Daily Play Allowance">
              <p style={P}>A daily CUTE$ grant to keep playing — one flat amount <strong>per wallet</strong>, not per Fini. This is not yield or income; it is battle energy to keep you in the arena. Separately, each Fini carries a <strong>one-time {PER_FINI.toLocaleString()} CUTE$</strong> claim (see the panel on the right).</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8 }}>
                <AllocRow label="Registered (no Fini)" value={`${DAILY_NONHOLDER} CUTE$ / day`} color="#9ca3af" />
                <AllocRow label="Fini holder" value={`${DAILY_HOLDER} CUTE$ / day`} color="#f472b6" />
                <AllocRow label="One-time per Fini" value={`${PER_FINI.toLocaleString()} CUTE$ once`} color="#a78bfa" />
                <AllocRow
                  label="Your daily grant"
                  value={`${finiCount > 0 ? DAILY_HOLDER : DAILY_NONHOLDER} CUTE$ / day`}
                  color="#22c55e"
                />
              </div>
            </InfoCard>

            {/* Fini claim lookup — has this token already redeemed its one-time grant? */}
            <InfoCard title="Check a Fini's Claim Status">
              <p style={P}>Each Fini's one-time {PER_FINI.toLocaleString()} CUTE$ can be claimed only once, ever — it stays with the token through a sale. Enter a Fini number to see whether it's still available.</p>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <input
                  value={lookupId}
                  onChange={e => { setLookupId(e.target.value.replace(/[^0-9]/g, "")); setLookupResult(null); }}
                  onKeyDown={e => { if (e.key === "Enter") checkFiniClaim(); }}
                  inputMode="numeric"
                  placeholder="Fini number, e.g. 1062"
                  style={{
                    flex: 1, padding: "10px 14px", borderRadius: 10, border: "1.5px solid #e5e7eb",
                    fontSize: 14, fontWeight: 700, fontFamily: "inherit", outline: "none",
                  }}
                />
                <button
                  onClick={checkFiniClaim}
                  disabled={lookupBusy}
                  style={{
                    padding: "10px 20px", borderRadius: 10, border: "none",
                    background: lookupBusy ? "#e5e7eb" : "#f472b6", color: "#fff",
                    fontWeight: 800, fontSize: 14, cursor: lookupBusy ? "default" : "pointer",
                  }}
                >{lookupBusy ? "Checking…" : "Check"}</button>
              </div>
              {lookupResult && (
                <div style={{
                  marginTop: 10, padding: "10px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700,
                  background: "error" in lookupResult ? "#fff7ed" : lookupResult.claimed ? "#fee2e2" : "#dcfce7",
                  color: "error" in lookupResult ? "#9a3412" : lookupResult.claimed ? "#b91c1c" : "#15803d",
                  border: `1.5px solid ${"error" in lookupResult ? "#fed7aa" : lookupResult.claimed ? "#fca5a5" : "#86efac"}`,
                }}>
                  {"error" in lookupResult
                    ? lookupResult.error
                    : lookupResult.claimed
                      ? `✗ Fini #${lookupResult.tokenId} has already claimed its ${PER_FINI.toLocaleString()} CUTE$.`
                      : `✓ Fini #${lookupResult.tokenId} has NOT claimed yet — its ${PER_FINI.toLocaleString()} CUTE$ is still available.`}
                </div>
              )}
            </InfoCard>

            {/* Security */}
            <InfoCard title="Claim Security">
              <ul style={{ margin: 0, padding: "0 0 0 18px", fontSize: 13, color: "#555", lineHeight: 1.8 }}>
                <li>Each wallet can claim <strong>once per campaign</strong></li>
                <li>Each NFT token ID can only be used <strong>once per campaign</strong></li>
                <li>Claim calculation happens <strong>server-side only</strong> — the client never decides your allocation</li>
                <li>Your wallet is <strong>authenticated at sign-in</strong> (SIWE) — the claim is authorized by that session</li>
                <li>All claims are written to an <strong>append-only ledger</strong> with idempotency keys</li>
                <li>No gas cost. No token approvals. No asset transfers of any kind.</li>
              </ul>
            </InfoCard>

            {/* Live prices context */}
            {Object.keys(prices).length > 0 && finiCount > 0 && (
              <InfoCard title="Your Finis vs Today's Market">
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
                  {finis.slice(0, 12).map(f => {
                    const p = prices[f.traits.family];
                    return (
                      <div key={f.tokenId} style={{ textAlign: "center", background: "#f9fafb", borderRadius: 12, padding: "10px 8px" }}>
                        <div style={{ fontSize: 18 }}>🐾</div>
                        <div style={{ fontSize: 11, fontWeight: 800, color: "#333", marginTop: 4 }}>#{f.tokenId}</div>
                        <div style={{ fontSize: 10, color: "#888" }}>{f.traits.family} · {f.traits.clan}</div>
                        {p && <div style={{ fontSize: 10, fontWeight: 700, color: p.usd_24h_change >= 0 ? "#16a34a" : "#dc2626", marginTop: 2 }}>
                          {p.usd_24h_change >= 0 ? "▲" : "▼"} {Math.abs(p.usd_24h_change).toFixed(1)}% today
                        </div>}
                      </div>
                    );
                  })}
                </div>
              </InfoCard>
            )}
          </div>

          {/* Right: claim flow card */}
          <div style={{ position: "sticky", top: 80 }}>
            <div style={{ background: "#fff", borderRadius: 24, border: "1.5px solid #f0f0f0", overflow: "hidden" }}>
              {/* Progress bar */}
              <div style={{ display: "flex", borderBottom: "1px solid #f0f0f0" }}>
                {STEPS.map((s, i) => {
                  const done = STEPS.indexOf(step) > i;
                  const active = step === s;
                  return (
                    <div key={s} style={{
                      flex: 1, padding: "12px 6px", textAlign: "center", fontSize: 10, fontWeight: 700,
                      color: active ? "#f472b6" : done ? "#22c55e" : "#aaa",
                      borderBottom: active ? "2px solid #f472b6" : "2px solid transparent",
                      background: active ? "#fdf0f7" : "transparent",
                    }}>
                      <div style={{ fontSize: 13, marginBottom: 2 }}>{done ? "✓" : i + 1}</div>
                      {STEP_LABELS[i]}
                    </div>
                  );
                })}
              </div>

              <div style={{ padding: "28px 24px" }}>
                {/* Step: connect */}
                {step === "connect" && (
                  <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 18 }}>
                    <div style={{ fontSize: 40 }}>👛</div>
                    <div>
                      <div style={{ fontSize: 17, fontWeight: 800, color: "#111", marginBottom: 6 }}>Connect your wallet</div>
                      <div style={{ fontSize: 13, color: "#666", lineHeight: 1.6 }}>
                        Connect the wallet that holds your Fini NFTs. Read-only — no approvals, no gas, no transfers.
                      </div>
                    </div>
                    <button onClick={handleConnect} disabled={loading} style={pinkBtn}>
                      {loading ? "Connecting..." : "Connect Wallet"}
                    </button>
                    <div style={{ fontSize: 11, color: "#bbb" }}>MetaMask · Rainbow · Coinbase Wallet · WalletConnect</div>
                  </div>
                )}

                {/* Step: check */}
                {step === "check" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <WalletRow address={short} />
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
                        {rosterLoading ? "Reading your wallet…" : `Your Finis (${finiCount})`}
                      </div>
                      {rosterLoading ? (
                        <div style={{ padding: "20px 8px", textAlign: "center", color: "#aaa", fontSize: 13 }}>Loading your holdings…</div>
                      ) : finiCount === 0 ? (
                        <div style={{ padding: "16px", borderRadius: 10, background: "#fef9c3", border: "1.5px solid #fde047", fontSize: 12, color: "#854d0e", fontWeight: 600 }}>
                          No Finis found in this wallet's snapshot. You can still continue — the server makes the final eligibility decision.
                        </div>
                      ) : finis.slice(0, 50).map(f => (
                        <div key={f.tokenId} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 10, border: "1.5px solid #f0f0f0", marginBottom: 6 }}>
                          <span>🐾</span>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: "#111" }}>Fini #{f.tokenId}</div>
                            <div style={{ fontSize: 10, color: "#888" }}>{f.traits.family} · {f.traits.clan}</div>
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#a78bfa" }}>+{PER_FINI} CUTE$</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ background: "#f9fafb", borderRadius: 12, padding: "14px" }}>
                      <Row label={`${finiCount} Finis × ${PER_FINI} CUTE$`} value={`${(finiCount * PER_FINI).toLocaleString()} CUTE$`} />
                      <div style={{ height: 1, background: "#e5e7eb", margin: "8px 0" }} />
                      <Row label="Estimated claim" value={`~${totalClaim.toLocaleString()} CUTE$`} bold />
                      <div style={{ fontSize: 10, color: "#aaa", marginTop: 6 }}>Final amount is calculated server-side from the campaign snapshot when you claim.</div>
                    </div>
                    <button onClick={() => setStep("sign")} style={pinkBtn}>Continue →</button>
                  </div>
                )}

                {/* Step: sign */}
                {step === "sign" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 36, marginBottom: 6 }}>🪙</div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: "#111", marginBottom: 4 }}>Confirm your claim</div>
                      <div style={{ fontSize: 12, color: "#666" }}>Your wallet is already verified from sign-in. No gas, no approvals, no transfers.</div>
                    </div>
                    <div style={{ background: "#f9fafb", border: "1.5px solid #f0f0f0", borderRadius: 12, padding: "14px 16px", fontSize: 12, color: "#555", lineHeight: 1.7 }}>
                      <div style={{ fontWeight: 800, color: "#111", marginBottom: 4 }}>Wallet {short}</div>
                      Claiming records your one-time CUTE$ allocation, calculated <strong>server-side</strong> from the campaign snapshot and written to an append-only ledger. Each wallet can claim once per campaign.
                    </div>
                    <button onClick={handleSign} disabled={loading} style={{ ...pinkBtn, background: loading ? "#e5e7eb" : "#f472b6", color: loading ? "#aaa" : "#fff" }}>
                      {loading ? "Claiming..." : "Claim CUTE$"}
                    </button>
                    {claimError && (
                      <div style={{ fontSize: 13, color: "#dc2626", fontWeight: 700, padding: "10px 14px", background: "#fee2e2", border: "1.5px solid #fca5a5", borderRadius: 10 }}>
                        {claimError}
                      </div>
                    )}
                  </div>
                )}

                {/* Step: done */}
                {step === "done" && (
                  <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 16 }}>
                    <div style={{ fontSize: 52 }}>🎉</div>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: "#111", marginBottom: 6 }}>Claim successful!</div>
                      <div style={{ fontSize: 14, color: "#666" }}>
                        <strong style={{ color: "#f472b6" }}>{(claimResult?.amount ?? totalClaim).toLocaleString()} CUTE$</strong> added to your balance
                      </div>
                    </div>
                    <div style={{ background: "#f9fafb", borderRadius: 14, padding: "14px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      <MiniStat label="CUTE$" value={(claimResult?.amount ?? totalClaim).toLocaleString() + " CUTE$"} />
                      <MiniStat label="Finis counted" value={String(finiCount)} />
                      <MiniStat label="Status" value="Claimed" />
                      <MiniStat label="Daily grant" value={`${250 + finiCount * 50} CUTE$/day`} />
                    </div>
                    <a href="/crypto" style={{ ...pinkBtn, display: "block", textDecoration: "none", textAlign: "center" }}>
                      Enter the Arena →
                    </a>
                    <div style={{ fontSize: 10, color: "#bbb", lineHeight: 1.6 }}>
                      Claim recorded in immutable ledger. Each wallet claims once per campaign.
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Legal notice */}
            <div style={{ marginTop: 12, padding: "14px 16px", borderRadius: 14, background: "#fef9c3", border: "1.5px solid #fde047", fontSize: 11, color: "#854d0e", lineHeight: 1.6 }}>
              <strong>Game currency only.</strong> CUTE$ cannot be withdrawn, sold, transferred, or exchanged for money, crypto, NFTs, or anything of value. This is a game claim, not a token launch, airdrop, or investment.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Small helpers ──────────────────────────────────────────────────────────────

const P: React.CSSProperties = { fontSize: 13, color: "#555", lineHeight: 1.7, margin: "0 0 8px" };
const pinkBtn: React.CSSProperties = { width: "100%", padding: "13px 0", borderRadius: 100, border: "none", background: "#f472b6", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer" };

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "#fff", borderRadius: 20, padding: "22px 24px", border: "1.5px solid #f0f0f0" }}>
      <div style={{ fontSize: 14, fontWeight: 800, color: "#111", marginBottom: 14 }}>{title}</div>
      {children}
    </div>
  );
}

function AllocRow({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ background: color + "12", borderRadius: 10, padding: "10px 12px" }}>
      <div style={{ fontSize: 10, color: "#aaa", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 900, color }}>{value}</div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: bold ? "#111" : "#666", fontWeight: bold ? 900 : 400, marginBottom: bold ? 0 : 4 }}>
      <span>{label}</span><span style={{ fontWeight: 700 }}>{value}</span>
    </div>
  );
}

function WalletRow({ address }: { address: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 12, background: "#f9fafb" }}>
      <span>👛</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 10, color: "#aaa", fontWeight: 700 }}>Connected</div>
        <div style={{ fontSize: 13, fontFamily: "monospace", fontWeight: 700, color: "#111" }}>{address}</div>
      </div>
      <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 100, background: "#dcfce7", color: "#15803d" }}>✓ Verified</span>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 9, color: "#aaa", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 900, color: "#111" }}>{value}</div>
    </div>
  );
}

