/** My Guys: your team's room, and under it how each of them is doing. */
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { BannerPicker } from "../components/TeamBanner";
import { SignInDialog } from "../components/SignInDialog";
import { TeamRecord } from "../components/TeamRecord";
import { roster, type Fini } from "../game/run/roster";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { displayFiniName, useFiniNames } from "../state/finiNamesStore";
import { readTeamSummary, useTeamStore } from "../state/teamStore";
import { useTradeMat } from "../state/tradeMat";
import "../styles/finiboo.css";
import "./start.css";

const TeamRoom3D = lazy(() => import("../components/three/TeamRoom3D"));

export function StartPage() {
  const { id, email, starters } = useAccount();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  // `/start?login=1` is the menu's Log in button.
  const asked = params.get("login") === "1" && !email;
  function close() {
    if (!useAccount.getState().id) return navigate("/");
    setParams((p) => { p.delete("login"); return p; }, { replace: true });
  }
  // No team yet: the first pack is where it starts.
  if (!starters && !asked) return id ? <Navigate to="/meet" replace /> : <Navigate to="/" replace />;
  return (
    <main className="guys">
      {starters && <Room starters={starters} />}
      {asked && <SignInDialog onClose={close} />}
    </main>
  );
}

function Room({ starters }: { starters: number[] }) {
  useFiniNames((s) => s); // re-render on rename
  const { teamName, setTeamName } = useTeamStore();
  const { unread, linked } = useTradeMat();
  const accountId = useAccount((s) => s.id);
  const { bestBud, load, choose } = useBestBud();
  useEffect(() => load(accountId), [accountId, load]);
  const [draft, setDraft] = useState<string | null>(null);
  const [banner, setBanner] = useState(false);
  const [selected, setSelected] = useState<number | null>(bestBud ?? starters[0] ?? null);
  const team = starters.flatMap((id): Fini[] => roster.filter((f) => f.tokenId === id));
  const who = team.find((f) => f.tokenId === selected);

  return (
    <>
      <section className="guys-room" aria-label="Your team's room">
        <Suspense fallback={null}>
          <TeamRoom3D team={team} selectedId={selected} onSelect={setSelected} teamName={teamName} onBanner={() => setBanner(true)} />
        </Suspense>
        <header>
          {draft !== null ? (
            <form onSubmit={(e) => { e.preventDefault(); setTeamName(draft); setDraft(null); }}>
              <input autoFocus value={draft} maxLength={28} aria-label="Team name" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setDraft(null); }} />
              <button className="fb-button">Save</button>
            </form>
          ) : <h1>{teamName}</h1>}
          <p>
            {draft === null && <button type="button" onClick={() => setDraft(teamName)}>Rename</button>}
            {who && who.tokenId !== bestBud && accountId && <button type="button" onClick={() => choose(accountId, who.tokenId)}>Make {displayFiniName(who)} my favourite</button>}
            {(unread || (linked && linked.status !== "gone")) && <Link to="/trade">{unread ? "A swap went through. See who joined" : "A friend sent you a swap"}</Link>}
          </p>
        </header>
        <div className="guys-room__go">
          <Link className="fb-button" to="/run">Start a cup</Link>
          <Link className="fb-button fb-button--light" to="/race">Race</Link>
        </div>
        <p className="guys-room__hint" aria-live="polite">{who ? `Tap ${displayFiniName(who)} again for a cuddle, or pick a treat from the tray` : "Tap a Finiboo to be with them"}</p>
        {banner && <BannerPicker name={teamName} xp={readTeamSummary(starters).totalXp} onClose={() => setBanner(false)} />}
      </section>
      <TeamRecord team={team} />
    </>
  );
}
