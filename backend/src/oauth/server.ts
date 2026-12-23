/**
 * The authorization server for the MCP endpoint: OAuth 2.1 authorization code
 * flow with PKCE (S256), public clients, dynamic registration (RFC 7591),
 * resource indicators (RFC 8707), an issuer in every response (RFC 9207), short
 * access tokens and rotating refresh tokens. Nothing here is framework-bound.
 */
import { createHash, randomBytes } from "node:crypto";
import type { OAuthStore } from "./store.ts";

export const SCOPE = "mandates";
const CODE_SECONDS = 60;
const ACCESS_SECONDS = 15 * 60;
const REFRESH_SECONDS = 7 * 24 * 60 * 60;
const MAX_CLIENTS = 200;
/** A client that has not been let in within this long is forgotten when the table is full. */
const UNUSED_CLIENT_MS = 60 * 60 * 1000;
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** An error in the words of RFC 6749. */
export class AuthError extends Error {
  readonly code: string;

  constructor(code: string, description: string) {
    super(description);
    this.code = code;
  }
}

const hashOf = (secret: string) => createHash("sha256").update(secret).digest("base64url");
const secret = () => randomBytes(32).toString("base64url");
const iso = (now: number) => new Date(now).toISOString();

export function serverMetadata(issuer: string) {
  return {
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/oauth/token`,
    registration_endpoint: `${issuer}/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [SCOPE],
    authorization_response_iss_parameter_supported: true,
  };
}

/** HTTPS anywhere, or plain HTTP back to the user's own machine. */
function acceptableRedirect(uri: string): boolean {
  try {
    const url = new URL(uri);
    if (url.hash) return false;
    return url.protocol === "https:" || (url.protocol === "http:" && LOOPBACK.has(url.hostname));
  } catch {
    return false;
  }
}

/** Exact, except that a program on this machine may listen on any port (RFC 8252). */
function sameRedirect(registered: string, asked: string): boolean {
  if (registered === asked) return true;
  if (!acceptableRedirect(asked)) return false;
  const [a, b] = [new URL(registered), new URL(asked)];
  if (a.protocol !== "http:" || !LOOPBACK.has(a.hostname)) return false;
  a.port = b.port = "";
  return a.href === b.href;
}

export function registerClient(store: OAuthStore, body: unknown, now: number) {
  const { client_name: name, redirect_uris: uris } = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > 10) {
    throw new AuthError("invalid_redirect_uri", "redirect_uris must list 1 to 10 addresses");
  }
  if (!uris.every((uri): uri is string => typeof uri === "string" && acceptableRedirect(uri))) {
    throw new AuthError("invalid_redirect_uri", "Redirects must be https, or http to this machine");
  }
  if (store.clientCount() >= MAX_CLIENTS) {
    store.pruneClients(iso(now - UNUSED_CLIENT_MS));
    if (store.clientCount() >= MAX_CLIENTS) throw new AuthError("invalid_client_metadata", "Too many registered clients");
  }

  const client = {
    id: secret(),
    // Shown to the owner on the consent screen, so kept to one short line.
    name: typeof name === "string" ? name.replace(/[\p{Cc}\p{Cf}]+/gu, " ").trim().slice(0, 60) || "Unnamed client" : "Unnamed client",
    redirectUris: uris,
    createdAt: iso(now),
  };
  store.addClient(client);
  return {
    client_id: client.id,
    client_name: client.name,
    redirect_uris: client.redirectUris,
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
  };
}

export interface AuthorizationRequest {
  clientId: string;
  clientName: string;
  redirectUri: string;
  state: string | null;
  challenge: string;
  resource: string;
}

/**
 * Checks what a client asks for. A bad client or redirect throws `AuthError`
 * and must be shown to the user; anything else is reported to the redirect.
 */
export function readAuthorization(
  store: OAuthStore,
  params: URLSearchParams,
  resource: string,
): { request: AuthorizationRequest; error?: undefined } | { request: AuthorizationRequest; error: AuthError } {
  const client = store.client(params.get("client_id") ?? "");
  if (!client) throw new AuthError("invalid_client", "Unknown client");
  const redirectUri = params.get("redirect_uri") ?? (client.redirectUris.length === 1 ? client.redirectUris[0]! : "");
  if (!client.redirectUris.some((registered) => sameRedirect(registered, redirectUri))) {
    throw new AuthError("invalid_redirect_uri", "This redirect address was not registered by the client");
  }

  const request = {
    clientId: client.id,
    clientName: client.name,
    redirectUri,
    state: params.get("state"),
    challenge: params.get("code_challenge") ?? "",
    resource: params.get("resource") ?? resource,
  };
  if (params.get("response_type") !== "code") {
    return { request, error: new AuthError("unsupported_response_type", "Only the code flow is supported") };
  }
  if (params.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(request.challenge)) {
    return { request, error: new AuthError("invalid_request", "PKCE with S256 is required") };
  }
  if (request.resource !== resource) {
    return { request, error: new AuthError("invalid_target", "This server only issues tokens for its own MCP endpoint") };
  }
  return { request };
}

/** The address to send the browser back to, with the outcome. */
export function redirectWith(request: AuthorizationRequest, issuer: string, outcome: Record<string, string>): string {
  const url = new URL(request.redirectUri);
  for (const [key, value] of Object.entries(outcome)) url.searchParams.set(key, value);
  if (request.state !== null) url.searchParams.set("state", request.state);
  url.searchParams.set("iss", issuer);
  return url.href;
}

