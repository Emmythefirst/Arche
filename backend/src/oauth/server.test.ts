import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  AuthError,
  grant,
  issueAccessToken,
  readAuthorization,
  redirectWith,
  registerClient,
  serverMetadata,
  token,
  verifyAccess,
} from "./server.ts";
import { OAuthStore } from "./store.ts";

const ISSUER = "http://localhost:3000";
const RESOURCE = `${ISSUER}/mcp`;
const REDIRECT = "http://localhost:5000/callback";
const VERIFIER = "a-long-enough-code-verifier-for-the-pkce-test-0123456789";
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");
const NOW = 1_700_000_000_000;
const MINUTE = 60_000;

function setup(redirects = [REDIRECT]) {
  const store = new OAuthStore(":memory:");
  const client = registerClient(store, { client_name: "Claude Code", redirect_uris: redirects }, NOW);
  return { store, clientId: client.client_id };
}

const ask = (clientId: string, over: Record<string, string> = {}) =>
  new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECT,
    response_type: "code",
    code_challenge: CHALLENGE,
    code_challenge_method: "S256",
    resource: RESOURCE,
    state: "xyz",
    ...over,
  });

const exchange = (clientId: string, code: string, over: Record<string, string> = {}) =>
  new URLSearchParams({
    grant_type: "authorization_code",
    client_id: clientId,
    code,
    code_verifier: VERIFIER,
    redirect_uri: REDIRECT,
    resource: RESOURCE,
    ...over,
  });

const refresh = (clientId: string, refresh_token: string) =>
  new URLSearchParams({ grant_type: "refresh_token", client_id: clientId, refresh_token });

/** The whole flow up to a pair of tokens. */
function connect() {
  const { store, clientId } = setup();
  const code = grant(store, readAuthorization(store, ask(clientId), RESOURCE).request, NOW);
  return { store, clientId, code, tokens: token(store, exchange(clientId, code), NOW) };
}

const refused = (code: string) => (error: unknown) => error instanceof AuthError && error.code === code;

test("a registered client gets tokens that work for this resource only", () => {
  const { store, tokens } = connect();

  assert.equal(tokens.expires_in, 900);
  assert.equal(verifyAccess(store, tokens.access_token, RESOURCE, NOW).clientName, "Claude Code");
  assert.throws(() => verifyAccess(store, tokens.access_token, "http://other/mcp", NOW), refused("invalid_token"));
  assert.throws(() => verifyAccess(store, tokens.refresh_token, RESOURCE, NOW), refused("invalid_token"));
  assert.throws(() => verifyAccess(store, "made up", RESOURCE, NOW), refused("invalid_token"));
  assert.throws(() => verifyAccess(store, tokens.access_token, RESOURCE, NOW + 16 * MINUTE), refused("invalid_token"));
});

test("revoking ends the access token at once and the refresh token with it", () => {
  const { store, clientId, tokens } = connect();
  store.revokeGrant(store.grants()[0]!.id, "now");

  assert.throws(() => verifyAccess(store, tokens.access_token, RESOURCE, NOW), refused("invalid_token"));
  assert.throws(() => token(store, refresh(clientId, tokens.refresh_token), NOW), refused("invalid_grant"));
});

test("a code works once; using it again revokes what it gave", () => {
  const { store, clientId, code, tokens } = connect();

  assert.throws(() => token(store, exchange(clientId, code), NOW), refused("invalid_grant"));
  assert.throws(() => verifyAccess(store, tokens.access_token, RESOURCE, NOW), refused("invalid_token"));
});

test("refresh tokens rotate, and a replayed one revokes the grant", () => {
  const { store, clientId, tokens } = connect();
  const next = token(store, refresh(clientId, tokens.refresh_token), NOW + 20 * MINUTE);
  assert.ok(verifyAccess(store, next.access_token, RESOURCE, NOW + 20 * MINUTE));

  assert.throws(() => token(store, refresh(clientId, tokens.refresh_token), NOW + 21 * MINUTE), refused("invalid_grant"));
  assert.throws(() => verifyAccess(store, next.access_token, RESOURCE, NOW + 21 * MINUTE), refused("invalid_token"));
});

