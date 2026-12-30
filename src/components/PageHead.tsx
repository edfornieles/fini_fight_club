import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { listedAs, titleFor } from "../lib/pageHeads";

/** Keeps the tab's name, and the address search engines list, in step with the page. */
export function PageHead() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titleFor(pathname);
    const address = listedAs(pathname);
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!address) return void link?.remove();
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.append(link);
    }
    link.href = address;
  }, [pathname]);
  return null;
}
