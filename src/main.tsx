import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import "./state/bondSync"; // friendship, diary and names follow the account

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
