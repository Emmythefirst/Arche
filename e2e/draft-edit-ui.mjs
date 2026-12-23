// Changing an assistant's proposal before approving it, and the logos in the agent dropdown.
// (The runner starts the server it needs; see run.mjs.)
import { B, S, chromium, exe } from "./lib.mjs";
import { createHash, randomBytes } from "node:crypto";
const CALLBACK = "http://localhost:5555/callback";

let failed = 0;
const ok = (label, good, detail = "") => { console.log(good ? "ok  " : "FAIL", label, detail); if (!good) failed++; };

const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 1280, height: 1100 } });
const page = await context.newPage();
page.setDefaultTimeout(240000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/^https?:\/\/localhost:5555\//, (route) => route.fulfill({ status: 200, body: "callback" }));
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
const cookie = async () => (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");
const state = async () => {
  for (let i = 0; i < 8; i++) {
    const reply = await fetch(B + "/api/state", { headers: { cookie: await cookie() } });
    if (reply.ok) return reply.json();
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("state unreadable");
};
async function connect(name) {
  const registered = await (await fetch(B + "/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: name, redirect_uris: [CALLBACK] }) })).json();
  const verifier = randomBytes(32).toString("base64url");
  const params = new URLSearchParams({ response_type: "code", client_id: registered.client_id, redirect_uri: CALLBACK, state: "s1", code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", scope: "mandates", resource: B + "/mcp" });
  await page.goto(B + "/oauth/authorize?" + params, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /^Allow/ }).click();
  await page.waitForURL((url) => url.searchParams.has("code"));
  const code = new URL(page.url()).searchParams.get("code");
  return (await (await fetch(B + "/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", client_id: registered.client_id, code, redirect_uri: CALLBACK, code_verifier: verifier, resource: B + "/mcp" }) })).json()).access_token;
}
async function call(token, name, args = {}) {
  const reply = await fetch(B + "/mcp", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
  const text = await reply.text();
  const line = text.split("\n").find((l) => l.startsWith("data: "));
  return (line ? JSON.parse(line.slice(6)) : JSON.parse(text)).result?.content?.[0]?.text ?? text;
}
/** An owner action approved with the passkey, the way the page does it. Returns the server's last answer. */
const ownerAction = (type, params) => page.evaluate(async ({ type, params }) => {
  const decode = (t) => Uint8Array.from(atob(t.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(t.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
  const encode = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const post = async (body) => { const r = await fetch("/api/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
  let reply = await post({ type, params, signer: "passkey" });
  while (reply && reply.needs === "passkey") {
    const credential = await navigator.credentials.get({ publicKey: { challenge: decode(reply.digest), rpId: reply.rpId, allowCredentials: [{ type: "public-key", id: decode(reply.credentialId) }], userVerification: "required" } });
    reply = await post({ id: reply.id, assertion: { authenticatorData: encode(credential.response.authenticatorData), clientDataJSON: encode(credential.response.clientDataJSON), signature: encode(credential.response.signature) } });
  }
  return reply;
}, { type, params });

await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Create your account" }).click();
await page.getByRole("button", { name: "Profile and more" }).waitFor();
await page.waitForTimeout(2500);
const claude = await connect("Claude");
await connect("ChatGPT");
const first = await call(claude, "propose_mandate", { task: "Get uptime signals", budget: "1", max_per_payment: "0.5", hours: 24, services: ["Signalboard API", "Plainwire News"] });
ok("Claude proposed a mandate", /Get uptime signals/.test(first), first.slice(0, 60).replace(/\n/g, " "));
let data = await state();
const claudeAddr = data.assistants.find((a) => a.name === "Claude").address;
const chatgptAddr = data.assistants.find((a) => a.name === "ChatGPT").address;

// The logos in the agent dropdown.
await page.goto(B + "/app/mandates", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "New mandate" }).first().click();
await page.getByRole("button", { name: /Which agent/ }).click();
await page.waitForTimeout(500);
const options = page.locator(".sel-m .sel-o");
ok("the dropdown lists both assistants", (await options.count()) === 2, (await options.allInnerTexts()).join(" | "));
ok("each has its logo after its name", (await options.locator("svg").count()) === 2 + 1 /* the tick on the chosen one */ - 1 + 0 || (await page.locator(".sel-m .sel-o svg[viewBox='0 0 24 24']").count()) === 2);
await page.screenshot({ path: S + "/agent-dropdown.png", clip: { x: 40, y: 20, width: 700, height: 480 } });
await page.keyboard.press("Escape");
await page.waitForTimeout(400);
const dialogOpen = (await page.locator(".modal").count()) > 0;
console.log("after Escape on the open dropdown the dialog is", dialogOpen ? "still open" : "closed");
if (dialogOpen) await page.getByRole("button", { name: "Close" }).click();

// Edit a proposal.
await page.goto(B + "/app/approvals", { waitUntil: "domcontentloaded" });
await page.getByText("Mandates waiting for you").waitFor();
await page.getByRole("button", { name: "Edit" }).click();
await page.getByText("Review the proposal").waitFor();
ok("the form opens filled in with the proposal", (await page.locator("#cn").inputValue()) === "Get uptime signals" && (await page.getByText("Nothing changed").count()) === 1);
await page.screenshot({ path: S + "/edit-unchanged.png" });
ok("the agent can only be the one that proposed it", (await page.getByRole("button", { name: /Which agent/ }).innerText()).includes("Claude"));
await page.getByRole("button", { name: /Which agent/ }).click();
ok("and no other is offered", (await page.locator(".sel-m .sel-o").count()) === 1);
await page.keyboard.press("Escape");
await page.locator("#cb").focus();
await page.keyboard.press("ArrowLeft");
await page.getByRole("button", { name: "Plainwire News" }).click();
await page.waitForTimeout(400);
const summary = await page.locator("body").innerText();
ok("it says what was changed", /You changed/.test(summary) && /Budget: \$1\.00 to \$0\.50/.test(summary) && /Services removed: Plainwire News/.test(summary), summary.match(/You changed[\s\S]{0,160}/)?.[0].replace(/\n/g, " | "));
await page.screenshot({ path: S + "/edit-changed.png" });
await page.getByRole("button", { name: "Approve with my changes" }).click();
await page.locator(".bp").first().waitFor({ timeout: 300000 });
await page.waitForTimeout(3500);
data = await state();
const made = data.mandates.find((m) => m.name === "Get uptime signals");
ok("the mandate made has the owner's terms, not the proposal's", made && made.budget === 0.5 && made.services.length === 1 && made.max === 0.5, made && `budget ${made.budget}, ${made.services.length} service, max ${made.max}`);
ok("and it is Claude's", made?.agent === claudeAddr);
ok("the proposal is no longer waiting", data.proposals.length === 0 && data.earlierDrafts.some((d) => d.task === "Get uptime signals" && d.status === "approved"));

// The server checks changes like a new mandate, and keeps the agent.
await call(claude, "propose_mandate", { task: "Daily headlines", budget: "1", max_per_payment: "0.2", hours: 24, services: ["Plainwire News"] });
data = await state();
const draft = data.proposals[0];
const services = [data.services.find((s) => s.name === "Plainwire News").address];
const bad = await ownerAction("approve-proposal", { id: draft.id, terms: { task: "Daily headlines", budget: "1", maxPayment: "5", durationLedgers: 17280, recipients: services } });
ok("a most-per-payment above the budget is refused", bad.status === 400, bad.error);
const wrongTime = await ownerAction("approve-proposal", { id: draft.id, terms: { task: "Daily headlines", budget: "1", maxPayment: "0.2", durationLedgers: 5, recipients: services } });
ok("a made-up length is refused", wrongTime.status === 400, wrongTime.error);
ok("and the proposal is still waiting", (await state()).proposals.length === 1);
const spoof = await ownerAction("approve-proposal", { id: draft.id, terms: { task: "Daily headlines", agent: chatgptAddr, budget: "0.5", maxPayment: "0.2", durationLedgers: 17280, recipients: services } });
ok("a change that names another agent still goes to the one that proposed it", spoof.done === true, JSON.stringify(spoof).slice(0, 80));
data = await state();
const headlines = data.mandates.find((m) => m.name === "Daily headlines");
ok("the mandate is Claude's, not ChatGPT's", headlines?.agent === claudeAddr && headlines.budget === 0.5, headlines && `${headlines.agent === claudeAddr ? "Claude" : "someone else"}, budget ${headlines.budget}`);

ok("no page errors", errors.length === 0, errors.join(" / "));
console.log(failed ? `${failed} FAILED` : "all ok");
await browser.close();
process.exit(failed ? 1 : 0);