test("a code needs its verifier, redirect, client and time", () => {
  for (const [over, at] of [
    [{ code_verifier: "wrong" }, NOW],
    [{ redirect_uri: "http://localhost:6000/callback" }, NOW],
    [{ client_id: "someone-else" }, NOW],
    [{ resource: "http://other/mcp" }, NOW],
    [{}, NOW + 2 * MINUTE],
  ] as const) {
    const { store, clientId } = setup();
    const code = grant(store, readAuthorization(store, ask(clientId), RESOURCE).request, NOW);
    assert.throws(() => token(store, exchange(clientId, code, over), at), refused("invalid_grant"));
  }
});

test("registration only accepts redirects that cannot leak the code", () => {
  const store = new OAuthStore(":memory:");
  for (const uri of ["http://evil.example/cb", "javascript:alert(1)", "https://a.example/cb#x", "nonsense"]) {
    assert.throws(() => registerClient(store, { redirect_uris: [uri] }, NOW), refused("invalid_redirect_uri"));
  }
  assert.throws(() => registerClient(store, {}, NOW), refused("invalid_redirect_uri"));
});

test("an authorization request is matched against the registration", () => {
  const { store, clientId } = setup();
  const anotherPort = ask(clientId, { redirect_uri: "http://localhost:61000/callback" });
  assert.equal(readAuthorization(store, anotherPort, RESOURCE).error, undefined);

  for (const redirect_uri of ["http://localhost:5000/other", "https://evil.example/callback"]) {
    assert.throws(() => readAuthorization(store, ask(clientId, { redirect_uri }), RESOURCE), refused("invalid_redirect_uri"));
  }
  assert.throws(() => readAuthorization(store, ask("unknown"), RESOURCE), refused("invalid_client"));

  const problem = (over: Record<string, string>) => readAuthorization(store, ask(clientId, over), RESOURCE).error?.code;
  assert.equal(problem({ code_challenge_method: "plain" }), "invalid_request");
  assert.equal(problem({ response_type: "token" }), "unsupported_response_type");
  assert.equal(problem({ resource: "http://other/mcp" }), "invalid_target");
});

test("every redirect back names the issuer and echoes the state", () => {
  const { store, clientId } = setup();
  const { request } = readAuthorization(store, ask(clientId), RESOURCE);
  const url = new URL(redirectWith(request, ISSUER, { code: "c" }));

  assert.equal(url.searchParams.get("iss"), ISSUER);
  assert.equal(url.searchParams.get("state"), "xyz");
  assert.equal(serverMetadata(ISSUER).authorization_response_iss_parameter_supported, true);
});

test("an access token made by hand works until it lapses or is revoked, and is only for this resource", () => {
  const store = new OAuthStore(":memory:");
  const secret = issueAccessToken(store, "  Grok\n", 30, RESOURCE, NOW);

  const access = verifyAccess(store, secret, RESOURCE, NOW + MINUTE);
  assert.equal(access.clientName, "Grok");
  assert.throws(() => verifyAccess(store, secret, `${ISSUER}/other`, NOW), /issued for something else/);
  assert.throws(() => verifyAccess(store, secret, RESOURCE, NOW + 31 * 86_400_000), /expired/);

  store.revokeGrant(access.grantId, new Date(NOW).toISOString());
  assert.throws(() => verifyAccess(store, secret, RESOURCE, NOW + MINUTE), /revoked/);
  // Only its hash is kept.
  assert.equal(store.token(secret), undefined);
});

test("an access token cannot last forever, and has no refresh token", () => {
  const store = new OAuthStore(":memory:");
  for (const days of [0, 91, 1.5, Number.NaN]) {
    assert.throws(() => issueAccessToken(store, "x", days, RESOURCE, NOW), AuthError);
  }
  assert.equal(issueAccessToken(store, "", 90, RESOURCE, NOW).length > 20, true);
  assert.equal(store.grants()[0]!.clientName, "Access token");
});
