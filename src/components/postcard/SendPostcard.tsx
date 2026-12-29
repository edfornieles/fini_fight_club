/** On a Finiboo's own page: the postcard it has just made, and sending it. */
import { useEffect, useRef, useState } from "react";
import type { LinkedMood } from "../../hooks/useLinkedMood";
import type { DayPart } from "../../lib/dayparts";
import { countOnce } from "../../lib/visits";
import { freshOne, usePostcards } from "../../state/postcardStore";
import { canPlace, type Card, goodPlace, happening, inviteOf, matchOf, postcardPath } from "../../world/postcards";
import type { Shoot } from "../fini/LivingScene";
import { colourOf, nameOn, paintPicture, WINDOW } from "./paint";
import { PostcardView } from "./PostcardView";

/** Makes one when there is something to write home about, and shows the corner of it. */
export function PostcardOffer({ tokenId, name, linked, phase, onOpen }: { tokenId: number; name: string; linked: LinkedMood; phase: DayPart; /** So the scene behind can make way: a phone has enough to do with one. */ onOpen: (open: boolean) => void }) {
  const made = usePostcards((s) => s.made), [open, setOpen] = useState(false), moment = happening(linked);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (moment) usePostcards.getState().make({ fini: tokenId, moment, part: phase, match: moment === "win" || moment === "loss" ? matchOf(linked.game) : undefined }); }, [moment, tokenId]);
  useEffect(() => { onOpen(open); return () => onOpen(false); }, [open, onOpen]);
  const card = freshOne(made, tokenId);
  if (!card) return null;
  const place = canPlace(card.moment) && linked.sourceId === "weather" ? goodPlace(linked.subject) : undefined;
  return (
    <>
      <button type="button" className="postcard-new" onClick={() => setOpen(true)}><i style={{ background: colourOf(card) }} aria-hidden="true" /><span>{name} made you a postcard</span></button>
      {open && <SendPostcard card={{ ...card, name }} place={place} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Asking one friend to help look after it (/together). `link` is that friend's own, and works once: it is never drawn, saved or counted.
 *  Take away any other 3D scene while this is open. */
export const SendInvite = ({ fini, link, onClose }: { fini: number; link: string; onClose: () => void }) => <SendPostcard card={inviteOf(fini)} invite={link} onClose={onClose} />;

export function SendPostcard({ card, place, invite, onClose }: { card: Card; place?: string; invite?: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), shoot = useRef<Shoot | null>(null);
  const [shows, setShows] = useState(false), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const full: Card = card.moment !== "invite" && shows && place ? { ...card, place } : card, link = invite ?? (full.moment === "invite" ? "" : location.origin + postcardPath(full)), name = nameOn(card);
  useEffect(() => { const d = dialog.current; d?.showModal(); return () => d?.close(); }, []);

  // No picture without its Finiboo in it. And the phone only lets us share straight after a press, so the waiting is done before.
  const there = () => !!dialog.current?.querySelector<HTMLElement>(".postcard__scene")?.style.getPropertyValue("--head"), [ready, setReady] = useState(false);
  useEffect(() => {
    const from = Date.now(), t = window.setInterval(() => { if (there() || Date.now() - from > 15_000) { setReady(true); window.clearInterval(t); } }, 250);
    return () => window.clearInterval(t);
  }, []);
  async function picture() {
    const still = there() && shoot.current?.(WINDOW.w);
    const blob = still && await paintPicture(full, still);
    return blob ? new File([blob], "postcard.jpg", { type: "image/jpeg" }) : null;
  }
  async function send() {
    setBusy(true); setNote("");
    const file = await picture().catch(() => null), text = `A postcard from ${name}: ${link}`;
    setBusy(false);
    try {
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text });
      else if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(link); setNote("Link copied. Paste it to a friend."); }
      void countOnce("link");
    } catch (e) { if ((e as Error).name !== "AbortError") setNote("That didn't go. Try saving the picture instead."); }
  }
  /** Words and the link, with no picture beside them: some apps drop the words when there is one, and here the link is the point. The chat
   *  draws the card from the link by itself (api/share.js). */
  async function ask() {
    setNote("");
    try {
      if (!navigator.share) return void await copy();
      await navigator.share({ text: `${name} would like you to help look after ${name}. ${link}` });
      setNote("Sent? It works once, for the first friend who says yes.");
    } catch (e) { if ((e as Error).name !== "AbortError") setNote("That didn't go. Try copying the link instead."); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(link); setNote("Link copied. Paste it to one friend."); } catch { setNote("Your browser wouldn't copy it."); }
  }
  async function save() {
    setBusy(true); setNote("");
    const file = await picture().catch(() => null);
    setBusy(false);
    if (!file) return setNote("The picture didn't come out. Give it a second and try again.");
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement("a"), { href: url, download: "postcard.jpg" }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNote("Picture saved.");
  }
  return (
    <dialog ref={dialog} className="postcard-send" aria-label={invite ? `Ask a friend to help look after ${name}` : `A postcard from ${name}`} onClose={(e) => { if (!e.currentTarget.open) onClose(); }} onClick={(e) => { if (e.target === dialog.current) onClose(); }}>
      <div className="postcard-send__in">
        <button type="button" className="postcard-send__shut" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        <PostcardView card={full} shoot={shoot} />
        {place && <label className="postcard-send__place"><input type="checkbox" checked={shows} onChange={(e) => setShows(e.target.checked)} /><span>Write {place} on it<small>Only if you're happy for people to know.</small></span></label>}
        <div className="postcard-send__go">
          {invite ? <>
            <button type="button" className="fb-button" onClick={() => void ask()}>Send to one friend</button>
            <button type="button" className="fb-button fb-button--light" onClick={() => void copy()}>Copy link</button>
          </> : <>
          <button type="button" className="fb-button" disabled={busy || !ready} onClick={() => void send()}>{busy || !ready ? "Just a second" : "Send it"}</button>
          <button type="button" className="fb-button fb-button--light" disabled={busy || !ready} onClick={() => void save()}>Save picture</button>
          </>}
        </div>
        <p role="status">{note || (invite && "Only one friend can use it. Send it to somebody you know.")}</p>
      </div>
    </dialog>
  );
}
