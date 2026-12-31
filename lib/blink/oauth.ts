import { createHash, randomBytes, randomUUID } from "node:crypto";

// Blink's sign-in, as the open-source blinkpy library (0.27.0) does it: OAuth 2.0
// authorization code + PKCE against api.oauth.blink.com, posing as the Blink iOS app.
// Blink doesn't publish this API, so it can change without notice.

const OAUTH = "https://api.oauth.blink.com";
const AUTHORIZE = `${OAUTH}/oauth/v2/authorize`;
const SIGNIN = `${OAUTH}/oauth/v2/signin`;
const VERIFY = `${OAUTH}/oauth/v2/2fa/verify`;
const TOKEN = `${OAUTH}/oauth/token`;
const CLIENT_ID = "ios";
const REDIRECT_URI = "immedia-blink://applinks.blink.com/signin/callback";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1";
const TOKEN_UA = "Blink/2511191620 CFNetwork/3860.200.71 Darwin/25.1.0";

export type Jar = Record<string, string>;
export type Pending = { jar: Jar; csrf: string; verifier: string; hardwareId: string; at: number };
export type Tokens = { access_token: string; refresh_token?: string; expires_in?: number };

const cookieHeader = (jar: Jar) => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
function keep(jar: Jar, res: Response) {
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    if (i > 0) jar[pair.slice(0, i).trim()] = pair.slice(i + 1).trim();
  }
}

// fetch that keeps cookies across redirects (Node's fetch drops Set-Cookie on followed hops)
async function go(jar: Jar, url: string, init: RequestInit = {}, follow = true): Promise<Response> {
  let current = url;
  for (let hop = 0; hop < 6; hop++) {
    const res = await fetch(current, {
      ...init,
      redirect: "manual",
      cache: "no-store",
      headers: { ...(init.headers as Record<string, string>), cookie: cookieHeader(jar) },
    });
    keep(jar, res);
    const loc = res.headers.get("location");
    if (!follow || res.status < 300 || res.status >= 400 || !loc || loc.startsWith("immedia-blink:")) return res;
    current = new URL(loc, current).toString();
    init = { method: "GET", headers: init.headers };
  }
  throw new Error("Too many redirects from Blink");
}

const page = { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9" };
const form = { "User-Agent": UA, Accept: "*/*", "Content-Type": "application/x-www-form-urlencoded", Origin: OAUTH, Referer: SIGNIN };

export async function startSignin(email: string, password: string): Promise<
  { state: "done"; tokens: Tokens; hardwareId: string } | { state: "2fa"; pending: Pending } | { state: "error"; reason: string }
> {
  const jar: Jar = {};
  const hardwareId = randomUUID().toUpperCase();
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const auth = await go(jar, `${AUTHORIZE}?${new URLSearchParams({
    app_brand: "blink", app_version: "50.1", client_id: CLIENT_ID, code_challenge: challenge,
    code_challenge_method: "S256", device_brand: "Apple", device_model: "iPhone16,1",
    device_os_version: "26.1", hardware_id: hardwareId, redirect_uri: REDIRECT_URI,
    response_type: "code", scope: "client",
  })}`, { headers: page });
  if (auth.status !== 200) return { state: "error", reason: `Blink's sign-in page answered ${auth.status}` };

  const signinPage = await go(jar, SIGNIN, { headers: page });
  const html = await signinPage.text();
  const m = html.match(/<script[^>]*id=["']oauth-args["'][^>]*>([\s\S]*?)<\/script>/i);
  let csrf = "";
  try { csrf = m ? JSON.parse(m[1])["csrf-token"] ?? "" : ""; } catch { /* handled below */ }
  if (!csrf) return { state: "error", reason: "Couldn't read Blink's sign-in form" };

  const res = await go(jar, SIGNIN, {
    method: "POST", headers: form,
    body: new URLSearchParams({ username: email, password, "csrf-token": csrf }).toString(),
  }, false);

  if (res.status === 412) return { state: "2fa", pending: { jar, csrf, verifier, hardwareId, at: Date.now() } };
  if (res.status === 202) {
    const j = await res.json().catch(() => ({} as any));
    if (j.tsv_state || j.tsv_methods || j.next_time_in_secs) return { state: "2fa", pending: { jar, csrf, verifier, hardwareId, at: Date.now() } };
  }
  if (res.status >= 300 && res.status < 400) {
    const tokens = await finish(jar, verifier, hardwareId);
    return tokens ? { state: "done", tokens, hardwareId } : { state: "error", reason: "Blink signed you in but didn't hand over access" };
  }
  if (res.status === 401 || res.status === 403) return { state: "error", reason: "Blink didn't accept that email and password" };
  if (res.status === 429) return { state: "error", reason: "Blink is limiting sign-in attempts. Wait a few minutes before trying again" };
  return { state: "error", reason: `Blink answered ${res.status}` };
}

export async function verifyCode(p: Pending, code: string): Promise<Tokens | null> {
  const res = await go(p.jar, VERIFY, {
    method: "POST", headers: form,
    body: new URLSearchParams({ "2fa_code": code, "csrf-token": p.csrf, remember_me: "false" }).toString(),
  }, false);
  if (res.status !== 201) return null;
  const j = await res.json().catch(() => ({} as any));
  if (j.status !== "auth-completed") return null;
  return finish(p.jar, p.verifier, p.hardwareId);
}

async function finish(jar: Jar, verifier: string, hardwareId: string): Promise<Tokens | null> {
  const res = await go(jar, AUTHORIZE, { headers: { "User-Agent": UA, Accept: "*/*", Referer: SIGNIN } }, false);
  const loc = res.headers.get("location") ?? "";
  const code = (() => { try { return new URL(loc.replace(/^immedia-blink:\/\//, "https://")).searchParams.get("code"); } catch { return null; } })();
  if (!code) return null;
  return tokenRequest({
    app_brand: "blink", client_id: CLIENT_ID, code, code_verifier: verifier, grant_type: "authorization_code",
    hardware_id: hardwareId, redirect_uri: REDIRECT_URI, scope: "client",
  });
}

export function refresh(refreshToken: string, hardwareId: string) {
  return tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: CLIENT_ID, scope: "client", hardware_id: hardwareId });
}

async function tokenRequest(body: Record<string, string>): Promise<Tokens | null> {
  const res = await fetch(TOKEN, {
    method: "POST", cache: "no-store",
    headers: { "User-Agent": TOKEN_UA, "Content-Type": "application/x-www-form-urlencoded", Accept: "*/*" },
    body: new URLSearchParams(body).toString(),
  });
  if (!res.ok) return null;
  return (await res.json().catch(() => null)) as Tokens | null;
}
