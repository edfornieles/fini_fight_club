import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <main style={{ minHeight: "70vh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
      <div>
        <h1 style={{ fontFamily: "Fredoka, sans-serif", fontSize: 40, margin: 0 }}>This page wandered off</h1>
        <p style={{ fontSize: 18, opacity: 0.8 }}>We couldn't find that page.</p>
        <Link to="/" style={{ display: "inline-block", marginTop: 12, padding: "12px 22px", borderRadius: 999, background: "#f472b6", color: "#fff", fontWeight: 700, textDecoration: "none" }}>
          Back home
        </Link>
      </div>
    </main>
  );
}
