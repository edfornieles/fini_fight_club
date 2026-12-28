/** Shown when part of the site couldn't be fetched: the page stays, and one press carries on once the connection is back. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import { forgetMissing, onPartMissing, partMissing, reachable } from "../lib/staleReload";
import "../styles/finiboo.css";
import "./NoSignal.css";

export function NoSignal() {
  const missing = useSyncExternalStore(onPartMissing, partMissing);
  const [back, setBack] = useState(false), [trying, setTrying] = useState(false), [tried, setTried] = useState(false);
  const { pathname } = useLocation();
  useEffect(forgetMissing, [pathname]);
  useEffect(() => {
    if (!missing) return;
    const look = () => void reachable().then(setBack);
    setTried(false);
    look();
    const t = window.setInterval(look, 10_000);
    window.addEventListener("online", look);
    return () => { window.clearInterval(t); window.removeEventListener("online", look); };
  }, [missing]);
  if (!missing) return null;
  const carryOn = async () => {
    setTrying(true);
    if (await reachable()) return location.reload();
    setBack(false);
    setTried(true);
    setTrying(false);
  };
  return (
    <div className="no-signal" role="status">
      <p>{back ? "Part of this page didn't load." : tried ? "Still no connection. What you have is safe on this device." : "No connection. What you have is safe on this device."}</p>
      <button type="button" className="fb-button" disabled={trying} onClick={() => void carryOn()}>{trying ? "Trying" : back ? "Load it again" : "Try again"}</button>
    </div>
  );
}