/** Records the owner's yes, for the account they own, and returns the one-time code for it. */
export function grant(store: OAuthStore, request: AuthorizationRequest, account: string, now: number): string {
  const grantId = secret();
  store.addGrant({
    id: grantId,
    clientId: request.clientId,
    clientName: request.clientName,
    account,
    createdAt: iso(now),
    lastUsedAt: null,
    revokedAt: null,
  });
  const code = secret();
  store.addCode({
    hash: hashOf(code),
    grantId,
    clientId: request.clientId,
    redirectUri: request.redirectUri,
    challenge: request.challenge,
    resource: request.resource,
    expiresAt: now + CODE_SECONDS * 1000,
    used: false,
  });
  return code;
}

function issue(store: OAuthStore, grantId: string, resource: string, now: number) {
  const [access, refresh] = [secret(), secret()];
  store.addToken({ hash: hashOf(access), kind: "access", grantId, resource, expiresAt: now + ACCESS_SECONDS * 1000, used: false });
  store.addToken({ hash: hashOf(refresh), kind: "refresh", grantId, resource, expiresAt: now + REFRESH_SECONDS * 1000, used: false });
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_SECONDS, refresh_token: refresh, scope: SCOPE };
}

/** The token endpoint. A code or refresh token presented twice ends the grant. */
export function token(store: OAuthStore, form: URLSearchParams, now: number) {
  const invalid = (description: string) => new AuthError("invalid_grant", description);
  const clientId = form.get("client_id") ?? "";

  if (form.get("grant_type") === "authorization_code") {
    const code = store.code(hashOf(form.get("code") ?? ""));
    if (!code || code.clientId !== clientId) throw invalid("Unknown code");
    if (!store.spend("oauth_codes", code.hash)) {
      store.revokeGrant(code.grantId, iso(now));
      throw invalid("This code was already used; the connection has been revoked");
    }
    if (code.expiresAt <= now) throw invalid("The code has expired");
    if (form.get("redirect_uri") !== code.redirectUri) throw invalid("The redirect address does not match");
    if (hashOf(form.get("code_verifier") ?? "") !== code.challenge) throw invalid("The PKCE verifier does not match");
    if (form.get("resource") && form.get("resource") !== code.resource) throw invalid("The resource does not match");
    return issue(store, code.grantId, code.resource, now);
  }

  if (form.get("grant_type") === "refresh_token") {
    const refresh = store.token(hashOf(form.get("refresh_token") ?? ""));
    const owner = refresh && store.grant(refresh.grantId);
    if (!refresh || refresh.kind !== "refresh" || !owner || owner.clientId !== clientId) throw invalid("Unknown refresh token");
    if (owner.revokedAt) throw invalid("connection revoked by the owner");
    if (!store.spend("oauth_tokens", refresh.hash)) {
      store.revokeGrant(refresh.grantId, iso(now));
      throw invalid("This refresh token was already used; the connection has been revoked");
    }
    if (refresh.expiresAt <= now) throw invalid("The refresh token has expired");
    return issue(store, refresh.grantId, refresh.resource, now);
  }

  throw new AuthError("unsupported_grant_type", "Use authorization_code or refresh_token");
}

/** The longest an access token made by hand may last. */
export const MAX_TOKEN_DAYS = 90;

/**
 * A token for something that cannot sign in with OAuth, such as an API that
 * takes a fixed Authorization header. It belongs to a grant of its own, so
 * revoking works the same, and it has no refresh token: when it lapses the
 * owner makes another. The secret is returned once and only its hash is kept.
 */
export function issueAccessToken(
  store: OAuthStore,
  name: string,
  days: number,
  resource: string,
  account: string,
  now: number,
): string {
  if (!Number.isInteger(days) || days < 1 || days > MAX_TOKEN_DAYS) {
    throw new AuthError("invalid_request", `A token lasts 1 to ${MAX_TOKEN_DAYS} days`);
  }
  const label = name.replace(/[\p{Cc}\p{Cf}]+/gu, " ").trim().slice(0, 40) || "Access token";
  const grantId = secret();
  store.addGrant({ id: grantId, clientId: "access-token", clientName: label, account, createdAt: iso(now), lastUsedAt: null, revokedAt: null });
  const token = secret();
  store.addToken({ hash: hashOf(token), kind: "access", grantId, resource, expiresAt: now + days * 86_400_000, used: false });
  return token;
}

export interface Access {
  clientId: string;
  clientName: string;
  /** The account the assistant works on. */
  account: string | null;
  grantId: string;
  /** Seconds since the epoch. */
  expiresAt: number;
}

/** Who a bearer token speaks for, if it is live and meant for this resource. */
export function verifyAccess(store: OAuthStore, accessToken: string, resource: string, now: number): Access {
  const invalid = (description: string) => new AuthError("invalid_token", description);
  const found = store.token(hashOf(accessToken));
  if (!found || found.kind !== "access") throw invalid("Unknown token");
  if (found.expiresAt <= now) throw invalid("The token has expired");
  if (found.resource !== resource) throw invalid("The token was issued for something else");
  const owner = store.grant(found.grantId)!;
  if (owner.revokedAt) throw invalid("connection revoked by the owner");
  store.touchGrant(owner.id, iso(now));
  return { clientId: owner.clientId, clientName: owner.clientName, account: owner.account, grantId: owner.id, expiresAt: Math.floor(found.expiresAt / 1000) };
}
