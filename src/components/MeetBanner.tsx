/** Home-page invitation for anyone who doesn't have a Fini yet. Leads to /meet. */
import { Link } from "react-router-dom";
import { Fini3DPreview } from "./Fini3DPreview";
import "../pages/meet.css";

export function MeetBanner() {
  return (
    <section className="meet-banner">
      <div className="meet-banner__stage">
        <Fini3DPreview tokenId={1077} clip="fin_wave" mood="happy" interactive={false} />
      </div>
      <h2>Rip a pack. Find your favourite.</h2>
      <p>Five Finiboos inside, free. Your favourite cares about what you care about: it sulks when your team loses and perks up when the sun comes out.</p>
      <Link to="/meet">Rip a pack</Link>
    </section>
  );
}
