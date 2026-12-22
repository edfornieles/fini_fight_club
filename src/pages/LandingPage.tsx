import { Link } from "react-router-dom";
import { asset } from "../lib/assetUrl";
import { ExploreSection } from "../components/ExploreSection";
import { FooterSection } from "../components/FooterSection";
import { StoreSection } from "../components/StoreSection";
import { CUTE_MODE } from "../config/cuteMode";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { BestBudHero } from "../components/BestBudHero";
import { RipPackBanner } from "../components/RipPackBanner";
import { lazy, Suspense,useEffect,useRef,useState } from "react";
import "./landing.css";

const S = { fontFamily: "'Nunito', system-ui, sans-serif" };

const RallyArt=lazy(()=>import("../components/rally/RallyArt"));
function RallySection({driver}:{driver:number}){
 const stage=useRef<HTMLDivElement>(null);
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  if(!stage.current)return;
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:"240px"});
  observer.observe(stage.current);
  return ()=>observer.disconnect()
 },[]);
 return <section id="rally" className="club-section home-rally">
   <div>
    <div>
      <h2>Fini <span>Rally<svg aria-hidden="true" viewBox="0 0 180 90" preserveAspectRatio="none"><ellipse cx="90" cy="45" rx="86" ry="41" stroke="#ff6955" strokeWidth="5" fill="none"/></svg></span></h2>
      <p>Pick your driver, chase stars and drift through Acornwood.</p>
      <Link to="/race">Start your engines →</Link>
    </div>
    <div ref={stage} className="rally-art" aria-hidden="true">
      <svg viewBox="0 0 500 400" fill="none" stroke="white" strokeLinecap="round">
       <path d="M44 238L456 134M90 285L489 183M175 316L444 247" strokeWidth="9"/>
       <path d="M82 211L391 131M95 311L415 223M214 319L482 244" strokeWidth="3"/>
      </svg>
      {visible&&<Suspense fallback={null}><RallyArt driver={driver}/></Suspense>}
    </div>
   </div>
 </section>
}

