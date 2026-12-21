import { useEffect, useMemo, useState } from "react";
import { useGameStore } from "../state/gameStore";
import { ThreeBattleStage } from "./ThreeBattleStage";
import { BattleLog } from "./BattleLog";
import { MarketSignalPanel } from "./MarketSignalPanel";
import { FiniBattleCard } from "./FiniBattleCard";
import { DeathModeModal } from "./DeathModeModal";
import { applyItemToFini } from "../game/items";
import type { AnimationState, BattleEvent, Team } from "../game/types";

const PLAYBACK_MS = 700;

export function BattleScreen() {
  const liveA = useGameStore((s) => s.liveTeamA);
  const liveB = useGameStore((s) => s.liveTeamB);
  const enemyTeam = useGameStore((s) => s.enemyTeam);
  const teamSlots = useGameStore((s) => s.teamSlots);
  const inventory = useGameStore((s) => s.inventory);

  const playbackEvents = useGameStore((s) => s.playbackEvents);
  const playbackIndex = useGameStore((s) => s.playbackIndex);
  const playbackStatus = useGameStore((s) => s.playbackStatus);
  const advance = useGameStore((s) => s.advancePlayback);
  const skipToEnd = useGameStore((s) => s.skipToEnd);

  const mode = useGameStore((s) => s.mode);
  const deathModePending = useGameStore((s) => s.deathModePending);
  const deathMode = useGameStore((s) => s.deathMode);
  const deathConfirmInput = useGameStore((s) => s.deathConfirmInput);
  const setDeathConfirmInput = useGameStore((s) => s.setDeathConfirmInput);
  const setDeathStake = useGameStore((s) => s.setDeathStake);
  const confirmDeathMode = useGameStore((s) => s.confirmDeathMode);
  const cancelDeathMode = useGameStore((s) => s.cancelDeathMode);
  const startBattle = useGameStore((s) => s.startBattle);

  const marketSignals = useGameStore((s) => s.marketSignals);
  const marketRead = useGameStore((s) => s.marketRead);
  const marketMode = useGameStore((s) => s.marketMode);

  const [autoplay, setAutoplay] = useState(true);
  const [startError, setStartError] = useState<string | null>(null);

  // Auto-advance playback on a 700ms tick.
  useEffect(() => {
    if (playbackStatus !== "playing" || !autoplay) return;
    const t = window.setTimeout(() => advance(), PLAYBACK_MS);
    return () => clearTimeout(t);
  }, [playbackStatus, playbackIndex, autoplay, advance]);

  // Build a "preview" player team purely for the staging area when we
  // haven't started playback yet (e.g. Death Mode modal open).
  const previewPlayerTeam: Team | undefined = useMemo(() => {
    const finis = teamSlots
      .filter((s) => s.fini)
      .map((s) =>
        applyItemToFini(
          s.fini!,
          s.itemId ? inventory.find((it) => it.id === s.itemId) ?? null : null,
        ),
      );
    if (finis.length === 0) return undefined;
    while (finis.length < 3) {
      finis.push({
        ...finis[0]!,
        id: `preview-empty-${finis.length}`,
        name: "(empty)",
        currentHealth: 0,
        maxHealth: 1,
      });
    }
    return {
      id: "preview-player",
      playerId: "player-a",
      name: "Your Team",
      finis: [finis[0]!, finis[1]!, finis[2]!],
    };
  }, [teamSlots, inventory]);

  const showTeamA = liveA ?? previewPlayerTeam;
  const showTeamB = liveB ?? enemyTeam;

  const activeA = showTeamA?.finis.find(
    (f) => !f.fainted && f.currentHealth > 0,
  );
  const activeB = showTeamB?.finis.find(
    (f) => !f.fainted && f.currentHealth > 0,
  );

  const { animA, animB } = useMemo(() => {
    const out: { animA: AnimationState; animB: AnimationState } = {
      animA: "idle",
      animB: "idle",
    };
    if (!playbackEvents.length) return out;
    const last = playbackEvents[playbackIndex - 1] as BattleEvent | undefined;
    if (!last || !showTeamA) return out;
    if (last.type === "ATTACK") {
      const attackerOnA = showTeamA.finis.some(
        (f) => f.id === last.attackerId,
      );
      if (attackerOnA) {
        out.animA = "attack";
        out.animB = "hit";
      } else {
        out.animB = "attack";
        out.animA = "hit";
      }
    } else if (last.type === "PASSIVE_TRIGGER") {
      const onA = showTeamA.finis.some((f) => f.id === last.finiId);
      if (onA) out.animA = "passive";
      else out.animB = "passive";
    } else if (last.type === "FAINT") {
      const onA = showTeamA.finis.some((f) => f.id === last.finiId);
      if (onA) out.animA = "faint";
      else out.animB = "faint";
    }
    return out;
  }, [showTeamA, playbackEvents, playbackIndex]);

  const handleProceedDeathMode = () => {
    setStartError(null);
    const err = startBattle();
    if (err) setStartError(err);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-3">
        <div className="space-y-3 min-w-0">
          {/* Top HP HUD — your team (left) vs the opponent (right), clearly
              labelled + colour-coded so it's obvious whose bars are whose. */}
          <div className="kcard p-3" style={{ display: "flex", gap: 14, alignItems: "stretch" }}>
            <TeamHpHud team={showTeamA} label="Your Team" side="you" />
            <div style={{ alignSelf: "center", fontSize: 13, fontWeight: 900, color: "#9333ea" }}>VS</div>
            <TeamHpHud team={showTeamB} label={enemyTeam?.name ?? "Opponent"} side="them" />
          </div>
          {showTeamA && showTeamB && (
            <ThreeBattleStage
              teamA={showTeamA}
              teamB={showTeamB}
              animA={animA}
              animB={animB}
              activeAId={activeA?.id}
              activeBId={activeB?.id}
            />
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <TeamColumn
              team={showTeamA}
              label="Your Team"
              activeId={activeA?.id}
              stakedId={
                mode === "DEATH" ? deathMode.stakes.teamA.finiId : undefined
              }
            />
            <TeamColumn
              team={showTeamB}
              label={enemyTeam?.name ?? "Opponent"}
              activeId={activeB?.id}
              stakedId={
                mode === "DEATH" ? deathMode.stakes.teamB.finiId : undefined
              }
            />
          </div>

          {playbackStatus === "playing" && (
            <div className="kcard p-3 flex flex-wrap gap-2 items-center">
              <button
                onClick={() => setAutoplay((a) => !a)}
                className="kbtn kbtn-ghost px-4 py-2 text-sm"
              >
                {autoplay ? "⏸ Pause" : "▶ Resume"}
              </button>
              <button onClick={advance} className="kbtn kbtn-ghost px-4 py-2 text-sm">
                👣 Step
              </button>
              <button onClick={skipToEnd} className="kbtn kbtn-grape px-4 py-2 text-sm">
                ⏭ Skip
              </button>
              <span className="ml-auto lcd px-3 py-1 text-xs">
                {playbackIndex} / {playbackEvents.length}
              </span>
            </div>
          )}

          <BattleLog events={playbackEvents} visibleCount={playbackIndex} />
        </div>

        <div className="space-y-3">
          <MarketSignalPanel
            signals={marketSignals}
            predictedFamily={marketRead}
            source={marketMode}
            highlight={[
              ...new Set([
                ...(showTeamA?.finis.map((f) => f.family) ?? []),
                ...(showTeamB?.finis.map((f) => f.family) ?? []),
              ]),
            ]}
          />
        </div>
      </div>

      {/* Death Mode modal opens automatically when entering a Death Match */}
      {previewPlayerTeam && enemyTeam && (
        <DeathModeModal
          open={deathModePending}
          onClose={cancelDeathMode}
          playerTeam={previewPlayerTeam}
          opponentTeam={enemyTeam}
          stakeA={deathMode.stakes.teamA.finiId}
          stakeB={deathMode.stakes.teamB.finiId}
          confirmedA={deathMode.stakes.teamA.confirmed}
          confirmedB={deathMode.stakes.teamB.confirmed}
          confirmInput={deathConfirmInput}
          onConfirmInput={setDeathConfirmInput}
          onPickStake={(side, id) => setDeathStake(side, id)}
          onConfirm={(side) => confirmDeathMode(side)}
          onProceed={handleProceedDeathMode}
          startError={startError}
        />
      )}
    </div>
  );
}

function TeamHpHud({ team, label, side }: {
  team: { finis: { id: number | string; family: string; currentHealth: number; maxHealth: number; fainted?: boolean }[] } | null | undefined;
  label: string;
  side: "you" | "them";
}) {
  if (!team) return null;
  const isYou = side === "you";
  const accent = isYou ? "#16a34a" : "#dc2626";
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 900, color: accent, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6, textAlign: isYou ? "left" : "right" }}>
        {isYou ? "🛡 " : ""}{label}{!isYou ? " ⚔️" : ""}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {team.finis.map((f) => {
          const pct = Math.max(0, Math.min(100, (f.currentHealth / (f.maxHealth || 1)) * 100));
          const ko = !!f.fainted || f.currentHealth <= 0;
          return (
            <div key={f.id} style={{ display: "flex", alignItems: "center", gap: 6, flexDirection: isYou ? "row" : "row-reverse" }}>
              <span style={{ fontSize: 10, fontWeight: 800, color: "#777", width: 42, flexShrink: 0, textAlign: isYou ? "left" : "right", whiteSpace: "nowrap", overflow: "hidden" }}>{f.family}</span>
              <div style={{ flex: 1, height: 10, background: "#e9e7ef", borderRadius: 100, overflow: "hidden", direction: isYou ? "ltr" : "rtl" }}>
                <div style={{ height: "100%", width: `${ko ? 0 : pct}%`, background: isYou ? "linear-gradient(90deg,#22c55e,#16a34a)" : "linear-gradient(90deg,#f87171,#dc2626)", borderRadius: 100, transition: "width 0.4s" }} />
              </div>
              <span style={{ fontSize: 9, fontWeight: 800, color: ko ? "#9ca3af" : accent, width: 26, flexShrink: 0, textAlign: isYou ? "right" : "left" }}>{ko ? "KO" : Math.round(pct)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TeamColumn(props: {
  team?: Team;
  label: string;
  activeId?: string;
  stakedId?: string;
}) {
  if (!props.team) {
    return (
      <div className="kcard p-3 text-inkSoft text-sm italic font-semibold">
        Waiting for {props.label}…
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <div className="label-soft">{props.label}</div>
      {props.team.finis.map((f) => (
        <FiniBattleCard
          key={f.id}
          fini={f}
          active={f.id === props.activeId}
          staked={f.id === props.stakedId}
          compact
        />
      ))}
    </div>
  );
}
