import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { CUTE_MODE } from "./config/cuteMode";
import "./index.css";

// Only download wagmi / RainbowKit / wallet SDKs in the legacy crypto build.
const Web3Providers = CUTE_MODE ? null : lazy(() => import("./components/Web3Providers"));

const tree = (
  <BrowserRouter>
    <App />
  </BrowserRouter>
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {Web3Providers ? (
      <Suspense fallback={null}>
        <Web3Providers>{tree}</Web3Providers>
      </Suspense>
    ) : (
      tree
    )}
  </StrictMode>,
);
