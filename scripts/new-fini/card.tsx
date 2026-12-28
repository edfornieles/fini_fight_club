/** The card of a new special, drawn with the site's own card. ?id=11818&back=1 */
import { createRoot } from "react-dom/client";
import { FiniCard } from "../../src/components/cards/FiniCard";
import { newSpecials } from "../../src/game/run/newSpecials";

const ask = new URLSearchParams(location.search);
createRoot(document.getElementById("root")!).render(<FiniCard fini={newSpecials.find((f) => f.tokenId === Number(ask.get("id")))!} back={ask.has("back")} />);
