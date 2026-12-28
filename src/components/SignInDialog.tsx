/** Sign in with Google or an email link, over whatever page you are on. */
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as KeyboardEventOf } from "react";
import { createPortal } from "react-dom";
import { useAccount } from "../state/accountStore";
import "../styles/finiboo.css";
import "./signInDialog.css";

/** `why`: what signing in is for, when something asked for it. */
export function SignInDialog({ onClose, why }: { onClose: () => void; why?: string }) {
  const { id, email, starters, playOnThisDevice } = useAccount();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // The keyboard goes into the box, stays in it, and goes back to where it was.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => was?.focus?.({ preventScroll: true });
  }, []);
  function stay(e: KeyboardEventOf<HTMLDivElement>) {
    if (e.key !== "Tab" || !box.current) return;
    const all = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), a[href]")];
    const at = document.activeElement, end = e.shiftKey ? all[0] : all[all.length - 1];
    if (at !== end && !(e.shiftKey && at === box.current)) return;
    e.preventDefault();
    (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
  }

  return createPortal(
    <div className="sign-in" onClick={onClose}>
      <div ref={box} tabIndex={-1} onKeyDown={stay} className="sign-in__box" role="dialog" aria-modal="true" aria-label="Log in or sign up" onClick={(e) => e.stopPropagation()}>
        <h2>Log in or sign up</h2>
        <p>{why ?? "Your Finiboos, Stars and chats, on every device. It's free."}</p>
        {starters && !email && <p>New here? The Finiboos on this device come with you. If you already have an account, you'll get the ones on it, and these stay behind.</p>}
        <SignIn />
        {/* Start the guest account first, so closing keeps them on the page instead of going home. */}
        <button type="button" className="sign-in__quiet" onClick={() => { if (!id) playOnThisDevice(); onClose(); }}>Not now</button>
      </div>
    </div>,
    document.body,
  );
}

function SignIn() {
  const { sendLink, withGoogle } = useAccount();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const problem = await sendLink(email.trim());
    setBusy(false);
    if (problem) setError(problem);
    else setSentTo(email.trim());
  }
  async function google() {
    setBusy(true);
    setError("");
    const problem = await withGoogle();
    if (!problem) return; // on the way to Google
    setError(problem);
    setBusy(false);
  }

  if (sentTo)
    return (
      <div className="sign-in__sent" role="status">
        <b>Check your email</b>
        <p>We sent a sign-in link to {sentTo}. Open it on this device.</p>
        <button type="button" className="sign-in__quiet" onClick={() => setSentTo("")}>Use a different email</button>
      </div>
    );
  return (
    <>
      <button type="button" className="sign-in__google" disabled={busy} onClick={() => void google()}><GoogleMark />Continue with Google</button>
      <form onSubmit={submit}>
        <input type="email" required autoComplete="email" placeholder="Your email" aria-label="Your email" aria-describedby={error ? "sign-in-error" : undefined}
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="fb-button" disabled={busy}>Email me a link</button>
      </form>
      {error && <p id="sign-in-error" className="sign-in__error" role="alert">{error}</p>}
    </>
  );
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
