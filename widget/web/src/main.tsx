import { createRoot } from "react-dom/client";
import { Component, type ReactNode } from "react";
import { App } from "./App";
import { useGame } from "./game";
import { pressSlowly } from "./press";
import "../../../src/styles/finiboo.css";
import "./app.css";

declare const __DESK__: boolean; // building the page that shows a whole phone (scripts/page.mjs)

pressSlowly(document);

/** If something breaks, say so and offer a way back, rather than showing nothing. */
class Safe extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  render() {
    return this.state.broke ? <section className="cover"><h1>Something fell over</h1><p>Your Finiboos are safe.</p><button className="go" onClick={() => location.reload()}>Try again</button></section> : this.props.children;
  }
}

// Pictures of the empty places, for the widget's backgrounds (scripts/worlds.mjs). Never reached in the app.
if (import.meta.env.DEV && location.search.includes("place=")) void import("./PlaceShot").then(({ PlaceShot }) => createRoot(document.getElementById("root")!).render(<PlaceShot />));
else if (import.meta.env.DEV && location.search.includes("land=")) void import("./LandShot").then(({ LandShot }) => createRoot(document.getElementById("root")!).render(<LandShot />));
else if (import.meta.env.DEV && location.search.includes("film=")) void import("./Film").then(({ Film }) => createRoot(document.getElementById("root")!).render(<Film />));
else if (import.meta.env.DEV && location.search.includes("look=")) void import("./look").then((m) => m.look());
else if (__DESK__ || (import.meta.env.DEV && location.search.includes("desk"))) void import("./pretend").then(async ({ desk, begin }) => {
  desk.on = true;
  begin();
  useGame.getState().reload();
  const [{ Desk }] = await Promise.all([import("./Desk"), document.fonts.load("600 40px 'Familjen Grotesk'").catch(() => {})]);
  document.documentElement.classList.add("desk");
  createRoot(document.getElementById("root")!).render(<Safe><Desk><App /></Desk></Safe>);
});
else void document.fonts.load("600 40px 'Familjen Grotesk'").finally(() => createRoot(document.getElementById("root")!).render(<Safe><App /></Safe>));
