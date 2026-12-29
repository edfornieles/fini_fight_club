/** Being with a Finiboo you share. What you can do is in three short rows: wind it up, calm it down, pass something on. */
import { type ComponentType, useCallback, useEffect, useRef, useState } from "react";
import { Says } from "../components/home/HomeChat";
import { CALMS, type Deed, isCalm, type Level, needsAnother, now, type Pal, type What, WINDS, would } from "./pal";
import type { Moment, StageProps } from "./stage";
import { answer, CALM_WORDS, LINES, nickOf, noted, SIT_DOWN, story, WIND_WORDS } from "./words";
import "../components/notebook.css";
import "./together.css";

type Row = "wind" | "calm" | "tell";
const ROWS: { id: Row; says: string }[] = [{ id: "wind", says: "Wind it up" }, { id: "calm", says: "Calm it down" }, { id: "tell", says: "Pass on a message" }];
const FEELING: Record<Level, string> = { calm: "Calm", wobbly: "A bit wobbly", frazzled: "Frazzled", meltdown: "Having a meltdown" };

export function Pair({ pal, me, name, since, onDo, onCall, Stage, night = false, above }: {
  pal: Pal; me: number; name: string;
  /** When this friend last looked in. */
  since: number;
  onDo: (d: Deed) => void;
  /** Asks the other one to come. Pressed by a person: it never sends anything by itself. */
  onCall?: () => void;
  Stage: ComponentType<StageProps>; night?: boolean; above?: React.ReactNode;
}) {
  const frame = useRef<HTMLElement>(null), [row, setRow] = useState<Row>("wind"), [moment, setMoment] = useState<Moment | null>(null), n = useRef(0);
  const [words, setWords] = useState(""), [nth, setNth] = useState(0), [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 60_000); return () => clearInterval(t); }, []);
  const say = useCallback((text: string) => { setWords(text); setNth((x) => x + 1); }, []);
  const act = useCallback((what: Moment["what"], ok = true) => setMoment({ n: ++n.current, what, ok }), []);

  // Looking in: what happened while you weren't there, then anything new as it comes.
  const heard = useRef({ me: -1, id: "", at: 0 });
  useEffect(() => {
    const h = heard.current, first = h.me !== me || h.id !== pal.id, from = first ? since : h.at;
    heard.current = { me, id: pal.id, at: Math.max(from, ...pal.deeds.filter((d) => d.seat !== me).map((d) => d.at)) };
    const told = story(pal, me, from);
    if (told.length) { say(told.join("\n")); if (told[0].startsWith(SIT_DOWN)) act("tale"); }
    else if (first) say(now(pal).level === "calm" ? `${nickOf(pal, me)}. Good. I was hoping it'd be you.` : `${nickOf(pal, me)}. Don't look at me. I'm not at my best.`);
  }, [pal, me, since, say, act]);

  const state = now(pal), stuck = needsAnother(pal, me), others = pal.friends.filter((f) => f.seat !== me), other = others[0];
  const tryIt = (what: What, extra?: string) => {
    const d: Deed = { id: crypto.randomUUID(), seat: me, what, extra, at: Date.now() }, r = would(pal, d);
    say(answer(pal, d, r));
    act(what, r.ok || isCalm(what)); // being nice to it is never wrong
    onDo(d);
  };
  // The same thing said twice running is one line in the book.
  const sorted = [...state.done].reverse().filter((d, i, all) => !i || noted(pal, d) !== noted(pal, all[i - 1])).slice(0, 12), knack = pal.friends.find((f) => f.seat === me)?.knack;
  return (
    <div className="home pair">
      <section ref={frame} className="home-hero pair__place" aria-label={`With ${name}`} data-level={state.level}>
        <Stage fini={pal.fini} level={state.level} moment={moment} night={night} frame={frame} />
        <div className="home-says" aria-live="polite"><Says name={name} words={words} thinking={false} voice={pal.fini} nth={nth} /></div>
        <div className="pair__sheet">
          {above}
          <div className="pair__how">
            <h1>{name}<span>{FEELING[state.level]}</span></h1>
            {stuck && other && state.level !== "calm" && (onCall
              ? <button type="button" onClick={onCall}>Only {nickOf(pal, other.seat)} can finish calming it. <u>Call for {nickOf(pal, other.seat)}</u></button>
              : <p>Only {nickOf(pal, other.seat)} can finish calming it</p>)}
          </div>
          <div className="pair__rows" role="tablist" aria-label="Things to do">
            {ROWS.map((r) => <button key={r.id} type="button" role="tab" aria-selected={row === r.id} onClick={() => setRow(r.id)} disabled={r.id === "tell" && !other}>{r.says}</button>)}
          </div>
          <div className="pair__acts" role="tabpanel" data-row={row}>
            {row === "wind" && WINDS.map((w) => <button key={w} type="button" onClick={() => tryIt(w)}>{WIND_WORDS[w]}</button>)}
            {row === "calm" && CALMS.map((c) => <button key={c} type="button" data-knack={knack === c || undefined} onClick={() => tryIt(c)}>{CALM_WORDS[c].does}{knack === c && <small>Your knack</small>}</button>)}
            {row === "tell" && LINES.map((l) => <button key={l.id} type="button" onClick={() => tryIt("tell", l.id)}>{l.says}</button>)}
          </div>
        </div>
      </section>
      <section className="guys-book pair__book">
        <div className="guys-book__page">
          <h2>My week</h2>
          <p><small>By {name}. {pal.friends.length > 1 ? "Everyone looking after me can read this." : ""}</small></p>
          <ol>
            {sorted.length ? sorted.map((d) => <li key={d.id}><b>{new Date(d.at).toLocaleDateString("en-GB", { weekday: "short" })}</b><span className={isCalm(d.what) ? "is-kind" : undefined}>{noted(pal, d)}</span></li>)
              : <li><span>Nothing yet. I'm ready when you are.</span></li>}
          </ol>
        </div>
      </section>
    </div>
  );
}
