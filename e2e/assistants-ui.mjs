// Two people, each with a passkey account and an assistant of their own: nothing leaks between them.
import { B, S, chromium, exe } from "./lib.mjs";
import { createHash, randomBytes } from "node:crypto";

const CALLBACK = "http://localhost:5555/callback";

let failed = 0;
function ok(label, good, detail = "") {
  console.log(good ? "ok  " : "FAIL", label, detail);
  if (!good) failed++;
}

const browser = await chromium.launch({ executablePath: exe });
const errors = [];

/** A person with a device of their own. */
async function person() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  page.setDefaultTimeout(300000);
  page.on("pageerror", (e) => errors.push(e.message));
  // Nothing listens at the assistant's callback address; answer it so the redirect completes.
  await page.route(/localhost:5555/, (route) => route.fulfill({ status: 200, body: "callback" }));
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  const cookie = async () => (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");
  return { context, page, cookie, state: async () => (await fetch(B + "/api/state", { headers: { cookie: await cookie() } })).json() };
}

/** The assistant side of OAuth: register, send the person to the consent page, trade the code for a token. */
async function connectAssistant(who, name, { create = false } = {}) {
  const registered = await (await fetch(B + "/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: name, redirect_uris: [CALLBACK] }) })).json();
  const verifier = randomBytes(32).toString("base64url");
  const params = new URLSearchParams({
    response_type: "code", client_id: registered.client_id, redirect_uri: CALLBACK, state: "s1",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256",
    scope: "mandates", resource: B + "/mcp",
  });
  await who.page.goto(B + "/oauth/authorize?" + params, { waitUntil: "domcontentloaded" });
  if (create) await who.page.getByRole("button", { name: "Create an account and allow" }).click();
  else await who.page.getByRole("button", { name: /^Allow/ }).click();
  await who.page.waitForURL(/localhost:5555\/callback\?/, { timeout: 300000 });
  const code = new URL(who.page.url()).searchParams.get("code");
  const token = await (await fetch(B + "/oauth/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: registered.client_id, code, redirect_uri: CALLBACK, code_verifier: verifier, resource: B + "/mcp" }),
  })).json();
  return token.access_token;
}

/** One MCP tool call as the assistant makes it. */
async function tool(token, name, args = {}) {
  const reply = await fetch(B + "/mcp", {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  });
  if (reply.status !== 200) return { status: reply.status };
  const text = await reply.text();
  const data = JSON.parse(text.slice(text.indexOf("data: ") + 6).trim());
  const out = data.result?.content?.[0]?.text;
  return { status: 200, error: data.result?.isError, value: out ? JSON.parse(out) : undefined };
}

// --- Two people
const ann = await person();
await ann.page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await ann.page.getByRole("button", { name: /^Create (your )?account( with a passkey)?$/ }).click();
await ann.page.getByRole("button", { name: "Profile and more" }).waitFor({ timeout: 300000 });
const annState = await ann.state();
ok("Ann has an account of her own", annState.accountKind === "passkey", annState.account.slice(0, 8));
ok("it starts with no assistant connected", Array.isArray(annState.assistants) && annState.assistants.length === 0);

// Bob never signs in before the assistant arrives: he makes his account on the consent page itself.
const bob = await person();
const bobToken = await connectAssistant(bob, "Bob's assistant", { create: true });
const bobState = await bob.state();
ok("Bob made his account on the consent page and the assistant is connected", bobState.accountKind === "passkey" && !!bobToken, bobState.account.slice(0, 8));
ok("Bob's account is not Ann's", bobState.account !== annState.account);

const annToken = await connectAssistant(ann, "Ann's assistant");
ok("Ann connected her assistant by clicking Allow while signed in", !!annToken);

// --- Each assistant sees its own person's account
const annAgain = await ann.state();
const bobAgain = await bob.state();
ok("Ann's screen shows her assistant connected, and only hers", annAgain.assistants.length === 1 && annAgain.assistants[0].name === "Ann's assistant");
ok("Bob's shows his, and only his", bobAgain.assistants.length === 1 && bobAgain.assistants[0].name === "Bob's assistant");
ok("their assistants have different keys", annAgain.assistants[0].address.startsWith("G") && annAgain.assistants[0].address !== bobAgain.assistants[0].address);

ok("Ann's assistant starts with no mandate", (await tool(annToken, "list_mandates")).value?.length === 0);

// --- Ann's assistant proposes a mandate. It lands in Ann's drafts and nowhere else.
const proposed = await tool(annToken, "propose_mandate", { task: "Ann's research", budget: "2", max_per_payment: "0.5", hours: 6, services: ["Signalboard API"] });
ok("Ann's assistant proposed a mandate", !!proposed.value?.reviewLink, proposed.value?.reviewLink);
ok("it is a draft in Ann's app", (await ann.state()).proposals.length === 1);
ok("Bob has none", (await bob.state()).proposals.length === 0);

// --- Ann approves it with her passkey.
await ann.page.goto(proposed.value.reviewLink, { waitUntil: "domcontentloaded" });
await ann.page.getByRole("button", { name: "Approve mandate" }).click();
await ann.page.getByText("Mandate approved.").waitFor({ timeout: 300000 });
const mine = await tool(annToken, "list_mandates");
ok("after Ann's passkey approves it, her assistant sees the mandate", mine.value?.length === 1 && mine.value[0].task === "Ann's research", JSON.stringify(mine.value?.[0]?.budget));
ok("Bob's assistant still sees nothing", (await tool(bobToken, "list_mandates")).value?.length === 0);

// --- Ann's assistant pays inside it. Bob's cannot use Ann's mandate.
const services = (await tool(annToken, "list_services")).value;
const uptime = services.find((s) => s.service === "Signalboard API");
const paid = await tool(annToken, "pay", { mandate: mine.value[0].mandate, url: uptime.url });
ok("Ann's assistant paid inside her mandate, from her account", paid.value?.paid === true, paid.value?.receipt);
const bobTries = await tool(bobToken, "pay", { mandate: mine.value[0].mandate, url: uptime.url });
ok("Bob's assistant cannot spend under Ann's mandate", bobTries.error === true && /no running mandate/i.test(JSON.stringify(bobTries.value)));
ok("Ann's receipts show it, Bob's show nothing", (await tool(annToken, "get_receipts")).value?.length >= 1 && (await tool(bobToken, "get_receipts")).value?.length === 0);
ok("Ann's screen shows the payment", (await ann.state()).receipts.some((r) => r.status === "paid"));
ok("Bob's screen shows none", (await bob.state()).receipts.length === 0);

// --- Revoking is each person's own.
await ann.page.goto(B + "/app/agents", { waitUntil: "domcontentloaded" });
await ann.page.waitForTimeout(4000);
await ann.page.getByRole("button", { name: "Ann's assistant", exact: true }).click();
await ann.page.getByRole("button", { name: /^Revoke Ann's assistant/ }).waitFor();
await ann.page.getByRole("button", { name: /^Revoke Ann's assistant/ }).click();
await ann.page.getByText("was revoked").waitFor();
await ann.page.waitForTimeout(1500);
ok("Ann revoked hers: her assistant is cut off", (await tool(annToken, "list_mandates")).status === 401);
ok("Bob's assistant is untouched", (await tool(bobToken, "list_mandates")).status === 200);

// A stranger cannot revoke someone else's connection even knowing its id.
const bobConnection = bobAgain.assistants[0].id;
const stranger = await fetch(B + "/api/actions", {
  method: "POST", headers: { "content-type": "application/json", origin: B, cookie: await ann.cookie() },
  body: JSON.stringify({ type: "revoke-connection", params: { id: bobConnection } }),
});
ok("Ann cannot revoke Bob's connection", stranger.status === 400);
ok("so Bob's still works", (await tool(bobToken, "list_mandates")).status === 200);

console.log(errors.length ? "browser errors: " + errors.join(" | ") : "no browser errors");
await browser.close();
process.exit(failed ? 1 : 0);
