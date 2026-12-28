import "./lib/visits"; // first: it checks whether anything was saved on this device before today
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import "./state/homeStore"; // treats, energy, closeness, gift and jobs follow the account
import "./state/bondSync"; // so does the diary
import "./state/worldSync"; // so do the favourite and names, shared with the apps

import { reloadForNewVersion, STALE } from "./lib/staleReload";
window.addEventListener("vite:preloadError", (e) => { e.preventDefault(); reloadForNewVersion(); });
window.addEventListener("unhandledrejection", (e) => { if (STALE.test(String(e.reason?.message ?? e.reason))) reloadForNewVersion(); });
window.addEventListener("error", (e) => { if (STALE.test(String(e.message))) reloadForNewVersion(); });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
