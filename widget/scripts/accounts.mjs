/** Is signing in ready? Asks the live server only things that change nothing: no account, no email, no cards. */
import { readFileSync } from "node:fs";

const { url, key } = JSON.parse(readFileSync(new URL("../web/src/server.json", import.meta.url), "utf8")), bad = [];
const check = (what, ok, more = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${what} ${more}`); if (!ok) bad.push(what); };

check("the key is the public kind", key.startsWith("sb_publishable_"));
const settings = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } }), said = await settings.json();
check("the server takes the key", settings.ok, String(settings.status));
check("Google is on", said.external?.google === true);
check("email is on", said.external?.email === true);
const q = new URLSearchParams({ provider: "google", redirect_to: "finiboo://signed-in", code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", code_challenge_method: "s256" });
const go = await fetch(`${url}/auth/v1/authorize?${q}`, { redirect: "manual" }), to = new URL(go.headers.get("location") ?? "about:blank");
check("Google is asked to sign you in", to.hostname === "accounts.google.com", `${go.status} ${to.hostname}`);
// Where Google's answer is sent on to is inside `state`, when it can be read.
try { const s = JSON.parse(Buffer.from(to.searchParams.get("state").split(".")[1], "base64url")); console.log("     comes back to", s.referrer ?? "(not said)"); if (s.referrer) check("it comes back to the app", s.referrer.startsWith("finiboo://signed-in")); } catch { console.log("     where it comes back to can't be read from here"); }
process.exit(bad.length ? 1 : 0);
