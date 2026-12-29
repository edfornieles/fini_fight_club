/** The three things you can send us, on /make and /make/send. */
import { Link } from "react-router-dom";
import type { What } from "../lib/sending";

const DOORS: { what: What; to: string; name: string; line: string; pictures: string[] }[] = [
  { what: "game", to: "/make/submit", name: "A game", line: "The link, and all its files if you like.", pictures: ["/rally.webp"] },
  { what: "thing", to: "/make/thing", name: "A thing in 3D", line: "A snack, a car, a very small sofa.", pictures: ["/make/things/chestnut.webp", "/make/things/star-screaming.webp"] },
  { what: "other", to: "/make/other", name: "Something else", line: "Music, moves, drawings. Surprise us.", pictures: ["/make/things/storybook.webp"] },
];

export function SendDoors({ open }: { open?: What }) {
  return (
    <nav className={`doors${open ? " is-open" : ""}`} aria-label="What did you make?">
      {DOORS.map((d) => (
        <Link key={d.what} to={d.to} className={`doors__one doors__one--${d.what}`} aria-current={open === d.what ? "page" : undefined}>
          <span className="doors__art" aria-hidden="true">{d.pictures.map((p) => <img key={p} src={p} alt="" />)}</span>
          <b>{d.name}</b>
          <small>{d.line}</small>
        </Link>
      ))}
    </nav>
  );
}
