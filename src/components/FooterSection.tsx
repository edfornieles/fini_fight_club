import { Link } from "react-router-dom";

export function FooterSection() {
  return (
    <footer style={{
      background: "#0a0a0a",
      padding: "64px 48px 40px",
      fontFamily: "'Nunito', system-ui, sans-serif",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 32,
    }}>
      {/* Logo + arrow */}
      <div style={{ position: "relative", display: "inline-block" }}>
        {/* Bubble "finiboo" logo */}
        <img src="/finiboo-logo.svg" alt="Finiboo" width={241} height={60} style={{ display: "block", height: 60, width: "auto" }} />

        {/* Hand-drawn swooping arrow (SVG) */}
        <svg
          width="100" height="80"
          viewBox="0 0 100 80"
          style={{ position: "absolute", right: -100, top: -10, pointerEvents: "none" }}
          fill="none"
        >
          <path
            d="M10 20 C30 5, 60 5, 75 25 C85 40, 80 60, 65 70"
            stroke="#f9a8d4" strokeWidth="2.5" strokeLinecap="round"
            fill="none"
          />
          {/* Arrowhead */}
          <path
            d="M65 70 L55 58 M65 70 L78 62"
            stroke="#f9a8d4" strokeWidth="2.5" strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Contact line */}
      <p style={{ color: "#fff", fontSize: 18, fontWeight: 700, margin: 0 }}>
        Got questions?{" "}
        <a href="mailto:help@fini.boo" style={{ color: "#f9a8d4", textDecoration: "none" }}>
          Contact us
        </a>
      </p>


      {/* Bottom bar */}
      <div style={{
        width: "100%", maxWidth: 1200,
        display: "flex", justifyContent: "space-between", alignItems: "center",
        borderTop: "1px solid #222", paddingTop: 24,
        fontSize: 13, color: "#555",
      }}>
        <span>© 2026 ed fornieles studios, ltd.</span>
        <div style={{ display: "flex", gap: 24 }}>
          <Link to="/terms" style={{ color: "#888", textDecoration: "underline" }}>Terms and Conditions</Link>
          <Link to="/privacy" style={{ color: "#888", textDecoration: "underline" }}>Privacy Policy</Link>
        </div>
      </div>
    </footer>
  );
}
