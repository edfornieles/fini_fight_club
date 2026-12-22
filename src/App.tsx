import { lazy, Suspense, Component, useEffect, type ReactNode } from "react";
import { reloadForNewVersion, STALE } from "./lib/staleReload";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { CUTE_MODE } from "./config/cuteMode";
import { useCoinStore } from "./state/coinStore";
import { SiteNav } from "./components/SiteNav";
import { NotificationToasts } from "./components/NotificationToasts";
import { TermsGate } from "./components/TermsGate";
import { useBattleResolver } from "./hooks/useBattleResolver";
import { useStrategyExecutor } from "./hooks/useStrategyExecutor";
import { useSharedPriceStream } from "./hooks/useSharedPriceStream";
import { LandingPage } from "./pages/LandingPage";
import { StartPage } from "./pages/StartPage";
import { FiniProfilePage } from "./pages/FiniProfilePage";
import { FiniWidgetPage } from "./pages/FiniWidgetPage";
import { AdoptPage } from "./pages/AdoptPage";
import { TermsPage } from "./pages/TermsPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import { ProductPage } from "./pages/ProductPage";

// Lazy-loaded so the initial mobile / plushie QR load stays tiny.
const WalletSync = CUTE_MODE ? null : lazy(() => import("./components/WalletSync").then(m => ({ default: m.WalletSync })));
const GuestSync = CUTE_MODE ? null : lazy(() => import("./components/GuestSync").then(m => ({ default: m.GuestSync })));
const WelcomeClaimModal = lazy(() => import("./components/WelcomeClaimModal").then(m => ({ default: m.WelcomeClaimModal })));
const DevWalletSwitcher = lazy(() => import("./components/DevWalletSwitcher").then(m => ({ default: m.DevWalletSwitcher })));
const BattleArena = lazy(() => import("./components/BattleArena").then(m => ({ default: m.BattleArena })));
const StableOverlay = lazy(() => import("./components/StableOverlay").then(m => ({ default: m.StableOverlay })));
const LeagueOverlay = lazy(() => import("./components/LeagueOverlay").then(m => ({ default: m.LeagueOverlay })));
const TournamentOverlay = lazy(() => import("./components/TournamentOverlay").then(m => ({ default: m.TournamentOverlay })));
const LeaderboardOverlay = lazy(() => import("./components/LeaderboardOverlay").then(m => ({ default: m.LeaderboardOverlay })));

const RallyPage = lazy(() => import("./pages/RallyPage").then(m => ({ default: m.RallyPage })));
const RunPage = lazy(() => import("./pages/DojoPage").then(m => ({ default: m.DojoPage })));
const PantryPage = lazy(() => import("./pages/PantryPage").then(m => ({ default: m.PantryPage })));
const PlayPage = lazy(() => import("./pages/PlayPage").then(m => ({ default: m.PlayPage })));
const TradePage = lazy(() => import("./pages/TradePage").then(m => ({ default: m.TradePage })));
const CryptoArenaPage = lazy(() => import("./pages/CryptoArenaPage").then(m => ({ default: m.CryptoArenaPage })));
const AssetPage = lazy(() => import("./pages/AssetPage").then(m => ({ default: m.AssetPage })));
const BattlePage = lazy(() => import("./pages/BattlePage").then(m => ({ default: m.BattlePage })));
const ClaimPage = lazy(() => import("./pages/ClaimPage").then(m => ({ default: m.ClaimPage })));
const AccountPage = lazy(() => import("./pages/AccountPage").then(m => ({ default: m.AccountPage })));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then(m => ({ default: m.ProfilePage })));
const LeaderboardPage = lazy(() => import("./pages/LeaderboardPage").then(m => ({ default: m.LeaderboardPage })));
const FiniLeaderboardPage = lazy(() => import("./pages/FiniLeaderboardPage").then(m => ({ default: m.FiniLeaderboardPage })));
const FightClubPage = lazy(() => import("./pages/FightClubPage").then(m => ({ default: m.FightClubPage })));
const PlayerProfilePage = lazy(() => import("./pages/PlayerProfilePage").then(m => ({ default: m.PlayerProfilePage })));
const ChallengePage = lazy(() => import("./pages/ChallengePage").then(m => ({ default: m.ChallengePage })));
const TournamentPage = lazy(() => import("./pages/TournamentPage").then(m => ({ default: m.TournamentPage })));
const StrategiesPage = lazy(() => import("./pages/StrategiesPage").then(m => ({ default: m.StrategiesPage })));
const AdminBotsPage = lazy(() => import("./pages/AdminBotsPage").then(m => ({ default: m.AdminBotsPage })));
const Fini3DTestPage = lazy(() => import("./pages/Fini3DTestPage").then(m => ({ default: m.Fini3DTestPage })));
const AnimLabPage = lazy(() => import("./pages/AnimLabPage").then(m => ({ default: m.AnimLabPage })));

