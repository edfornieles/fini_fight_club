// Run once, so Discord knows about the "Fini family" Linked Role setting:
//   DISCORD_CLIENT_ID=… DISCORD_BOT_TOKEN=… node scripts/register-discord-roles.mjs
// Use the token of the new linking app, not the helper bot. It isn't needed again afterwards.
const { DISCORD_CLIENT_ID, DISCORD_BOT_TOKEN } = process.env;
if (!DISCORD_CLIENT_ID || !DISCORD_BOT_TOKEN) throw new Error("Set DISCORD_CLIENT_ID and DISCORD_BOT_TOKEN");
const res = await fetch(`https://discord.com/api/v10/applications/${DISCORD_CLIENT_ID}/role-connections/metadata`, {
  method: "PUT",
  headers: { authorization: `Bot ${DISCORD_BOT_TOKEN}`, "content-type": "application/json" },
  // type 3 = number must equal the one set on the role
  body: JSON.stringify([{ key: "family", name: "Fini family number", description: "1 to 10, in the order on fini.boo/discord", type: 3 }]),
});
console.log(res.ok ? "Done" : `Discord said ${res.status}: ${await res.text()}`);
if (!res.ok) process.exitCode = 1;
