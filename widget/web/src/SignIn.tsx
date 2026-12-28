/** The fini.boo account, in the settings. Everything works without one. */
import { type FormEvent, useState } from "react";
import { useGame } from "./game";
import { deleteForGood, hasApple, signOut, sync, useMember, withApple, withEmail, withGoogle } from "./member";

const TROUBLE = {
  offline: "I can't reach fini.boo just now. Nothing is lost, and I'll try again by myself.",
  "website-first": "You already play on fini.boo, but it hasn't saved your collection yet. Open fini.boo in the browser where you play, then try again here.",
  failed: "That didn't work. Please try again.",
  "by-email": "I can't do that from here yet. Email help@fini.boo from the address you sign in with, and we'll delete your account.",
  // Apple keeps its own note of it, which only its owner can take away.
  gone: "Your account is deleted. Your iPhone still lists Finiboo: to take it off, open Settings, tap your name, then Sign in with Apple, then Finiboo.",
};
export function SignIn() {
  const g = useGame(), { state, signed } = useMember(), [email, setEmail] = useState(""), [sure, setSure] = useState<"" | "out" | "delete">("");
  const trouble = state === "offline" || state === "website-first" || state === "failed" || state === "by-email" || state === "gone" ? <p role="alert">{TROUBLE[state]}</p> : null;
  if (signed) return (
    <>
      {g.account ? <p>Signed in as <b>{g.account.email}</b>. Your Finiboos, favourite, names, stars and treats are the same here and on fini.boo.</p> : <p>You're signed in.{!g.finis.length && " Open your first pack and it goes on your account."}</p>}
      {g.aside && g.aside.finis.length > 0 && <p>Your account already had a collection, so that's the one you see. The {g.aside.finis.length} from this phone come back if you sign out.</p>}
      {trouble}
      {state === "website-first" && <button className="go" onClick={() => void sync()}>Try again</button>}
      <p className="fine">What you link a Finiboo to, and what you tell it, stay on this phone.</p>
      {sure === "out" ? <><p>Your Finiboos stay safe on your account. This phone {g.aside?.finis.length ? "goes back to the ones it had before" : "starts again with a new pack"}.</p><button className="go" onClick={() => void signOut()}>Yes, sign out</button></> : <button className="quiet" onClick={() => setSure("out")}>Sign out</button>}
      {sure === "delete" ? (
        <>
          <p>This deletes your account here and on fini.boo: every Finiboo on it, your stars, treats, names and scores. It can't be undone.{g.aside && g.aside.finis.length > 0 && " The ones this phone had before stay on it."}</p>
          <button className="go" disabled={state === "busy"} onClick={() => void deleteForGood()}>{state === "busy" ? "One moment" : "Yes, delete everything"}</button>
          <button className="quiet" onClick={() => setSure("")}>Keep my account</button>
        </>
      ) : <button className="quiet" onClick={() => setSure("delete")}>Delete my account</button>}
    </>
  );
  return (
    <>
      <p>Sign in to have the same Finiboos, stars and treats here and on fini.boo. {g.finis.length ? "A new account takes everyone on this phone with it." : ""}</p>
      {g.account && <p role="alert">You've been signed out. Sign in again to carry on.</p>}
      {trouble}
      {state === "sent" ? <p role="status">Check your email on this phone, and open the link in it.</p> : (
        <form className="ask" onSubmit={(e: FormEvent) => { e.preventDefault(); void withEmail(email.trim()); }}>
          {hasApple() && <button type="button" className="go apple" disabled={state === "busy"} onClick={() => void withApple()}><span aria-hidden>{"\uf8ff"}</span> Continue with Apple</button>}
          <button type="button" className="go" onClick={() => void withGoogle()}>Continue with Google</button>
          <label className="when">Or get a link by email<input className="big" type="email" required autoComplete="email" autoCapitalize="none" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <button className="go pale" disabled={!email.trim() || state === "busy"}>{state === "busy" ? "One moment" : "Send me a link"}</button>
        </form>
      )}
      <p className="fine">What you link a Finiboo to, and what you tell it, stay on this phone.</p>
    </>
  );
}