class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null };
  static getDerivedStateFromError(e: unknown) {
    if (e instanceof Error && STALE.test(e.message)) reloadForNewVersion();
    return { error: e instanceof Error ? e.message + "\n" + (e as Error).stack : String(e) };
  }
  render() {
    if (this.state.error) return (
      <div style={{ fontFamily: "monospace", padding: 24, background: "#fff", color: "#c00", whiteSpace: "pre-wrap", fontSize: 13, maxHeight: "100vh", overflow: "auto" }}>
        <strong>Runtime error:</strong>
        {"\n\n"}{this.state.error}
      </div>
    );
    return this.props.children;
  }
}

export default function App() {
  const { pathname } = useLocation();
  if (CUTE_MODE && /^\/race\/?$/.test(pathname)) {
    return <ErrorBoundary><Suspense fallback={<p>Getting the grid ready…</p>}><RallyPage /></Suspense></ErrorBoundary>;
  }
  if (/^\/run\/?$/.test(pathname)) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<p>Setting up the clearing…</p>}>
          <Routes><Route path="/run" element={<RunPage />} /></Routes>
        </Suspense>
      </ErrorBoundary>
    );
  }
  return <MainApp />;
}

function MainApp() {
  // Crypto hooks no-op automatically when CUTE_MODE is true.
  useBattleResolver();
  useStrategyExecutor();
  useSharedPriceStream();
  useEffect(() => {
    if (!CUTE_MODE) useCoinStore.getState().loadEconomy();
  }, []);
  const { pathname } = useLocation();
  const isWidget = pathname.startsWith("/widget");
  const isWelcome = pathname === "/" || pathname === "/start" || pathname === "/privacy" || pathname === "/terms" || pathname.startsWith("/adopt");
  return (
    <>
      <Suspense fallback={null}>
        {WalletSync && <WalletSync />}
        {GuestSync && <GuestSync />}
        {!isWidget && !(CUTE_MODE && isWelcome) && <WelcomeClaimModal />}
      </Suspense>
      {!isWidget && <SiteNav />}
      {!isWidget && !CUTE_MODE && (
        <Suspense fallback={null}>
          <DevWalletSwitcher />
        </Suspense>
      )}
      {!isWidget && <NotificationToasts />}
      {!isWidget && pathname !== "/privacy" && pathname !== "/terms" && <TermsGate />}
      <ErrorBoundary>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/start" element={<StartPage />} />
            <Route path="/trade" element={<TradePage />} />
            <Route path="/collection" element={<TradePage />} />
            <Route path="/pantry" element={<PantryPage />} />
            <Route path="/play" element={<PlayPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/shop/:handle" element={<ProductPage />} />
            {/* Crypto surfaces — hidden in cute mode, redirected home. */}
            {CUTE_MODE ? (
              <>
                <Route path="/crypto" element={<Navigate to="/" replace />} />
                <Route path="/crypto/:asset" element={<Navigate to="/" replace />} />
                <Route path="/battle/:battleId" element={<Navigate to="/" replace />} />
                <Route path="/claim" element={<Navigate to="/" replace />} />
              </>
            ) : (
              <>
                <Route path="/crypto" element={<CryptoArenaPage />} />
                <Route path="/crypto/:asset" element={<AssetPage />} />
                <Route path="/battle/:battleId" element={<BattlePage />} />
                <Route path="/claim" element={<ClaimPage />} />
              </>
            )}
            {CUTE_MODE ? (
              <>
                {["/account", "/profile", "/fight-club/*", "/p/:wallet", "/challenge", "/strategies", "/tournament", "/admin/bots"].map((p) => (
                  <Route key={p} path={p} element={<Navigate to={p.startsWith("/fight-club") ? "/run" : "/start"} replace />} />
                ))}
              </>
            ) : (
              <>
                <Route path="/account" element={<AccountPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/fight-club/*" element={<FightClubPage />} />
                <Route path="/p/:wallet" element={<PlayerProfilePage />} />
                <Route path="/challenge" element={<ChallengePage />} />
                <Route path="/strategies" element={<StrategiesPage />} />
                <Route path="/tournament" element={<TournamentPage />} />
                <Route path="/admin/bots" element={<AdminBotsPage />} />
              </>
            )}
            <Route path="/leaderboard" element={CUTE_MODE ? <FiniLeaderboardPage /> : <LeaderboardPage />} />
            <Route path="/fini/:tokenId" element={<FiniProfilePage />} />
            <Route path="/widget/:tokenId" element={<FiniWidgetPage />} />
            <Route path="/adopt" element={<AdoptPage />} />
            <Route path="/adopt/:code" element={<AdoptPage />} />
            <Route path="/fini-3d-test" element={<Fini3DTestPage />} />
            <Route path="/anim-lab" element={<AnimLabPage />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
      {!isWidget && !CUTE_MODE && (
        <Suspense fallback={null}>
          <BattleArena />
          <StableOverlay />
          <LeagueOverlay />
          <TournamentOverlay />
          <LeaderboardOverlay />
        </Suspense>
      )}
    </>
  );
}
