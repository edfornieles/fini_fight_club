/** The age question, the buying switch, and a yes or no for each purchase. Typing "yes" to a Fini never counts: only these buttons do. */
import { useState, type FormEvent } from "react";
import { checkAge, decide, pounds, setBuying, type Purchase, type Standing } from "../lib/finiBuying";

const OOPS = "That didn't save. Please try again.";

export function AgeQuestion({ name, onDone }: { name: string; onDone: (adult: boolean) => void }) {
  const [born, setBorn] = useState("");
  const [problem, setProblem] = useState("");
  async function send(e: FormEvent) {
    e.preventDefault();
    try { onDone(await checkAge(born)); } catch { setProblem(OOPS); }
  }
  return (
    <form className="errand__card" onSubmit={send}>
      <h2><label htmlFor="born">When were you born?</label></h2>
      <p>{name} can only run errands for some people. We don't keep your birthday, only the answer.</p>
      <input id="born" type="date" required min="1900-01-01" max={new Date().toISOString().slice(0, 10)} value={born} onChange={(e) => setBorn(e.target.value)} />
      {problem && <p role="alert">{problem}</p>}
      <button className="meet__go" disabled={!born}>Continue</button>
    </form>
  );
}

export function BuyingSwitch({ name, now, onChange }: { name: string; now: Standing; onChange: (buying: boolean) => void }) {
  const [problem, setProblem] = useState("");
  async function flip() {
    setProblem("");
    try { onChange(await setBuying(!now.buying)); } catch { setProblem(OOPS); }
  }
  return (
    <div className="errand__switch">
      <button type="button" role="switch" aria-checked={now.buying} onClick={flip}>
        <span>Let {name} buy things<small>{now.buying ? `${name} will ask you every time` : "Off"}</small></span><i aria-hidden="true" />
      </button>
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}

export function Approval({ name, purchase, onDone }: { name: string; purchase: Purchase; onDone: (says: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const total = pounds(purchase.total_pence);
  async function answer(yes: boolean) {
    setBusy(true); setProblem("");
    try {
      const got = await decide(purchase, yes);
      onDone(got === "approved" ? "Thank you! I'll go and get it." : got === "declined" ? "OK, I've left it." : "That took too long, so I've let it go. Ask me again?");
    } catch { setProblem(OOPS); setBusy(false); }
  }
  return (
    <div className="errand__card" role="group" aria-label={`${name} wants to buy something`}>
      <h2>{purchase.item}</h2>
      <p>From {purchase.seller}</p>
      <p className="errand__total">{total}<small>everything included</small></p>
      {problem && <p role="alert">{problem}</p>}
      <button type="button" className="meet__go" disabled={busy} onClick={() => answer(true)}>Yes, spend {total}</button>
      <button type="button" className="meet__quiet" disabled={busy} onClick={() => answer(false)}>No, leave it</button>
    </div>
  );
}
