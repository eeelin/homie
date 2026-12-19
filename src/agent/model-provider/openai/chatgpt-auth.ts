import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { createRemoteJWKSet, jwtVerify } from "jose";
import lockfile from "proper-lockfile";

const issuer = "https://auth.openai.com";
const resource = "https://api.openai.com/v1";
const registrationClient = "dynamic_agent_client";
const requiredScope = "chatgpt.tokens.use.direct";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks.json"));

interface Registration {
  hostId: string;
  clientId?: string;
  subject?: string;
  credentials?: Credentials;
}

interface Credentials {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  id_token?: string;
  scope?: string;
  error?: string;
}

export async function signInWithChatGpt(directory: string, force = false, authorize?: (url: string) => void): Promise<string> {
  const file = join(directory, "chatgpt-registration.json");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const unlock = await lockfile.lock(directory, { retries: { retries: 5, minTimeout: 200 } });
  try {
    return await loadOrAuthorize(directory, file, force, authorize);
  } finally {
    await unlock();
  }
}

async function loadOrAuthorize(directory: string, file: string, force: boolean, authorize?: (url: string) => void): Promise<string> {
  const save = async (registration: Registration) => {
    const temporary = join(directory, randomUUID());
    try {
      await writeFile(temporary, JSON.stringify(registration), { flag: "wx", mode: 0o600 });
      await rename(temporary, file);
    } finally {
      await rm(temporary, { force: true });
    }
  };

  let registration: Registration;
  try {
    registration = JSON.parse(await readFile(file, "utf8")) as Registration;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    registration = { hostId: `urn:uuid:${randomUUID()}` };
    await save(registration);
  }

  const saved = registration.credentials;
  if (!force && saved && registration.clientId) {
    if (saved.expiresAt > Date.now() + 60_000) return saved.accessToken;
    const response = await exchangeToken({
      grant_type: "refresh_token", client_id: registration.clientId, refresh_token: saved.refreshToken,
    });
    const token = await response.json() as TokenResponse;
    if (response.ok) {
      const credentials = readCredentials(token, saved.refreshToken);
      await save({ ...registration, credentials });
      return credentials.accessToken;
    }
    if (token.error !== "invalid_grant") {
      throw new Error(`ChatGPT token refresh failed (HTTP ${response.status}).`);
    }
  }

  if (!authorize) throw new Error("Restart the Gateway with --reauthorize to sign in again.");
  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const { code, clientId, redirectUri } = await receiveAuthorization(registration, state, nonce, verifier, authorize);
  const response = await exchangeToken({
      grant_type: "authorization_code", client_id: clientId, code,
      code_verifier: verifier, redirect_uri: redirectUri,
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => null) as TokenResponse | null;
    const codes = ["invalid_grant", "invalid_client", "invalid_request", "invalid_scope", "invalid_target", "unauthorized_client", "unsupported_grant_type"];
    const code = codes.find(candidate => candidate === failure?.error);
    const requestId = response.headers.get("x-request-id");
    const trace = requestId && /^[a-zA-Z0-9_-]{1,128}$/.test(requestId) ? ` Request ID: ${requestId}.` : "";
    if (code === "invalid_grant") {
      if (!registration.clientId) await save({ ...registration, clientId });
      throw new Error(`ChatGPT token exchange failed (HTTP ${response.status}, invalid_grant).${trace} Restart the Gateway and use the new authorization link once.`);
    }
    const detail = code ? `, ${code}` : "";
    throw new Error(`ChatGPT token exchange failed (HTTP ${response.status}${detail}).${trace}`);
  }
  const token = await response.json() as TokenResponse;
  if (typeof token.id_token !== "string") throw new Error("ChatGPT did not return an ID token.");
  const { payload } = await jwtVerify(token.id_token, keys, {
    issuer, audience: clientId, algorithms: ["RS256"], requiredClaims: ["exp", "sub", "nonce"],
  });
  if (payload.nonce !== nonce || !payload.sub || (registration.subject && registration.subject !== payload.sub)) {
    throw new Error("ChatGPT returned an unexpected identity.");
  }
  const credentials = readCredentials(token);
  await save({ hostId: registration.hostId, clientId, subject: payload.sub, credentials });
  return credentials.accessToken;
}

function exchangeToken(form: Record<string, string>): Promise<Response> {
  return fetch(issuer + "/api/accounts/oauth/token", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
    body: new URLSearchParams({ ...form, resource }),
  });
}

function readCredentials(token: TokenResponse, previousRefreshToken?: string): Credentials {
  const refreshToken = token.refresh_token ?? previousRefreshToken;
  if ((!previousRefreshToken || token.scope !== undefined) && !token.scope?.split(/\s+/).includes(requiredScope)) {
    throw new Error("Enable ChatGPT plan usage during authorization before starting chat.");
  }
  if (typeof token.access_token !== "string" || !token.access_token ||
    typeof refreshToken !== "string" || !refreshToken ||
    typeof token.expires_in !== "number" || !Number.isFinite(token.expires_in) || token.expires_in <= 0) {
    throw new Error("ChatGPT returned incomplete credentials.");
  }
  return { accessToken: token.access_token, refreshToken, expiresAt: Date.now() + token.expires_in * 1000 };
}

function receiveAuthorization(registration: Registration, state: string, nonce: string, verifier: string, authorize: (url: string) => void) {
  return new Promise<{ code: string; clientId: string; redirectUri: string }>((resolve, reject) => {
    let redirectUri: string;
    const server = createServer((request, response) => {
      const url = new URL("http://127.0.0.1" + (request.url ?? "/"));
      const params = url.searchParams;
      if (request.method !== "GET" || url.pathname !== "/auth/callback" || params.get("state") !== state) {
        response.writeHead(400).end("Invalid OAuth callback.");
        return;
      }
      const code = params.get("code");
      const returnedClient = params.get("client_id");
      const clientId = returnedClient ?? registration.clientId;
      if (params.has("error") || !code || !clientId || clientId === registrationClient ||
        (registration.clientId && registration.clientId !== clientId)) {
        response.writeHead(400).end("ChatGPT authorization failed.");
        finish();
        reject(new Error("ChatGPT authorization was declined or incomplete."));
        return;
      }
      response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" })
        .end("Authorization received. Return to the Homie terminal.");
      finish();
      resolve({ code, clientId, redirectUri });
    });
    const finish = () => {
      clearTimeout(timer);
      server.close();
    };
    const timer = setTimeout(() => {
      finish();
      reject(new Error("ChatGPT authorization timed out."));
    }, 180_000);
    server.once("error", error => { finish(); reject(error); });
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        finish();
        reject(new Error("Could not start the ChatGPT callback listener."));
        return;
      }
      redirectUri = `http://127.0.0.1:${address.port}/auth/callback`;
      const url = new URL(issuer + "/api/accounts/authorize");
      url.search = new URLSearchParams({
        client_id: registration.clientId ?? registrationClient,
        ...(!registration.clientId ? { agent_name_hint: "Homie" } : {}),
        ext_agent_host_id: registration.hostId,
        response_type: "code", redirect_uri: redirectUri,
        scope: "openid profile email offline_access resource.invoke " + requiredScope,
        resource, state, nonce, code_challenge_method: "S256",
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      }).toString();
      authorize(url.href);
    });
  });
}
