import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { grant, readAuthorization, registerClient, token } from "../oauth/server.ts";
import { OAuthStore } from "../oauth/store.ts";
import { toRegistry } from "../registry.ts";
import { Store } from "../store.ts";
import { mcpEndpoint, mcpResource } from "./http.ts";

const URL_ = "http://localhost:3000";
const ACCOUNT = "CACCOUNT";

function setup() {
  const oauth = new OAuthStore(":memory:");
  const endpoint = mcpEndpoint({
    publicUrl: URL_,
    oauth,
    context: ({ clientName }) => ({
      deployment: { contracts: { account: { id: "CACCOUNT" } } } as never,
      store: new Store(":memory:"),
      agent: Keypair.random(),
    feeSource: Keypair.random(),
      clientName,
      registry: toRegistry([]),
      shopsUrl: async () => "http://127.0.0.1:4000",
      appUrl: URL_,
    }),
  });

  /** The whole connection: register, the owner says yes, the code is exchanged. */
  function connect() {
    const { client_id } = registerClient(oauth, { redirect_uris: ["http://localhost:5555/callback"] }, Date.now());
    const verifier = "v".repeat(64);
    const params = new URLSearchParams({
      client_id,
      redirect_uri: "http://localhost:5555/callback",
      response_type: "code",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    });
    const code = grant(oauth, readAuthorization(oauth, params, mcpResource(URL_)).request, ACCOUNT, Date.now());
    const form = new URLSearchParams({
      grant_type: "authorization_code",
      client_id,
      code,
      redirect_uri: "http://localhost:5555/callback",
      code_verifier: verifier,
    });
    return token(oauth, form, Date.now()).access_token;
  }

  const call = (accessToken: string | null, headers: Record<string, string> = {}) =>
    endpoint(
      new Request(`${URL_}/mcp`, {
        method: "POST",
        headers: {
          host: "localhost:3000",
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
          ...headers,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
      }),
    );

  return { oauth, connect, call };
}

test("without a token the answer says where to get one", async () => {
  const response = await setup().call(null);
  assert.equal(response.status, 401);
  assert.match(response.headers.get("www-authenticate")!, /resource_metadata="http:\/\/localhost:3000\/\.well-known\/oauth-protected-resource\/mcp"/);
});

test("a made-up token is refused", async () => {
  assert.equal((await setup().call("made-up")).status, 401);
});

test("a connected assistant sees the tools", async () => {
  const { connect, call } = setup();
  const response = await call(connect());
  assert.equal(response.status, 200);
  const body = await response.text();
  for (const tool of ["list_services", "list_mandates", "pay", "request_approval", "propose_mandate", "get_receipts"]) {
    assert.match(body, new RegExp(`"name":"${tool}"`));
  }
});

test("revoking ends the connection on the next call", async () => {
  const { oauth, connect, call } = setup();
  const accessToken = connect();
  assert.equal((await call(accessToken)).status, 200);
  oauth.revokeGrant(oauth.grants(ACCOUNT)[0]!.id, new Date().toISOString());
  const response = await call(accessToken);
  assert.equal(response.status, 401);
  assert.match(await response.text(), /revoked/);
});

test("another website or host name cannot reach it, token or not", async () => {
  const { connect, call } = setup();
  const accessToken = connect();
  assert.equal((await call(accessToken, { origin: "https://evil.example" })).status, 403);
  assert.equal((await call(accessToken, { host: "evil.example" })).status, 403);
});

test("every tool says whether it only reads, which ChatGPT needs to know what to confirm", async () => {
  const { connect, call } = setup();
  const { result } = JSON.parse((await (await call(connect())).text()).replace(/^[\s\S]*?data: /, "").trim()) as {
    result: { tools: { name: string; annotations?: { readOnlyHint?: boolean } }[] };
  };
  const reads = result.tools.filter((tool) => tool.annotations?.readOnlyHint === true).map((tool) => tool.name).sort();
  assert.deepEqual(reads, ["get_receipts", "list_mandates", "list_services"]);
  assert.equal(result.tools.every((tool) => tool.annotations?.readOnlyHint !== undefined), true);
});
