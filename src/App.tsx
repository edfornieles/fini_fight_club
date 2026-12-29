import { lazy, Suspense, Component, useLayoutEffect, type ReactNode } from "react";
import { reloadForNewVersion, STALE } from "./lib/staleReload";
import { Routes, Route, Navigate, useLocation, useNavigationType } from "react-router-dom";
import { sharePath } from "./game/dojo/shareLinks";
import { useAccount } from "./state/accountStore";
import { SiteNav } from "./components/SiteNav";
import { TermsGate } from "./components/TermsGate";
import { NoSignal } from "./components/NoSignal";
const LandingPage = lazy(() => import("./pages/LandingPage").then(m => ({ default: m.LandingPage })));
const MeetPage = lazy(() => import("./pages/MeetPage").then(m => ({ default: m.MeetPage })));
const ErrandPage = lazy(() => import("./pages/ErrandPage").then(m => ({ default: m.ErrandPage })));
const VisitPage = lazy(() => import("./pages/VisitPage").then(m => ({ default: m.VisitPage })));
const PostcardPage = lazy(() => import("./pages/PostcardPage").then(m => ({ default: m.PostcardPage })));
const StartPage = lazy(() => import("./pages/StartPage").then(m => ({ default: m.StartPage })));
const FiniProfilePage = lazy(() => import("./pages/FiniProfilePage").then(m => ({ default: m.FiniProfilePage })));
const FiniWidgetPage = lazy(() => import("./pages/FiniWidgetPage").then(m => ({ default: m.FiniWidgetPage })));
const AdoptPage = lazy(() => import("./pages/AdoptPage").then(m => ({ default: m.AdoptPage })));
const TermsPage = lazy(() => import("./pages/TermsPage").then(m => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage").then(m => ({ default: m.PrivacyPage })));
const MemoryPage = lazy(() => import("./pages/MemoryPage").then(m => ({ default: m.MemoryPage })));
const TogetherPage = lazy(() => import("./pages/TogetherPage").then(m => ({ default: m.TogetherPage })));
const SendThingPage = lazy(() => import("./pages/SendThingPage").then(m => ({ default: m.SendThingPage })));
const LookPage = lazy(() => import("./pages/LookPage").then(m => ({ default: m.LookPage })));
const MakePage = lazy(() => import("./pages/MakePage").then(m => ({ default: m.MakePage })));
const SubmitGamePage = lazy(() => import("./pages/SubmitGamePage").then(m => ({ default: m.SubmitGamePage })));
const ProductPage = lazy(() => import("./pages/ProductPage").then(m => ({ default: m.ProductPage })));

// Lazy-loaded so the initial mobile / plushie QR load stays tiny.

const RallyPage = lazy(() => import("./pages/RallyPage").then(m => ({ default: m.RallyPage })));
const SulkPage = lazy(() => import("./pages/SulkPage").then(m => ({ default: m.SulkPage })));
const RunPage = lazy(() => import("./pages/DojoPage").then(m => ({ default: m.DojoPage })));
const PantryPage = lazy(() => import("./pages/PantryPage").then(m => ({ default: m.PantryPage })));
const DiscordPage = lazy(() => import("./pages/DiscordPage").then(m => ({ default: m.DiscordPage })));
const TradePage = lazy(() => import("./pages/TradePage").then(m => ({ default: m.TradePage })));
const CollectionPage = lazy(() => import("./pages/CollectionPage").then(m => ({ default: m.CollectionPage })));
const FiniLeaderboardPage = lazy(() => import("./pages/FiniLeaderboardPage").then(m => ({ default: m.FiniLeaderboardPage })));
const Fini3DTestPage = lazy(() => import("./pages/Fini3DTestPage").then(m => ({ default: m.Fini3DTestPage })));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage").then(m => ({ default: m.NotFoundPage })));
const AnimLabPage = lazy(() => import("./pages/AnimLabPage").then(m => ({ default: m.AnimLabPage })));

class ErrorBoundary extends Component<{ children: ReactNode; page?: string }, { error: string | null }> {
  state: { error: string | null } = { error: null };
  // One broken page must not take the others with it.
  componentDidUpdate(was: { page?: string }) { if (this.state.error !== null && was.page !== this.props.page) this.setState({ error: null }); }
  static getDerivedStateFromError(e: unknown) {
    // A part that couldn't be fetched: an empty page for now, and NoSignal says why.
    if (e instanceof Error && STALE.test(e.message)) { void reloadForNewVersion(); return { error: "" }; }
    return { error: e instanceof Error ? e.message + "\n" + (e as Error).stack : String(e) };
  }
  render() {
    if (this.state.error === "") return <div style={{ minHeight: "80vh" }} />;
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
  return <><Site /><NoSignal /></>;
}

function Site() {
  const { pathname, hash } = useLocation(), how = useNavigationType();
  // A new page starts at its top. Going back keeps your place.
  useLayoutEffect(() => { if (how !== "POP" && !hash) window.scrollTo({ top: 0, behavior: "instant" }); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  // Normally api/share.js answers these; this covers local dev and other hosts.
  const shared = sharePath(pathname);
  if (shared) return <Navigate to={shared} replace />;
  if (/^\/race\/?$/.test(pathname)) {
    return <ErrorBoundary><Suspense fallback={<p>Getting the grid ready…</p>}><RallyPage /></Suspense></ErrorBoundary>;
  }
  if (/^\/sulk\/?$/.test(pathname)) return <ErrorBoundary><Suspense fallback={null}><SulkPage /></Suspense></ErrorBoundary>;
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
  const isVisit = /^\/(visit|postcard)(\/|$)/.test(pathname);
  return (
    <>
      {!isWidget && <SiteNav />}
      {/* Opening a first pack (at / or /meet) and /visit carry the notice themselves, and a postcard keeps nothing. */}
      {!isWidget && !isVisit && !(pathname === "/" && newHere) && pathname !== "/meet" && pathname !== "/privacy" && pathname !== "/terms" && <TermsGate />}
      <ErrorBoundary page={pathname}>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/meet" element={<MeetPage />} />
            <Route path="/errand" element={<ErrandPage />} />
            <Route path="/visit/:fini?" element={<VisitPage />} />
            <Route path="/postcard/:code" element={<PostcardPage />} />
            <Route path="/start" element={<StartPage />} />
            <Route path="/trade" element={<TradePage />} />
            <Route path="/collection" element={<CollectionPage />} />
            <Route path="/pantry" element={<PantryPage />} />
            <Route path="/discord" element={<DiscordPage />} />
            <Route path="/make" element={<MakePage />} />
            <Route path="/make/submit" element={<SubmitGamePage />} />
            <Route path="/make/thing" element={<SendThingPage />} />
            <Route path="/make/look" element={<LookPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/memory" element={<MemoryPage />} />
            <Route path="/together" element={<TogetherPage />} />
            <Route path="/shop/:handle" element={<ProductPage />} />
            {/* Pages that no longer exist: old links and bookmarks still land somewhere. */}
            {["/crypto/*", "/battle/*", "/claim"].map((p) => <Route key={p} path={p} element={<Navigate to="/" replace />} />)}
            {["/account", "/profile", "/p/*", "/challenge", "/strategies", "/tournament", "/play"].map((p) => <Route key={p} path={p} element={<Navigate to="/start" replace />} />)}
            <Route path="/fight-club/*" element={<Navigate to="/run" replace />} />
            <Route path="/leaderboard" element={<FiniLeaderboardPage />} />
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
    </>
  );
}
