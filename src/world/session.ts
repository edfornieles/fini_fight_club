/** Signing in from an app. Google and the email link both open in the phone's own browser and come back to an
 *  address the app owns, such as finiboo://signed-in?code=... That address has to be allowed in Supabase first
 *  (Authentication, URL Configuration, Redirect URLs). The code is useless without `proof`, which never leaves the app. */
import { type Door, WorldError } from "./account";

export type Session = { access: string; refresh: string; /** Milliseconds. */ until: number };
type Place = Pick<Door, "url" | "key" | "fetch">;
export type Attempt = { proof: string; challenge: string };

const text = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** Make one for each try, and keep it until the browser comes back. */
export async function attempt(): Promise<Attempt> {
  const proof = text(crypto.getRandomValues(new Uint8Array(48)));
  return { proof, challenge: text(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(proof)))) };
}

/** Open this in the phone's browser. Google refuses to sign anyone in inside an app's own web page. */
export const googleUrl = (at: Place, back: string, a: Attempt) =>
  `${at.url}/auth/v1/authorize?${new URLSearchParams({ provider: "google", redirect_to: back, code_challenge: a.challenge, code_challenge_method: "s256" })}`;

async function post(at: Place, path: string, body: unknown): Promise<any> {
  let res: Response;
  try {
    res = await (at.fetch ?? fetch)(at.url + path, { method: "POST", headers: { apikey: at.key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new WorldError("offline");
  }
  const out = await res.json().catch(() => null);
  if (res.ok) return out;
  throw new WorldError(res.status >= 500 || res.status === 429 ? "offline" : "signed-out", out?.msg ?? out?.error_description ?? `HTTP ${res.status}`);
}
const session = (r: any): Session => ({ access: r.access_token, refresh: r.refresh_token, until: Date.now() + r.expires_in * 1000 });

/** The link has to be opened on the same phone. */
export const emailLink = (at: Place, email: string, back: string, a: Attempt): Promise<void> =>
  post(at, `/auth/v1/otp?${new URLSearchParams({ redirect_to: back })}`, { email, create_user: true, code_challenge: a.challenge, code_challenge_method: "s256" });

/** What the browser came back with, or null if they changed their mind. */
export async function finish(at: Place, cameBack: string, a: Attempt): Promise<Session | null> {
  const code = new URL(cameBack).searchParams.get("code");
  return code ? session(await post(at, "/auth/v1/token?grant_type=pkce", { auth_code: code, code_verifier: a.proof })) : null;
}

/** Signed in by the phone itself, which vouches for them with a `token` made for this `nonce`. */
export const vouched = async (at: Place, provider: "apple", token: string, nonce: string): Promise<Session> =>
  session(await post(at, "/auth/v1/token?grant_type=id_token", { provider, id_token: token, nonce }));

/** A `token` for a Door. Each refresh works once, so everything that needs one shares a single keeper. */
export function keeper(at: Place, load: () => Session | null, save: (s: Session | null) => void): Door["token"] {
  let busy: Promise<string | null> | null = null;
  const renew = async (s: Session) => {
    try {
      const next = session(await post(at, "/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh }));
      save(next);
      return next.access;
    } catch (e) {
      if (e instanceof WorldError && e.trouble === "signed-out") { save(null); return null; }
      throw e;
    }
  };
  return async () => {
    const s = load();
    if (!s) return null;
    if (s.until - Date.now() > 60_000) return s.access;
    busy ??= renew(s).finally(() => { busy = null; });
    return busy;
  };
}
