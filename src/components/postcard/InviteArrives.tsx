/** What a friend sees when they open an invitation: the card drops in, alive, and beside it is what they are being asked. What they do about it
 *  (signing in, saying yes) is /together's, and goes in as children. */
import type { CSSProperties, ReactNode } from "react";
import { roster } from "../../game/run/roster";
import { inviteOf } from "../../world/postcards";
import { colourOf, nameOn } from "./paint";
import { PostcardView } from "./PostcardView";
import "../../styles/finiboo.css";

/** `yes`: they have said so, and the card gets its tick. A Finiboo we don't know, from a link somebody altered, has no card. */
export function InviteArrives({ fini, yes = false, children }: { fini: number; yes?: boolean; children?: ReactNode }) {
  const card = inviteOf(fini, yes), known = roster.some((f) => f.tokenId === fini), name = known ? nameOn(card) : "this Finiboo";
  return (
    <main className="postcard-page postcard-page--ask" style={{ "--fb-theirs": known ? colourOf(card) : undefined } as CSSProperties}>
      {known && <div className="postcard-page__card"><PostcardView card={card} /></div>}
      <section>
        <h1>Will you help look after {name}?</h1>
        <p>A friend of yours is asking. You'd both have the same Finiboo. When one of you gets {name} overexcited, the other steps in.</p>
        {children}
      </section>
    </main>
  );
}
