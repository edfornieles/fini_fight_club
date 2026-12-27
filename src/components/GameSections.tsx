/** The Fight Club and Rally sections, shared by the home page and /play so
 *  both pages show the games the same way. */
import { Link } from "react-router-dom";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { asset } from "../lib/assetUrl";
import { CUTE_MODE } from "../config/cuteMode";
import "../pages/landing.css";

export function FightClubSection() {
  return (
  <section className="club-section" style={{ position: "relative", minHeight: "100vh", background: "#fce8e8", overflow: "hidden", display: "flex", alignItems: "center" }}>
    <div style={{
      position: "relative", zIndex: 1, display: "grid", gridTemplateColumns: "1fr 1fr",
      width: "100%", maxWidth: 1200, margin: "0 auto", padding: "0 48px",
      alignItems: "center", minHeight: "100vh",
    }}>
      <div>
        <h2 style={{ fontSize: "clamp(40px, 5vw, 68px)", fontWeight: 900, color: "#0a0a0a", lineHeight: 1.1, letterSpacing: "-2px", margin: 0 }}>
          Finiboo{" "}
          <span style={{ position: "relative", display: "inline-block", whiteSpace: "nowrap" }}>
            <span style={{ position: "relative", zIndex: 1 }}>Fight Club</span>
            <svg aria-hidden style={{ position: "absolute", top: "-22%", left: "-6%", width: "112%", height: "148%", pointerEvents: "none" }} viewBox="0 0 300 80" preserveAspectRatio="none">
              <ellipse cx="150" cy="40" rx="144" ry="34" fill="none" stroke="#4ade80" strokeWidth="5" strokeLinecap="round" />
            </svg>
          </span>
        </h2>
        <p style={{ marginTop: 16, fontSize: 16, color: "#555", fontWeight: 600 }}>Build a team of Finiboos, battle, and win rewards.</p>
        <Link
          to={CUTE_MODE ? "/run" : "/fight-club"}
          style={{ display: "inline-block", marginTop: 28, background: "#0a0a0a", color: "#fff", borderRadius: 100, padding: "14px 28px", fontSize: 15, fontWeight: 700, textDecoration: "none" }}
        >Enter the arena →</Link>
      </div>
      <div className="club-art" style={{ position: "relative", minHeight: 500 }}>
        <img src={asset("/hero/fight_club.webp")} alt="Finiboo fight club characters" style={{ width: "110%", maxWidth: 680, objectFit: "contain", position: "absolute", bottom: 0, right: "-60px" }} />
      </div>
    </div>
  </section>
  );
}

const RallyArt=lazy(()=>import("../components/rally/RallyArt"));
export function RallySection({driver}:{driver:number}){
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
      <h2>Finiboo <span>Rally<svg aria-hidden="true" viewBox="0 0 180 90" preserveAspectRatio="none"><ellipse cx="90" cy="45" rx="86" ry="41" stroke="#ff6955" strokeWidth="5" fill="none"/></svg></span></h2>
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

