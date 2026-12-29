/** /postcard/…: a card somebody sent you. No account and no database: everything on it is in the link (world/postcards.ts). */
import { useMemo, type CSSProperties } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { colourOf, nameOn } from "../components/postcard/paint";
import { PostcardView } from "../components/postcard/PostcardView";
import { roster } from "../game/run/roster";
import { useAccount } from "../state/accountStore";
import { type Moment, readPostcard } from "../world/postcards";
import { NotFoundPage } from "./NotFoundPage";
import "../styles/finiboo.css";

/** What a stranger needs to know: this really happened. */
const WHY: Record<Moment, string> = {
  soaked: "is linked to real weather. It rained, so", storm: "is linked to real weather. It thundered, so", snow: "is linked to real weather. It snowed, so", heat: "is linked to real weather. It got hot, so", gale: "is linked to real weather. It blew, so", sun: "is linked to real weather. The rain stopped, so",
  win: "is linked to a real team. They won, so", loss: "is linked to a real team. They lost, so", moon: "is linked to the real Moon. It was full, so", lights: "is linked to the real northern lights. They were strong, so",
};

export function PostcardPage() {
  const { code = "" } = useParams(), { hash } = useLocation(), started = useAccount((s) => !!s.starters);
  const card = useMemo(() => readPostcard(code, hash), [code, hash]), fini = card && roster.find((f) => f.tokenId === card.fini);
  if (!card || !fini) return <NotFoundPage what="This postcard" />;
  const name = nameOn(card);
  return (
    <main className="postcard-page" style={{ "--fb-theirs": colourOf(card) } as CSSProperties}>
      <div className="postcard-page__card"><PostcardView card={card} /></div>
      <section>
        <h1>{name} sent you a postcard</h1>
        <p>{name} {WHY[card.moment]} {name} wrote to you.</p>
        <Link className="fb-button" to={started ? "/start" : "/"}>{started ? "Back to your Finiboos" : "Get a Finiboo of your own"}</Link>
        {!started && <p className="postcard-page__small">It's free. Link yours to your weather, your team or the Moon.</p>}
      </section>
    </main>
  );
}
