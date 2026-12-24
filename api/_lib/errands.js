/** What a Fini can do on an errand. Every tool only looks things up and lays out a choice: the player
 *  makes the last tap themselves, in Uber or on the cinema's own page. Nothing here can spend money.
 *  Links are built here from looked-up data, never taken from the model's words. */
const SHOWTIMES = "https://api.showtimes-api.com/v5";
const PLACES = "https://nominatim.openstreetmap.org/search";

export const TOOLS = [
  {
    name: "get_ride",
    description: "Prepare an Uber to somewhere in the UK, picked up from wherever the player is. They check the price and confirm in the Uber app. Use when they want a car, taxi, Uber or lift.",
    input_schema: { type: "object", properties: { to: { type: "string", description: "Destination as an address, postcode or place name with its town, e.g. 'Somerset House, London'" } }, required: ["to"] },
  },
  {
    name: "find_cinema",
    description: "Find showings of one film near a place in the UK. The player picks a time and pays on the cinema's own page. Ask which film and which area first if you don't know.",
    input_schema: {
      type: "object",
      properties: {
        film: { type: "string", description: "Film title" },
        near: { type: "string", description: "Town, area or postcode" },
        date: { type: "string", description: "YYYY-MM-DD" },
        after: { type: "string", description: "Earliest start, HH:MM, optional" },
        before: { type: "string", description: "Latest start, HH:MM, optional" },
      },
      required: ["film", "near", "date"],
    },
  },
];

const text = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const web = (v) => { try { const u = new URL(v); return u.protocol === "https:" ? u.href : null; } catch { return null; } };

async function getJson(url, headers = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(`${new URL(url).host} said ${r.status}`);
  return r.json();
}

export async function findPlace(query) {
  const q = new URLSearchParams({ q: text(query, 120), format: "jsonv2", limit: "1", countrycodes: "gb" });
  const [p] = await getJson(`${PLACES}?${q}`, { "user-agent": "fini.boo errands (https://fini.boo)" });
  const lat = Number(p?.lat), lng = Number(p?.lon);
  if (!p || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const address = text(p.display_name, 160);
  return { name: text(p.name, 60) || address.split(",")[0], address, lat, lng };
}

export function uberLink(place, clientId) {
  const q = new URLSearchParams({
    ...(clientId ? { client_id: clientId } : {}),
    action: "setPickup",
    pickup: "my_location",
    "dropoff[latitude]": String(place.lat),
    "dropoff[longitude]": String(place.lng),
    "dropoff[nickname]": place.name,
    "dropoff[formatted_address]": place.address,
  });
  return `https://m.uber.com/ul/?${q.toString().replace(/\+/g, "%20")}`;
}

async function getRide({ to }, env) {
  const place = await findPlace(to);
  if (!place) return { say: "No such place found. Ask for a fuller address or a postcode." };
  return {
    say: `Ready, not booked: Uber to ${place.address}. The player must check it's the right place, then confirm in Uber. You don't know the price.`,
    card: { kind: "ride", name: place.name, address: place.address, url: uberLink(place, env.UBER_CLIENT_ID) },
  };
}

const clock = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v ?? "") ? v : null);

async function findCinema({ film, near, date, after, before }, env) {
  if (!env.SHOWTIMES_API_KEY) return { say: "Cinema listings aren't connected yet. Tell the player that." };
  if (!/^\d{4}-\d\d-\d\d$/.test(date ?? "")) return { say: "The date must be YYYY-MM-DD." };
  const auth = { authorization: `Bearer ${env.SHOWTIMES_API_KEY}` };
  const list = async (path, params) => (await getJson(`${SHOWTIMES}/${path}?${new URLSearchParams(params)}`, auth)).data ?? [];
  const place = await findPlace(near);
  if (!place) return { say: "No such area found. Ask for a town or postcode." };
  const films = await list("films", { search_query: text(film, 80), country: "GB", per_page: "10" });
  // Re-releases and remakes share titles: prefer the one actually showing most.
  const match = films.sort((a, b) => (b.showtimes_count ?? 0) - (a.showtimes_count ?? 0))[0];
  if (!match) return { say: `No film called "${text(film, 80)}" is showing. Ask if they meant another.` };
  const area = { latitude: String(place.lat), longitude: String(place.lng), radius_km: "8" };
  const nextDay = new Date(Date.parse(date + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
  const [rows, cinemas] = await Promise.all([
    list("showtimes", { film_id: String(match.id), ...area, from: date, to: nextDay, per_page: "50" }),
    list("cinemas", { ...area, per_page: "50" }),
  ]);
  const names = new Map(cinemas.map((c) => [c.id, text(c.name, 60)]));
  const from = clock(after), until = clock(before);
  const times = rows
    .filter((s) => String(s.starts_at).startsWith(date) && !s.sold_out && web(s.booking_link) && Date.parse(s.starts_at) > Date.now())
    .map((s) => ({ time: String(s.starts_at).slice(11, 16), cinema: names.get(s.cinema_id) || text(s.chain?.name ?? s.chain, 40) || "Cinema", url: web(s.booking_link) }))
    .filter((s) => (!from || s.time >= from) && (!until || s.time <= until))
    .sort((a, b) => a.time.localeCompare(b.time))
    .slice(0, 6);
  if (!times.length) return { say: `No bookable showings of ${text(match.title, 80)} near ${place.name} on ${date} at those times.` };
  return {
    say: `Shown to the player, not booked: ${text(match.title, 80)} on ${date}: ${times.map((t) => `${t.time} at ${t.cinema}`).join("; ")}. They tap one to choose seats and pay.`,
    card: { kind: "cinema", film: text(match.title, 80), date, near: place.name, times },
  };
}

export async function runTool(name, input, env) {
  try {
    if (name === "get_ride") return await getRide(input ?? {}, env);
    if (name === "find_cinema") return await findCinema(input ?? {}, env);
    return { say: "No such tool." };
  } catch (e) {
    console.warn("[errand]", name, String(e));
    return { say: "That didn't work: the service isn't answering. Say so plainly and suggest trying again." };
  }
}
