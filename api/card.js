/** GET /api/card — the picture shown when a team or puzzle link is pasted into a chat. */
import { drawCard } from "./_lib/drawCard.js";
import { readShare } from "./_lib/share.js";

export async function GET(request) {
  const share = readShare(new URL(request.url, "https://fini.boo").searchParams);
  return drawCard(share, { "cache-control": "public, max-age=86400, s-maxage=31536000" });
}
