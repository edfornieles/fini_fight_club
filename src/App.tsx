import { lazy, Suspense, Component, type ReactNode } from "react";
import { reloadForNewVersion, STALE } from "./lib/staleReload";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { CUTE_MODE } from "./config/cuteMode";
import { sharePath } from "./game/dojo/shareLinks";
import { SiteNav } from "./components/SiteNav";
import { NotificationToasts } from "./components/NotificationToasts";
import { TermsGate } from "./components/TermsGate";
const LandingPage = lazy(() => import("./pages/LandingPage").then(m => ({ default: m.LandingPage })));
import { useAccount } from "./state/accountStore";
const MeetPage = lazy(() => import("./pages/MeetPage").then(m => ({ default: m.MeetPage })));
const ErrandPage = lazy(() => import("./pages/ErrandPage").then(m => ({ default: m.ErrandPage })));
const VisitPage = lazy(() => import("./pages/VisitPage").then(m => ({ default: m.VisitPage })));
const StartPage = lazy(() => import("./pages/StartPage").then(m => ({ default: m.StartPage })));
const FiniProfilePage = lazy(() => import("./pages/FiniProfilePage").then(m => ({ default: m.FiniProfilePage })));
const FiniWidgetPage = lazy(() => import("./pages/FiniWidgetPage").then(m => ({ default: m.FiniWidgetPage })));
const AdoptPage = lazy(() => import("./pages/AdoptPage").then(m => ({ default: m.AdoptPage })));
const TermsPage = lazy(() => import("./pages/TermsPage").then(m => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage").then(m => ({ default: m.PrivacyPage })));
const ProductPage = lazy(() => import("./pages/ProductPage").then(m => ({ default: m.ProductPage })));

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
const DiscordPage = lazy(() => import("./pages/DiscordPage").then(m => ({ default: m.DiscordPage })));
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
const NotFoundPage = lazy(() => import("./pages/NotFoundPage").then(m => ({ default: m.NotFoundPage })));
// Price feeds and battle timers exist only in the crypto build.
const CryptoRuntime = CUTE_MODE ? null : lazy(() => import("./components/CryptoRuntime").then(m => ({ default: m.CryptoRuntime })));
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
  // Normally api/share.js answers these; this covers local dev and other hosts.
  const shared = sharePath(pathname);
  if (shared) return <Navigate to={shared} replace />;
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
  const { pathname } = useLocation();
  const newHere = useAccount((s) => !s.starters);
  const isWidget = pathname.startsWith("/widget");
  const isVisit = /^\/visit(\/|$)/.test(pathname);
  const isWelcome = pathname === "/" || pathname === "/start" || pathname === "/meet" || pathname === "/privacy" || pathname === "/terms" || pathname.startsWith("/adopt") || isVisit;
  return (
    <>
      <Suspense fallback={null}>
        {CryptoRuntime && <CryptoRuntime />}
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
      {/* Opening a first pack (at / or /meet) and /visit carry the notice themselves. */}
      {!isWidget && !isVisit && !(pathname === "/" && newHere) && pathname !== "/meet" && pathname !== "/privacy" && pathname !== "/terms" && <TermsGate />}
      <ErrorBoundary>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/meet" element={<MeetPage />} />
            <Route path="/errand" element={<ErrandPage />} />
            <Route path="/visit/:fini?" element={<VisitPage />} />
            <Route path="/start" element={<StartPage />} />
            <Route path="/trade" element={<TradePage />} />
            <Route path="/collection" element={<TradePage />} />
            <Route path="/pantry" element={<PantryPage />} />
            <Route path="/play" element={<PlayPage />} />
            <Route path="/discord" element={<DiscordPage />} />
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
                {["/account", "/profile", "/fight-club/*", "/p/:wallet", "/challenge", "/strategies", "/tournament"].map((p) => (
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
              </>
            )}
            {import.meta.env.DEV && <Route path="/admin/bots" element={<AdminBotsPage />} />}
            <Route path="/leaderboard" element={CUTE_MODE ? <FiniLeaderboardPage /> : <LeaderboardPage />} />
            <Route path="/fini/:tokenId" element={<FiniProfilePage />} />
            <Route path="/widget/:tokenId" element={<FiniWidgetPage />} />
            <Route path="/adopt" element={<AdoptPage />} />
            <Route path="/adopt/:code" element={<AdoptPage />} />
            {/* Test pages: local development only. */}
            {import.meta.env.DEV && <Route path="/fini-3d-test" element={<Fini3DTestPage />} />}
            {import.meta.env.DEV && <Route path="/anim-lab" element={<AnimLabPage />} />}
            <Route path="*" element={<NotFoundPage />} />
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
