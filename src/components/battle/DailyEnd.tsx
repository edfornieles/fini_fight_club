/** The end of the cup of the day: how many stood after each battle, and a picture of it to send. */
import { countOnce } from "../../lib/visits";
import { lazy, Suspense, useEffect, useState } from "react";
import { DAILY_STARS, type DailyGo } from "../../game/dojo/daily";
import { bossFor } from "../../game/dojo/bosses";
import { cupFor } from "../../game/dojo/ladder";
import { dailyLink } from "../../game/dojo/shareLinks";
import { useNarrow } from "../../hooks/useNarrow";
import { dailyPicture } from "../../lib/dailyPicture";
import { cardPicture } from "../cards/FiniCard";
import { Growth } from "../three/Growing";
import { inARow, roundLight, underSky } from "./stage";
import "./teamUps.css";

const HomeScene = lazy(() => import("../home/HomeScene"));
const Podium = lazy(() => import("./Podium"));
const DANCE = [["fin_superhappy_jumpwave", "fin_happy_jump"], ["fin_dance"], ["fin_happy_jumpwave", "fin_superhappy_jumpwave"]];
const WEARY = [["fin_neutral_yawn", "fin_neutral_idle2"], ["fin_neutral_idle2", "fin_neutral_wave"], ["fin_neutral_idle2", "fin_neutral_yawn"]];

export function DailyEnd({ go, back }: { go: DailyGo; back: () => void }) {
  const narrow = useNarrow();
  const [growth] = useState(() => new Growth());
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);
  const [said, say] = useState("");
  const won = go.run.phase === "won", cup = cupFor(go.run.tier), light = roundLight(cup.id, 3);
  const three = go.three;
  // Made ahead of the press: a phone only opens its share sheet straight after a tap.
  useEffect(() => {
    let gone = false, url = "";
    dailyPicture(go, cardPicture).then((b) => {
      if (gone) return;
      url = URL.createObjectURL(b);
      setPicture({ file: new File([b], `finiboo-cup-${go.day}.png`, { type: "image/png" }), url });
    }, () => {});
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
  }, [go]);

  const opens = new Date(Date.parse(go.day) + 864e5).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  async function send() {
    const url = dailyLink(go);
    try {
      if (picture && navigator.canShare?.({ files: [picture.file] })) await navigator.share({ files: [picture.file], text: `Same three, same boss. Your turn: ${url}` });
      else if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        say("Link copied");
      }
      void countOnce("link");
    } catch {
      /* They closed the share sheet, or copying isn't allowed. */
    }
  }
  return (
    <main className={`fight cup-end is-${go.run.phase}`} data-phase={light}>
      <Suspense fallback={null}>
        <HomeScene phase={light} world={cup.id} cast={inARow(three, won ? DANCE : WEARY, growth)} aim={narrow ? { ...underSky(true), y: 0.62 } : underSky(false)}>
          <Suspense fallback={null}><Podium tier={cup.id} phase={light} growth={growth} /></Suspense>
        </HomeScene>
      </Suspense>
      <div className="fight-title is-big">
        <h1>{won ? "You won it" : "Not today"}</h1>
        <p>{won ? `+${DAILY_STARS.won} Stars.` : `${bossFor(cup.id).unit.name} keeps the trophy. +${DAILY_STARS.lost} Stars for turning up.`} The next one opens at {opens}.</p>
      </div>
      <div className="fight-foot">
        <ol className="daily-left">
          {go.left.map((n, i) => (
            <li key={i} aria-label={`Battle ${i + 1}: ${n < 0 ? "lost" : `${n} of 3 still standing`}`}>
              <div aria-hidden="true">
                {[0, 1, 2].map((k) => (
                  <svg key={k} viewBox="0 0 24 24" className={n > k ? "is-on" : ""}><path d="m12 3 2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.800l-5.400 2.900 1.100-6.100L3.200 9.400l6.100-.8Z" /></svg>
                ))}
              </div>
              {i === 2 ? "Boss" : i ? "Second" : "First"}
            </li>
          ))}
        </ol>
        <button type="button" className="fb-button is-star" onClick={send}>{said || "Send it to a friend"}</button>
        {picture && !("share" in navigator) && <a className="fight-link" href={picture.url} download={picture.file.name}>Save the picture</a>}
        <button type="button" className="fight-link" onClick={back}>Back to the cups</button>
      </div>
    </main>
  );
}
