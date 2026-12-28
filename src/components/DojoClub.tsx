import { useRef, useState, useEffect } from "react";
import { friendly, readSnapshot } from "../game/dojo/challenges";
import { teamLink } from "../game/dojo/shareLinks";
import { useDojoCareer } from "../state/dojoStore";
import type { DojoRun } from "../game/dojo";
import { Link } from "react-router-dom";
import { newCode } from "../live/room";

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
  const code = input.trim().split(/[#/]/).at(-1) ?? "";
  const team = readSnapshot(code);
  const link = teamLink(cup.team);
  useEffect(() => {
    const open = () => {
      if (location.hash.startsWith("#v1.")) {
        edit(location.hash.slice(1));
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
      <button type="button" className={className} onClick={() => dialog.current?.showModal()}>
        Play a friend
      </button>
      <dialog className="matchups club" ref={dialog}>
        <div className="matchups__in">
          <header>
            <h2>Play a friend</h2>
            <button className="fb-button fb-button--light" onClick={() => dialog.current?.close()}>
              Close
            </button>
          </header>
          <p>Send a link and play together, now. Battles, races, or first to three.</p>
          <Link className="fb-button is-star" to={`/versus#${newCode()}`}>
            Play live
          </Link>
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
        </div>
      </dialog>
    </>
  );
}
