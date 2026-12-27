import { useRef, useState, useEffect } from "react";
import { friendly, readSnapshot, weekly, weekOf } from "../game/dojo/challenges";
import { teamLink } from "../game/dojo/shareLinks";
import { useDojoCareer } from "../state/dojoStore";
import type { DojoRun } from "../game/dojo";

export type Practice = { run: DojoRun; week?: string };
export function DojoClub({ cup, play }: { cup: DojoRun; play: (p: Practice) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { friends, save, best } = useDojoCareer();
  const [input, edit] = useState(() => (location.hash.startsWith("#v1.") ? location.hash.slice(1) : ""));
  const [label, name] = useState("");
  const [copied, copy] = useState(false);
  const code = input.trim().split(/[#/]/).at(-1) ?? "";
  const team = readSnapshot(code);
  const link = teamLink(cup.team);
  const week = weekOf();
  useEffect(() => {
    const open = () => {
      const invite = location.hash.startsWith("#v1.");
      if (invite || location.hash === "#weekly") {
        if (invite) edit(location.hash.slice(1));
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
      <button className="dojo-btn club-open" onClick={() => dialog.current?.showModal()}>
        Friends<span className="wide-only"> & weekly</span>
      </button>
      <dialog className="matchups club" ref={dialog}>
        <div className="matchups__in">
          <header>
            <h2>Challenge club</h2>
            <button className="dojo-btn light" onClick={() => dialog.current?.close()}>
              Close
            </button>
          </header>
          <p>One friendly battle. Your Cup stays saved. No hearts or XP at stake.</p>
          <section>
            <h3>Weekly puzzle · {week}</h3>
            <p>
              Everyone gets the same trio, the same 3 snacks and the same rival. Win for 100 points plus health left, or
              draw for 50. Resets Monday at midnight UTC.
            </p>
            <button className="dojo-btn" onClick={() => play({ run: weekly(week), week })}>
              Play weekly
            </button>{" "}
            Best here · {best[week] ?? "—"}
          </section>
          <h3>Challenge a friend</h3>
          <p>
            Copy your current order, stats, moves and gear. Names stay private. Friends can paste the code on
            their own game.
          </p>
          <input aria-label="Your team link" readOnly value={link} onFocus={(e) => e.target.select()} />
          <button
            className="dojo-btn light"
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
              <button className="dojo-btn" onClick={() => launch(code, label.trim() || "Friend")}>
                Play now
              </button>
              <button
                className="dojo-btn light"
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
              <button className="dojo-btn" onClick={() => launch(f.code, f.label)}>
                Play {f.label}
              </button>
              <button
                className="dojo-btn light"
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
