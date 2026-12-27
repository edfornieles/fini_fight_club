/**
 * GET /api/discord — optional Discord linking for adults, started from the unlisted /discord page.
 *   ?family=1..10   sends the player to Discord to approve
 *   ?code&state     Discord sends them back here
 *
 * Tells Discord which Fini family the player belongs to (Linked Roles gives out the role), and
 * checks whether they already have the holder role in our server. Nothing is stored: the access
 * token is used for these calls and then revoked.
 *
 * Off until these are set: DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_GUILD_ID,
 * DISCORD_HOLDER_ROLE_ID. Run scripts/register-discord-roles.mjs once first.
 */
import { randomBytes } from "node:crypto";

const API = "https://discord.com/api/v10";
const COOKIE = "fini_discord";
const attrs = "Path=/api/discord; HttpOnly; Secure; SameSite=Lax";

const go = (to, cookie) =>
  new Response(null, {
    status: 302,
    headers: { location: to, "cache-control": "no-store", ...(cookie ? { "set-cookie": cookie } : {}) },
  });

export async function GET(request) {
  const env = process.env;
  const url = new URL(request.url, "https://fini.boo");
  const origin = `https://${request.headers.get("x-forwarded-host") ?? url.host}`;
  const back = (result) => go(`${origin}/discord#${result}`, `${COOKIE}=; Max-Age=0; ${attrs}`);
  if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET || !env.DISCORD_GUILD_ID || !env.DISCORD_HOLDER_ROLE_ID)
    return back("off");
  const redirect_uri = `${origin}/api/discord`;

  const family = url.searchParams.get("family") ?? "";
  if (/^([1-9]|10)$/.test(family)) {
    const state = `${randomBytes(16).toString("hex")}.${family}`;
    const ask = new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      redirect_uri,
      response_type: "code",
      scope: "identify role_connections.write guilds.members.read",
      state,
    });
    return go(`https://discord.com/oauth2/authorize?${ask}`, `${COOKIE}=${state}; Max-Age=600; ${attrs}`);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const saved = (request.headers.get("cookie") ?? "").match(/(?:^|; )fini_discord=([a-f0-9]{32}\.(\d+))/);
  if (!code || !state || !saved || saved[1] !== state) return back("cancelled");

  const client = { client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET };
  const res = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    body: new URLSearchParams({ ...client, grant_type: "authorization_code", code, redirect_uri }),
  });
  if (!res.ok) return back("failed");
  const { access_token } = await res.json();
  const headers = { authorization: `Bearer ${access_token}`, "content-type": "application/json" };
  try {
    const [linked, member] = await Promise.all([
      fetch(`${API}/users/@me/applications/${env.DISCORD_CLIENT_ID}/role-connection`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ platform_name: "Finiboo", metadata: { family: Number(saved[2]) } }),
      }),
      fetch(`${API}/users/@me/guilds/${env.DISCORD_GUILD_ID}/member`, { headers }),
    ]);
    if (!linked.ok) return back("failed");
    if (member.status === 404) return back("notmember");
    if (!member.ok) return back("failed");
    const { roles } = await member.json();
    return back(roles.includes(env.DISCORD_HOLDER_ROLE_ID) ? "founder" : "linked");
  } catch {
    return back("failed");
  } finally {
    await fetch(`${API}/oauth2/token/revoke`, {
      method: "POST",
      body: new URLSearchParams({ ...client, token: access_token }),
    }).catch(() => {});
  }
}
