/**
 * Private trade links. An offer is only ever shown to its owner and to someone
 * holding its link. The id travels after the `#`, so it is never sent to the web
 * server, analytics or another site as part of an address.
 */
export type Offer = {
  id: string;
  mine: boolean;
  give: number;
  want: number;
  /** The friend turned it down: a plain no, they own that card already, or the card asked for is their favourite. */
  said?: "no" | "have" | "favourite";
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const KEY = "fini.trade.link";

export const offerLink = (id: string, origin: string) => `${origin}/trade#offer=${id}`;

export function offerFromHash(hash: string): string | null {
  const id = new URLSearchParams(hash.replace(/^#/, "")).get("offer");
  return id && UUID.test(id) ? id.toLowerCase() : null;
}

/** Never show an offer that isn't ours or the one we hold a link to, whatever the server sends. */
export const privateOffers = (offers: Offer[], linked: string | null) =>
  offers.filter((o) => o.mine || o.id === linked);

/** Kept on the device so the offer is still there after signing in or opening a first pack. */
export function savedLink(): string | null {
  try {
    const id = localStorage.getItem(KEY);
    return id && UUID.test(id) ? id : null;
  } catch {
    return null;
  }
}
export function saveLink(id: string | null) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    /* Storage unavailable: the link still works until this page closes. */
  }
}
