import { Link } from "react-router-dom";
import "../styles/finiboo.css";
import "../components/home/home.css";

export function NotFoundPage({ what = "This page" }: { what?: string }) {
  return (
    <main className="home" style={{ minHeight: "80vh", display: "grid", placeContent: "center", justifyItems: "center", gap: 14, padding: 24, textAlign: "center" }}>
      <h1 style={{ fontSize: "clamp(38px, 8vw, 72px)" }}>{what} wandered off</h1>
      <p style={{ fontSize: 19 }}>We looked behind everything.</p>
      <Link className="fb-button" to="/" style={{ marginTop: 12 }}>Back home</Link>
    </main>
  );
}