export function LandingPage() {
  const starters = useAccount((s) => s.starters);
  const accountId = useAccount((s) => s.id);
  // Local dev only: /?visitor=1 previews the home page as a signed-out visitor sees it.
  const visitorPreview = import.meta.env.DEV && new URLSearchParams(location.search).has("visitor");
  const { bestBud, load: loadBud } = useBestBud();
  useEffect(() => loadBud(accountId), [accountId, loadBud]);
  const myBud = starters && bestBud && starters.includes(bestBud) ? bestBud : null;
  return (
    <div style={S}>
      {/* Not signed in yet: rip-a-pack banner above the intro */}
      {(!accountId || visitorPreview) && <RipPackBanner />}
      {/* ── Hero: your best bud's room once you have one, otherwise the intro ── */}
      {myBud ? <BestBudHero tokenId={myBud} /> : (
      <section className="hero-section" style={{
        background: "#c7f6fb", minHeight: "calc(100vh - 64px)",
        display: "flex", alignItems: "center", padding: "0 48px",
        overflow: "hidden", position: "relative",
      }}>
        <div style={{
          display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40,
          width: "100%", maxWidth: 1200, margin: "0 auto", alignItems: "center",
        }}>
          <div style={{ paddingBottom: 40 }}>
            <h1 style={{ fontSize: "clamp(40px, 5.5vw, 76px)", fontWeight: 900, color: "#0a0a0a", lineHeight: 1.08, letterSpacing: "-2px", margin: 0 }}>
              Digital cuties for{" "}
              <span style={{ position: "relative", display: "inline-block", whiteSpace: "nowrap" }}>
                <span style={{ position: "relative", zIndex: 1 }}>everything that</span>
                <svg aria-hidden style={{ position: "absolute", top: "-18%", left: "-4%", width: "108%", height: "136%", pointerEvents: "none" }} viewBox="0 0 340 80" preserveAspectRatio="none">
                  <ellipse cx="170" cy="40" rx="165" ry="36" fill="none" stroke="#60a5fa" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
              {" "}matters
            </h1>
            <p style={{ marginTop: 28, fontSize: 17, color: "#444", lineHeight: 1.6, maxWidth: 420, fontWeight: 500 }}>
              Finis are digital beings that embody the emotional ties between people and the world around them.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 36 }}>
              <Link
                to="/start"
                style={{ background: "#0a0a0a", color: "#fff", border: "none", borderRadius: 100, padding: "14px 28px", fontSize: 15, fontWeight: 700, cursor: "pointer", textDecoration: "none", display: "inline-block" }}
              >
                {starters ? "My Guys" : "Open your starter pack"}
              </Link>
              <Link
                to={starters ? `/widget/${starters[0]}` : "/start"}
                style={{ background: "#fff", color: "#0a0a0a", border: "2px solid #0a0a0a", borderRadius: 100, padding: "14px 26px", fontSize: 15, fontWeight: 700, cursor: "pointer", textDecoration: "none", display: "inline-block" }}
              >
                {starters ? "Open live widget" : "Try the pack reveal"}
              </Link>
              <a
                href="#explore"
                onClick={e => {
                  e.preventDefault();
                  document.getElementById("explore")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                style={{ background: "transparent", color: "#0a0a0a", border: "2px solid rgba(10,10,10,0.22)", borderRadius: 100, padding: "14px 26px", fontSize: 15, fontWeight: 700, cursor: "pointer", textDecoration: "none", display: "inline-block" }}
              >
                View collection
              </a>
            </div>
            <p style={{ marginTop: 18, fontSize: 13.5, fontWeight: 700, color: "#444" }}>
              Got a plushie tag?{" "}
              <Link to="/adopt/plush-001" style={{ color: "#be185d", textDecoration: "underline" }}>
                Unbox your digital twin →
              </Link>
            </p>
          </div>
          <div className="hero-art" style={{ position: "relative", display: "flex", alignItems: "flex-end", justifyContent: "center", minHeight: 480 }}>
            <video autoPlay loop muted playsInline preload="auto" style={{ height: "88%", maxHeight: 480, width: "auto", objectFit: "contain", position: "relative", zIndex: 1, marginRight: "5%" }}>
              <source src={asset("/hero/sunflower.mp4")} type="video/mp4" />
            </video>
          </div>
        </div>
      </section>
      )}


      {/* ── Fight Club Section ── */}
      <section className="club-section" style={{ position: "relative", minHeight: "100vh", background: "#fce8e8", overflow: "hidden", display: "flex", alignItems: "center" }}>
        <div style={{
          position: "relative", zIndex: 1, display: "grid", gridTemplateColumns: "1fr 1fr",
          width: "100%", maxWidth: 1200, margin: "0 auto", padding: "0 48px",
          alignItems: "center", minHeight: "100vh",
        }}>
          <div>
            <h2 style={{ fontSize: "clamp(40px, 5vw, 68px)", fontWeight: 900, color: "#0a0a0a", lineHeight: 1.1, letterSpacing: "-2px", margin: 0 }}>
              Fini{" "}
              <span style={{ position: "relative", display: "inline-block", whiteSpace: "nowrap" }}>
                <span style={{ position: "relative", zIndex: 1 }}>Fight Club</span>
                <svg aria-hidden style={{ position: "absolute", top: "-22%", left: "-6%", width: "112%", height: "148%", pointerEvents: "none" }} viewBox="0 0 300 80" preserveAspectRatio="none">
                  <ellipse cx="150" cy="40" rx="144" ry="34" fill="none" stroke="#4ade80" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
            </h2>
            <p style={{ marginTop: 16, fontSize: 16, color: "#555", fontWeight: 600 }}>Build a team of Finis, battle, and win rewards.</p>
            <Link
              to={CUTE_MODE ? "/run" : "/fight-club"}
              style={{ display: "inline-block", marginTop: 28, background: "#0a0a0a", color: "#fff", borderRadius: 100, padding: "14px 28px", fontSize: 15, fontWeight: 700, textDecoration: "none" }}
            >Enter the arena →</Link>
          </div>
          <div className="club-art" style={{ position: "relative", minHeight: 500 }}>
            <img src={asset("/hero/fight_club.png")} alt="Fini fight club characters" style={{ width: "110%", maxWidth: 680, objectFit: "contain", position: "absolute", bottom: 0, right: "-60px" }} />
          </div>
        </div>
      </section>

      {CUTE_MODE&&<RallySection driver={myBud??starters?.[0]??1214}/>}
      <StoreSection />
      <ExploreSection />
      <FooterSection />

      {!CUTE_MODE && (
        <div style={{ background: "#f9fafb", borderTop: "1px solid #e5e7eb", padding: "16px 48px", fontSize: 11, color: "#9ca3af", lineHeight: 1.6 }}>
          CUTE$ is a non-transferable game currency. CUTE$ cannot be withdrawn or exchanged for money or crypto. This is a game, not financial advice. Crypto price data may be delayed or inaccurate. Do not use this site as a trading tool.
        </div>
      )}
    </div>
  );
}
