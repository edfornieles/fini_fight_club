/**
 * GET /api/sports?team=Arsenal
 * GET /api/sports?team=Alabama&sport=Basketball   when a name is shared between sports
 * GET /api/sports?team=Alabama&sport=Basketball&id=134   when we know exactly which one (teams.ts)
 *
 * Edge-cached proxy around TheSportsDB so every fan of the same club shares
 * one cached lookup instead of calling upstream directly from every browser.
 * Set THESPORTSDB_KEY in production env (falls back to public test key "123").
 */
const TIMEOUT_MS = 5_000;

function json(body, status = 200, maxAge = 600) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${Math.min(maxAge, 120)}, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 3}`,
    },
  });
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

function pickBestTeam(teams, query, sport, id) {
  if (id) return (Array.isArray(teams) && teams.find((t) => String(t?.idTeam) === id)) || { idTeam: id, strTeam: query, strSport: sport };
  if (!Array.isArray(teams) || teams.length === 0) return null;
  const q = query.trim().toLowerCase();
  const wantsSubteam = /\b(women|wfc|ladies|u\d+|reserves|youth|academy|b)\b/.test(q);
  const best = [...teams].sort((a, b) => {
    const score = (t) => {
      const name = String(t?.strTeam || "").toLowerCase();
      let s = 0;
      if (name === q) s += 100;
      else if (name === `${q} united` || name === `${q} fc` || name === `${q} city`) s += 80;
      else if (name.startsWith(q)) s += 40;
      if (!wantsSubteam && /\b(women|wfc|ladies|u\d+|reserves|youth|academy)\b/.test(name)) s -= 60;
      if (/^soccer$/i.test(String(t?.strSport || ""))) s += 10;
      if (sport) s += String(t?.strSport || "").toLowerCase() === sport ? 200 : -200;
      return s;
    };
    return score(b) - score(a);
  })[0];
  return sport && String(best?.strSport || "").toLowerCase() !== sport ? null : best;
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const team = (url.searchParams.get("team") || "").trim().slice(0, 64);
  const sport = (url.searchParams.get("sport") || "").trim().toLowerCase().slice(0, 32);
  const id = /^\d{1,9}$/.exec(url.searchParams.get("id") || "")?.[0] ?? "";
  if (!team) return json({ error: "Missing team" }, 400, 0);

  const key = (env && env.THESPORTSDB_KEY) || "123";
  const base = `https://www.thesportsdb.com/api/v1/json/${encodeURIComponent(key)}`;

  try {
    const search = await fetchJson(`${base}/searchteams.php?t=${encodeURIComponent(team)}`);
    const t = pickBestTeam(search?.teams, team, sport, id);
    if (!t?.idTeam) return json({ team: null, results: [], next: null }, 200, 3600);

    const [last, next, table] = await Promise.all([
      fetchJson(`${base}/eventslast.php?id=${encodeURIComponent(t.idTeam)}`).catch(() => ({ results: [] })),
      fetchJson(`${base}/eventsnext.php?id=${encodeURIComponent(t.idTeam)}`).catch(() => ({ events: [] })),
      t.idLeague
        ? fetchJson(`${base}/lookuptable.php?l=${encodeURIComponent(t.idLeague)}`).catch(() => ({ table: [] }))
        : Promise.resolve({ table: [] }),
    ]);

    // The free feed has been known to answer with somebody else's games. Better none than those.
    const ours = (list) => (list ?? []).filter((e) => [e?.idHomeTeam, e?.idAwayTeam].some((id) => String(id) === String(t.idTeam)));
    const standing = (table?.table ?? []).find(
      (row) => String(row?.idTeam) === String(t.idTeam),
    ) ?? null;

    return json({
      team: {
        idTeam: t.idTeam,
        strTeam: t.strTeam,
        strSport: t.strSport || null,
        strColour1: t.strColour1 || null,
        strColour2: t.strColour2 || null,
        strLeague: t.strLeague || null,
        strBadge: t.strBadge || null,
      },
      standing: standing
        ? {
            rank: Number(standing.intRank) || null,
            points: Number(standing.intPoints) || null,
            played: Number(standing.intPlayed) || null,
            win: Number(standing.intWin) || null,
            draw: Number(standing.intDraw) || null,
            loss: Number(standing.intLoss) || null,
            form: standing.strForm || null,
          }
        : null,
      results: ours(last?.results),
      next: ours(next?.events)[0] ?? null,
    });
  } catch (e) {
    return json({ error: "Sports feed temporarily unavailable", detail: String(e) }, 502, 30);
  }
}
