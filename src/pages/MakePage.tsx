/** /make: apply for the pack of real Finiboos to build a game with. Saved by migration 0045; keep /privacy true to what is asked here. */
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { FooterSection } from "../components/FooterSection";
import "../styles/finiboo.css";
import "./make.css";

type Age = "" | "under" | "14-17" | "18+";
const AGES: [Age, string][] = [["under", "Under 14"], ["14-17", "14 to 17"], ["18+", "18 or over"]];
const LEAST = 20, MOST = 1000;

export function MakePage() {
  return (
    <div className="make">
      <main className="make__main">
        <div className="make__top">
          <h1>What would you make?</h1>
          <p>Tell us your idea. If we like it, we'll send you real Finiboos to build it with.</p>
        </div>
        <div className="make__more">
          <h2>In the pack</h2>
          <ul>
            <li>Finiboos as 3D models, all on the same skeleton, so one move works on every one of them</li>
            <li>Moves, from a wave to a full dance</li>
            <li>Faces to swap, for every mood</li>
            <li>Treats for them to eat, and the logo</li>
          </ul>
          <h2>The deal</h2>
          <ul>
            <li>It's free, for games that are free to play. Say that the characters are Finiboo's.</li>
            <li>Want to charge for your game? Ask us first.</li>
            <li>To join the Finiboo world, your game uses the same accounts, Stars and characters as the rest of it, and we try it before it goes in.</li>
            <li>Keep it right for players of 14, and don't pass the files on.</li>
          </ul>
          <p>Already made something? <Link to="/make/submit">Show us your game</Link></p>
        </div>
        <div className="make__apply">
          <div className="make__crowd" aria-hidden="true">{[1004, 1095, 1034, 1068].map((id) => <img key={id} src={`/cards/${id}.webp`} alt="" />)}</div>
          <Apply />
        </div>
      </main>
      <FooterSection />
    </div>
  );
}

function Apply() {
  const [who, setWho] = useState(""), [email, setEmail] = useState(""), [idea, setIdea] = useState("");
  const [age, setAge] = useState<Age>(""), [asked, setAsked] = useState(false);
  const [state, setState] = useState<"" | "sending" | "done" | "failed">("");
  async function send(e: FormEvent) {
    e.preventDefault();
    if (age === "under" || state === "sending") return;
    setState("sending");
    const { error } = await supabase.rpc("game_makers_apply", { who, address: email, plan: idea, years: age, asked_parent: age === "14-17" && asked });
    setState(error ? "failed" : "done");
  }
  if (state === "done") return (
    <div className="make__form" role="status">
      <h2>Got it, {who.trim()}</h2>
      <p>A person reads every idea. If yours is one we'd like to help with, we'll write to {email.trim()}.</p>
      <Link className="fb-button" to="/race">Play ours in the meantime</Link>
    </div>
  );
  return (
    <form className="make__form" onSubmit={(e) => void send(e)}>
      <label>Your game
        <textarea required minLength={LEAST} maxLength={MOST} rows={5} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="A rhythm game where Twix trips up whenever you miss a beat." />
      </label>
      <label>What should we call you?
        <input required maxLength={60} pattern=".*\S.*" autoComplete="nickname" value={who} onChange={(e) => setWho(e.target.value)} placeholder="A nickname is fine" />
      </label>
      <label>Your email
        <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <fieldset>
        <legend>How old are you?</legend>
        {AGES.map(([value, words]) => (
          <label key={value}><input type="radio" name="age" required checked={age === value} onChange={() => setAge(value)} /><span>{words}</span></label>
        ))}
      </fieldset>
      {age === "under" && <p role="status">Finiboo is for people of 14 and over, so you can't apply yet. Hold on to that idea.</p>}
      {age === "14-17" && (
        <label className="make__tick"><input type="checkbox" required checked={asked} onChange={(e) => setAsked(e.target.checked)} /><span>I've asked a parent or guardian and they're fine with it. If we send you the pack, they'll need to agree to the rules with you.</span></label>
      )}
      <button className="fb-button" disabled={age === "under" || state === "sending"}>{state === "sending" ? "Sending" : "Send it"}</button>
      {state === "failed" && <p role="alert">That didn't send. Check your email address, or try again in a while.</p>}
      <p className="make__small">We use this to choose who gets a pack and to write to you about it, and we delete it within a year. <Link to="/privacy">Privacy policy</Link></p>
    </form>
  );
}
