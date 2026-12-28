import { useEffect, type RefObject } from "react";

/** A keyboard on the screen takes at least this much. Less is only the browser's own bars moving. */
const KEYBOARD = 120;

/** While someone types on a phone, the top of the page (.home-hero) fits itself into what the keyboard leaves free, so whoever they are
 *  talking to stays in sight. Without this the browser scrolls the page to the box, and their face goes off the top.
 *  The looks are in home.css, under [data-typing]. */
export function useKeyboardRoom(chat: RefObject<HTMLElement>) {
  useEffect(() => {
    const view = window.visualViewport, root = document.documentElement;
    if (!view || !matchMedia("(pointer: coarse) and (max-width: 820px), (pointer: coarse) and (max-height: 500px)").matches) return;
    let hero: HTMLElement | null = null, tall = 0, up = false, was = 0, gaveUp: number | undefined;

    function fit() {
      if (!hero) return;
      if (tall - view!.height > KEYBOARD) up = true;
      else if (up) return (document.activeElement as HTMLElement).blur(); // put away with the phone's own button, which leaves the box in focus
      hero.style.setProperty("--free", `${view!.height}px`);
      hero.style.setProperty("--pan", `${view!.offsetTop}px`);
    }
    function enter(e: FocusEvent) {
      if (!(e.target instanceof HTMLInputElement) || e.target.readOnly || hero) return;
      const top = chat.current?.closest<HTMLElement>(".home-hero");
      if (!top) return;
      was = window.scrollY;
      tall = view!.height;
      up = false;
      top.parentElement!.style.setProperty("--kept", `${top.offsetHeight}px`);
      hero = top;
      fit();
      hero.dataset.typing = root.dataset.typing = "";
      // No keyboard came, so there is a real one.
      gaveUp = window.setTimeout(() => { if (!up) leave(); }, 1200);
    }
    function leave() {
      if (!hero) return;
      window.clearTimeout(gaveUp);
      delete hero.dataset.typing;
      delete root.dataset.typing;
      hero = null;
      window.scrollTo({ top: was, behavior: "instant" });
    }

    const box = chat.current!;
    box.addEventListener("focusin", enter);
    box.addEventListener("focusout", leave);
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      leave();
      box.removeEventListener("focusin", enter);
      box.removeEventListener("focusout", leave);
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [chat]);
}
