/** Shared layout for the plain-language pages: /privacy, /terms and /memory. */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./policyPage.css";

export const HelpEmail = () => <a href="mailto:help@fini.boo">help@fini.boo</a>;

export function PolicyPage({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <main className="policy">
      <div>
        <h1>{title}</h1>
        {updated && <p className="policy-date">Last updated {updated}</p>}
        {children}
        <Link to="/" className="policy-back">← Back to Finiboo</Link>
      </div>
    </main>
  );
}

export function PolicySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
