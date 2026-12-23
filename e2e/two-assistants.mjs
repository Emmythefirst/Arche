// Two assistants (Claude and ChatGPT) on one account: each app is one agent with its own mandates, freeze switch and revoke;
// connecting the same app again reuses its agent; a different app that only calls itself Claude does not.
// (The runner starts the server it needs; see run.mjs.)
import { B, S, chromium, exe } from "./lib.mjs";
import { createHash, randomBytes } from "node:crypto";
const CALLBACK = "http://localhost:5555/callback";

let failed = 0;
const ok = (label, good, detail = "") => { console.log(good ? "ok  " : "FAIL", label, detail); if (!good) failed++; };

const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(300000);
await page.route(/^https?:\/\/(localhost:5555|elsewhere\.example)\//, (route) => route.fulfill({ status: 200, body: "callback" }));
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
const cookie = async () => (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");
const state = async () => {
  for (let i = 0; i < 8; i++) {
    const reply = await fetch(B + "/api/state", { headers: { cookie: await cookie() } });
    const body = await reply.json();
    if (reply.ok) return body;
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("the account state could not be read");
};

/** An action the owner approves with the passkey, the way the page does it. */
const home = async () => { if (!page.url().startsWith(B)) await page.goto(B + "/app", { waitUntil: "domcontentloaded" }); };
const owner = async (type, params) => { await home(); return ownerAction(type, params); };
const ownerAction = (type, params) => page.evaluate(async ({ type, params }) => {
  const decode = (t) => Uint8Array.from(atob(t.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(t.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
  const encode = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const post = async (body) => (await fetch("/api/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
  let reply = await post({ type, params, signer: "passkey" });
  while (reply && reply.needs === "passkey") {
    const credential = await navigator.credentials.get({ publicKey: { challenge: decode(reply.digest), rpId: reply.rpId, allowCredentials: [{ type: "public-key", id: decode(reply.credentialId) }], userVerification: "required" } });
    reply = await post({ id: reply.id, assertion: { authenticatorData: encode(credential.response.authenticatorData), clientDataJSON: encode(credential.response.clientDataJSON), signature: encode(credential.response.signature) } });
  }
  return reply;
}, { type, params });

/** The assistant side of OAuth: register, send the person to the consent page, trade the code for a token. */
async function connect(name, callback = CALLBACK) {
  const registered = await (await fetch(B + "/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: name, redirect_uris: [callback] }) })).json();
  const verifier = randomBytes(32).toString("base64url");
  const params = new URLSearchParams({ response_type: "code", client_id: registered.client_id, redirect_uri: callback, state: "s1", code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", scope: "mandates", resource: B + "/mcp" });
  await page.goto(B + "/oauth/authorize?" + params, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /^Allow/ }).click({ timeout: 25000 }).catch(async (e) => { await page.screenshot({ path: S + "/connect-fail.png" }); console.log("no Allow button at", page.url(), "|", (await page.locator("body").innerText()).slice(0, 300).replace(/\n/g, " | ")); throw e; });
  await page.waitForURL((url) => url.searchParams.has("code"));
  const code = new URL(page.url()).searchParams.get("code");
  const token = await (await fetch(B + "/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", client_id: registered.client_id, code, redirect_uri: callback, code_verifier: verifier, resource: B + "/mcp" }) })).json();
  return token.access_token;
}
/** One MCP tool call as the assistant makes it. */
async function call(token, name, args = {}) {
  const reply = await fetch(B + "/mcp", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
  const text = await reply.text();
  const line = text.split("\n").find((l) => l.startsWith("data: "));
  const data = line ? JSON.parse(line.slice(6)) : (text ? JSON.parse(text) : {});
  return { status: reply.status, text: data.result?.content?.[0]?.text ?? JSON.stringify(data.error ?? data), isError: !!data.result?.isError };
}

await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Create your account" }).click();
await page.getByRole("button", { name: "Profile and more" }).waitFor();
await page.waitForTimeout(2500);

const claude = await connect("Claude");
const chatgpt = await connect("ChatGPT");
ok("both assistants got a token", !!claude && !!chatgpt && claude !== chatgpt);

let data = await state();
ok("the account lists two assistants, named for their apps", data.assistants.length === 2 && data.assistants.map((a) => a.name).sort().join() === "ChatGPT,Claude", data.assistants.map((a) => a.name).join());
const claudeAddr = data.assistants.find((a) => a.name === "Claude").address;
const chatgptAddr = data.assistants.find((a) => a.name === "ChatGPT").address;
ok("each has its own key", claudeAddr !== chatgptAddr);
ok("each is an agent of its own, with its own name", ["Claude", "ChatGPT"].every((n) => data.agents.some((a) => a.name === n)));

// A mandate for Claude only.
const shop = data.services.find((s) => s.name === "Signalboard API");
const made = await owner("create-mandate", { task: "Get uptime signals", agent: claudeAddr, budget: "1", maxPayment: "0.5", durationLedgers: 17280, recipients: [shop.address] });
ok("the owner made a mandate for Claude", made.done === true, JSON.stringify(made).slice(0, 80));
data = await state();
const mandate = data.mandates.find((m) => m.kind === "mandate");
ok("it belongs to Claude's key", mandate?.agent === claudeAddr);

// What each assistant sees through MCP.
const claudeSees = await call(claude, "list_mandates");
const chatgptSees = await call(chatgpt, "list_mandates");
ok("Claude sees its mandate", claudeSees.text.includes("Get uptime signals"), claudeSees.text.slice(0, 60).replace(/\n/g, " "));
ok("ChatGPT does not see Claude's mandate", !chatgptSees.text.includes("Get uptime signals"), chatgptSees.text.slice(0, 80).replace(/\n/g, " "));

// Spending.
const services = JSON.parse((await call(claude, "list_services")).text);
const uptime = services.find((s) => s.service === "Signalboard API").url;
const stolen = await call(chatgpt, "pay", { mandate: String(mandate.id), url: uptime });
ok("ChatGPT cannot spend from Claude's mandate", /no running mandate/i.test(stolen.text), stolen.text.slice(0, 90));
const paid = await call(claude, "pay", { mandate: String(mandate.id), url: uptime });
ok("Claude spends from it", /paid|transaction|result/i.test(paid.text) && !paid.isError, paid.text.slice(0, 70).replace(/\n/g, " "));
for (let i = 0; i < 24; i++) {
  data = await state();
  if (data.agents.find((a) => a.name === "Claude")?.payments === 1) break;
  await page.waitForTimeout(2500);
}
const claudeCard = data.agents.find((a) => a.name === "Claude");
const chatgptCard = data.agents.find((a) => a.name === "ChatGPT");
ok("Claude's card shows its payment and ChatGPT's shows none", claudeCard.payments === 1 && chatgptCard.payments === 0, `${claudeCard.payments} / ${chatgptCard.payments}`);

// Freezing one leaves the other alone.
const froze = await owner("freeze", { agent: chatgptAddr, frozen: true });
ok("the owner froze ChatGPT", froze.done === true);
const again = await call(claude, "pay", { mandate: String(mandate.id), url: uptime });
ok("Claude still pays while ChatGPT is frozen", !again.isError && !/frozen/i.test(again.text), again.text.slice(0, 60).replace(/\n/g, " "));
data = await state();
ok("only ChatGPT shows as frozen", data.agents.find((a) => a.name === "ChatGPT").frozen === true && data.agents.find((a) => a.name === "Claude").frozen === false);

// Revoking one connection leaves the other.
const chatgptId = data.assistants.find((a) => a.name === "ChatGPT").id;
await home();
await page.evaluate(async (id) => (await fetch("/api/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "revoke-connection", params: { id } }) })).json(), chatgptId);
const dead = await call(chatgpt, "list_mandates");
ok("a revoked connection is refused", dead.status === 401 || /revoked/i.test(dead.text), `status ${dead.status}`);
const alive = await call(claude, "list_mandates");
ok("the other connection still works", alive.status === 200 && alive.text.includes("Get uptime signals"));
data = await state();
ok("the revoked one is marked revoked, the other is not", data.assistants.find((a) => a.name === "ChatGPT").revoked === true && data.assistants.find((a) => a.name === "Claude").revoked === false);

// The same app connecting again is the same agent, with its mandates.
const claudeId = data.assistants.find((a) => a.name === "Claude").id;
const claudeAgain = await connect("Claude");
data = await state();
ok("Claude connecting again is still one Claude, and no Claude #2", data.assistants.map((a) => a.name).sort().join() === "ChatGPT,Claude", data.assistants.map((a) => a.name).join());
ok("it is the same agent as before", data.assistants.find((a) => a.name === "Claude").address === claudeAddr);
const sees = await call(claudeAgain, "list_mandates");
ok("the new connection sees the mandate made earlier", sees.text.includes("Get uptime signals"), sees.text.slice(0, 50).replace(/\n/g, " "));

// Revoking an app ends every connection it has made.
await home();
await page.evaluate(async (id) => (await fetch("/api/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "revoke-connection", params: { id } }) })).json(), claudeId);
const old1 = await call(claude, "list_mandates");
const old2 = await call(claudeAgain, "list_mandates");
ok("Revoke ends both of Claude's connections", (old1.status === 401 || /revoked/i.test(old1.text)) && (old2.status === 401 || /revoked/i.test(old2.text)), `${old1.status} / ${old2.status}`);
data = await state();
ok("and Claude shows as revoked", data.assistants.find((a) => a.name === "Claude").revoked === true);

// Coming back after a revoke is the owner's choice, and picks up where it was.
const claudeBack = await connect("Claude");
data = await state();
ok("reconnecting Claude after a revoke is the same Claude, no longer revoked", data.assistants.find((a) => a.name === "Claude").address === claudeAddr && data.assistants.find((a) => a.name === "Claude").revoked === false);
const back = await call(claudeBack, "list_mandates");
ok("with its mandate", back.text.includes("Get uptime signals"));

// A different app that only calls itself Claude is told apart, and gets nothing of Claude's.
const impostor = await connect("Claude", "https://elsewhere.example/callback");
data = await state();
ok("a different site calling itself Claude is named Claude #2", data.assistants.some((a) => a.name === "Claude #2"), data.assistants.map((a) => a.name).join());
ok("it is a different agent", data.assistants.find((a) => a.name === "Claude #2").address !== claudeAddr);
const stranger = await call(impostor, "list_mandates");
ok("it sees none of Claude's mandates", !stranger.text.includes("Get uptime signals"), stranger.text.slice(0, 60).replace(/\n/g, " "));
const theft = await call(impostor, "pay", { mandate: String(mandate.id), url: uptime });
ok("and cannot spend from them", /no running mandate/i.test(theft.text), theft.text.slice(0, 80));

// How it looks.
page.setDefaultTimeout(20000);
const step = async (name, fn) => { try { await fn(); console.log('shot', name); } catch (e) { console.log('could not', name, '-', String(e.message).split('\n')[0]); } };
await page.setViewportSize({ width: 1280, height: 1100 });
await page.goto(B + "/app/agents", { waitUntil: "domcontentloaded" });
await page.locator(".topbar").waitFor();
await page.waitForTimeout(2500);
console.log("tabs:", (await page.locator('[aria-label="Agent"] button').allInnerTexts()).join(" | "));
await page.screenshot({ path: S + "/sep-claude.png", fullPage: true });
await step("second tab", async () => {
  await page.locator('[aria-label="Agent"] button', { hasText: "Claude #2" }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: S + "/sep-chatgpt.png", fullPage: true });
});
await step("connect tab", async () => {
  await page.locator('[aria-label="Agent"] button', { hasText: "Connect an app" }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: S + "/sep-connect.png", fullPage: true });
});
await page.goto(B + "/app/mandates", { waitUntil: "domcontentloaded" });
await page.locator(".topbar").waitFor();
await step("picker", async () => {
  await page.getByRole("button", { name: "New mandate" }).first().click();
  await page.getByRole("button", { name: /Which agent/ }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: S + "/sep-picker.png" });
});
await browser.close();
process.exit(failed ? 1 : 0);
