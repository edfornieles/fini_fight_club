import { countOnce } from "../lib/visits";
import { useRef, useState, useEffect } from "react";
import { friendly, readSnapshot } from "../game/dojo/challenges";
import { teamLink } from "../game/dojo/shareLinks";
import { useDojoCareer } from "../state/dojoStore";
import type { DojoRun } from "../game/dojo";

/** A battle outside your own cup. */
export type Practice = {
  run: DojoRun;
  /** The cup of the day. */
  daily?: true;
  /** A battle just lost, once more, for nothing. */
  retry?: true;
  /** With a friend who is there now. */
  live?: true;
};
export function DojoClub({ cup, play, className }: { cup: DojoRun; play: (p: Practice) => void; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { friends, save } = useDojoCareer();
  const [input, edit] = useState(() => (location.hash.startsWith("#v1.") ? location.hash.slice(1) : ""));
  const [label, name] = useState("");
  const [copied, copy] = useState(false);
  /** Their link brought you here, so their team is all there is to see. */
  const [sent, setSent] = useState(false);
  const code = input.trim().split(/[#/]/).at(-1) ?? "";
  const team = readSnapshot(code);
  const link = teamLink(cup.team);
  useEffect(() => {
    const open = () => {
      if (location.hash.startsWith("#v1.")) {
        edit(location.hash.slice(1));
        setSent(true);
        dialog.current?.showModal();
        history.replaceState(history.state, "", location.pathname + location.search);
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  function launch(value: string, title: string) {
    const run = friendly(cup, value);
    if (run) play({ run: { ...run, rivalLabel: title } });
  }
  return (
    <>
      {(friends.length > 0 || team) && (
        <button type="button" className={className} onClick={() => dialog.current?.showModal()}>
          {sent && team ? "Your friend’s team" : "Friends’ teams"}
        </button>
      )}
      <dialog className="matchups club" ref={dialog}>
        <div className="matchups__in">
          <header>
            <h2>{sent && team ? "A friend sent you their team" : "Friends’ teams"}</h2>
            <button className="fb-button fb-button--light" onClick={() => dialog.current?.close()}>
              Close
            </button>
          </header>
          {sent && team ? <TheirTeam team={team} play={() => launch(code, "Your friend")} /> : <>
          <h3>When they can’t play now</h3>
          <p>
            Copy your current order, stats, moves and gear. Names stay private. Friends can paste the code on
            their own game.
          </p>
          <input aria-label="Your team link" readOnly value={link} onFocus={(e) => e.target.select()} />
          <button
            className="fb-button fb-button--light"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                void countOnce("link");
                copy(true);
              } catch {
                dialog.current?.querySelector("input")?.focus();
              }
            }}
          >
            {copied ? "Copied ✓" : "Copy team link"}
          </button>
          <h3>Play a saved team</h3>
          <input
            aria-label="Friend code"
            placeholder="Paste a friend’s link or code"
            value={input}
            onChange={(e) => edit(e.target.value)}
          />
          {team ? (
            <>
              <p>{team.map((u) => u.name + " ⚔" + u.atk + " ♥" + u.hp).join(" · ")}</p>
              <input
                aria-label="Friend nickname"
                maxLength={22}
                placeholder="Nickname on this device"
                value={label}
                onChange={(e) => name(e.target.value)}
              />
              <button className="fb-button" onClick={() => launch(code, label.trim() || "Friend")}>
                Play now
              </button>
              <button
                className="fb-button fb-button--light"
                disabled={!label.trim()}
                onClick={() => {
                  save({
                    friends: [
                      { code, label: label.trim() },
                      ...friends.filter((x) => x.label !== label.trim() && x.code !== code),
                    ],
                  });
                  edit("");
                  name("");
                }}
              >
                Save friend
              </button>
            </>
          ) : (
            input && <p>That team code looks incomplete.</p>
          )}
          {friends.map((f) => (
            <div key={f.code}>
              <button className="fb-button" onClick={() => launch(f.code, f.label)}>
                Play {f.label}
              </button>
              <button
                className="fb-button fb-button--light"
                onClick={() => save({ friends: friends.filter((x) => x !== f) })}
              >
                Remove
              </button>
            </div>
          ))}
          </>}
        </div>
      </dialog>
    </>
  );
}

/** Who they sent, and one thing to press. */
function TheirTeam({ team, play }: { team: DojoRun["team"]; play: () => void }) {
  return (
    <>
      <ol className="club__three">
        {team.map((u) => (
          <li key={u.tokenId}>
            <img src={`/cards/${u.tokenId}.webp`} alt="" />
            <b>{u.name}</b>
            <span>⚔ {u.atk} ♥ {u.hp}</span>
          </li>
        ))}
      </ol>
      <p>Battle them now. Your friend doesn’t need to be there, and it’s just for fun.</p>
      <button type="button" className="fb-button is-star" onClick={play}>Battle them</button>
    </>
  );
}
