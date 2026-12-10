import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRemoteJWKSet, jwtVerify } from "jose";

const issuer = "https://auth.openai.com";
const resource = "https://api.openai.com/v1";
const registrationClient = "dynamic_agent_client";
const requiredScope = "chatgpt.tokens.use.direct";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks.json"));

interface Registration {
  hostId: string;
  clientId?: string;
  subject?: string;
}

export async function signInWithChatGpt(): Promise<string> {
  const directory = join(homedir(), ".config", "homie");
  const file = join(directory, "chatgpt-registration.json");
  await mkdir(directory, { recursive: true, mode: 0o700 });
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

  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const { code, clientId, redirectUri } = await receiveAuthorization(registration, state, nonce, verifier);
  const response = await fetch(issuer + "/api/accounts/oauth/token", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
    body: new URLSearchParams({
      grant_type: "authorization_code", client_id: clientId, code,
      code_verifier: verifier, redirect_uri: redirectUri, resource,
    }),
  });
  if (!response.ok) throw new Error(`ChatGPT token exchange failed (HTTP ${response.status}).`);
  const token = await response.json() as { access_token?: string; id_token?: string; scope?: string };
  if (typeof token.id_token !== "string") throw new Error("ChatGPT did not return an ID token.");
  const { payload } = await jwtVerify(token.id_token, keys, {
    issuer, audience: clientId, algorithms: ["RS256"], requiredClaims: ["exp", "sub", "nonce"],
  });
  if (payload.nonce !== nonce || !payload.sub || (registration.subject && registration.subject !== payload.sub)) {
    throw new Error("ChatGPT returned an unexpected identity.");
  }
  await save({ hostId: registration.hostId, clientId, subject: payload.sub });
  if (typeof token.access_token !== "string" || !token.scope?.split(/\s+/).includes(requiredScope)) {
    throw new Error("Enable ChatGPT plan usage during authorization before starting chat.");
  }
  return token.access_token;
}

function receiveAuthorization(registration: Registration, state: string, nonce: string, verifier: string) {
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
      console.log(`Continue with ChatGPT in your browser:\n${url.href}`);
    });
  });
}
