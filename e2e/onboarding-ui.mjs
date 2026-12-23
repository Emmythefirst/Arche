// Welcome screen, backup passkeys, and approving from a link the way a phone would.
import { B, S, chromium, exe } from "./lib.mjs";
import { createHash, randomBytes } from "node:crypto";

const CALLBACK = "http://localhost:5555/callback";
const DEVICE = { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true };

let failed = 0;
function ok(label, good, detail = "") {
  console.log(good ? "ok  " : "FAIL", label, detail);
  if (!good) failed++;
}

const browser = await chromium.launch({ executablePath: exe });
const errors = [];

async function person() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  page.setDefaultTimeout(300000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/localhost:5555/, (route) => route.fulfill({ status: 200, body: "callback" }));
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const cookie = async () => (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");
  const who = { context, page, cdp, cookie, state: async () => (await fetch(B + "/api/state", { headers: { cookie: await cookie() } })).json() };
  who.plug = async (over = {}) => (await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { ...DEVICE, ...over } })).authenticatorId;
  who.unplug = (id) => cdp.send("WebAuthn.removeVirtualAuthenticator", { authenticatorId: id });
  who.credentials = async (id) => (await cdp.send("WebAuthn.getCredentials", { authenticatorId: id })).credentials;
  return who;
}
const text = (who) => who.page.locator("body").innerText();

// ===== The welcome screen
const ann = await person();
const device1 = await ann.plug();
await ann.page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await ann.page.getByRole("button", { name: "Create your account" }).waitFor({ timeout: 120000 });
const welcome = await text(ann);
ok("a first-time visitor is welcomed, not dropped into the app's example account", welcome.includes("Money authorized for a purpose.") && !welcome.includes("Emmy"));
ok("the welcome offers a passkey, a sign-in and a wallet, and no look around", (await ann.page.getByRole("button", { name: /already have one/ }).count()) === 1 && (await ann.page.getByRole("button", { name: "I use a Stellar wallet" }).count()) === 1 && (await ann.page.getByRole("button", { name: "Look around first" }).count()) === 0);
await ann.page.screenshot({ path: S + "/welcome.png" });

// Nothing is open without an account: not by address, not through the API.
const newcomer = await person();
for (const path of ["/app/money", "/app/security", "/app/mandates", "/app/activity"]) {
  await newcomer.page.goto(B + path, { waitUntil: "domcontentloaded" });
  await newcomer.page.getByRole("button", { name: "Create your account" }).waitFor({ timeout: 120000 });
  const shown = await text(newcomer);
  ok(`${path} shows only the welcome to someone who is not signed in`, !/Overview|Mandates\b.*Activity|Send money out/.test(shown.replace("Money authorized for a purpose.", "")), "");
}
const bare = await fetch(B + "/api/state");
ok("the account's data is refused to someone who is not signed in", bare.status === 401, "status " + bare.status);

// The landing page invites a newcomer to get started, and only says "Open the app" after signing in.
await newcomer.page.goto(B + "/", { waitUntil: "domcontentloaded" });
await newcomer.page.getByRole("link", { name: "Get started" }).first().waitFor({ timeout: 120000 });
ok("the landing page says Get started to a newcomer, never Open the app", (await newcomer.page.getByRole("link", { name: "Open the app" }).count()) === 0 && (await newcomer.page.getByRole("link", { name: "Get started" }).count()) >= 3);
// A browser with no Stellar wallet: the wallet button explains, and the welcome stays.
await newcomer.page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await newcomer.page.getByRole("button", { name: "I use a Stellar wallet" }).click();
const alert = newcomer.page.getByText(/No Stellar wallet found/);
await alert.waitFor({ timeout: 60000 });
const said = await alert.innerText();
ok("without a wallet installed, it says so and stays on the welcome", /No Stellar wallet/.test(said) && (await newcomer.page.getByRole("button", { name: "Create your account" }).count()) === 1, said);
await newcomer.context.close();

await ann.page.getByRole("button", { name: "Create your account" }).click();
await ann.page.getByRole("button", { name: "Profile and more" }).waitFor({ timeout: 300000 });
await ann.page.waitForTimeout(1500);
await ann.page.goto(B + "/", { waitUntil: "domcontentloaded" });
await ann.page.getByRole("link", { name: "Open the app" }).first().waitFor({ timeout: 120000 });
ok("after signing up, the landing page says Open the app", (await ann.page.getByRole("link", { name: "Get started" }).count()) === 0);
await ann.page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await ann.page.getByRole("button", { name: "Profile and more" }).waitFor({ timeout: 120000 });
const home = await text(ann);
ok("a new account lands on a get-started card", home.includes("Your account is ready, with $5.00 of test money") && (await ann.page.getByRole("button", { name: "Connect an assistant" }).count()) === 1);
ok("and is asked to add a backup", home.includes("Add a backup passkey."));
await ann.page.screenshot({ path: S + "/get-started.png" });
const annAccount = (await ann.state()).account;

// ===== A backup passkey
await ann.page.getByRole("button", { name: "Add a backup", exact: true }).click();
await ann.page.waitForURL(/\/app\/security/);
await ann.page.getByText("You have only one owner").waitFor();
ok("the Security screen shows the one passkey and warns", (await text(ann)).includes("First passkey") && (await ann.state()).signers.length === 1);
await ann.page.screenshot({ path: S + "/security-one.png" });

// The backup is made on another device (a phone): unplug the first, plug in the second, make it.
const saved = await ann.credentials(device1);
await ann.unplug(device1);
const phone = await ann.plug();
await ann.page.getByLabel("Name of the backup passkey").fill("My phone");
await ann.page.getByRole("button", { name: "Add a backup passkey" }).click();
for (let i = 0; i < 60 && (await ann.credentials(phone)).length === 0; i++) await ann.page.waitForTimeout(500);
ok("the phone made its own passkey", (await ann.credentials(phone)).length === 1);
// ...then the first device is back, to approve adding it.
// Chrome allows one built-in device at a time, so the first one comes back as a security key.
const device1Again = await ann.plug({ transport: "usb" });
await ann.cdp.send("WebAuthn.addCredential", { authenticatorId: device1Again, credential: saved[0] });
await ann.page.getByText("Backup passkey added").waitFor({ timeout: 300000 });
let me = await ann.state();
ok("the account now has two passkeys", me.signers.length === 2, me.signers.map((s) => s.label).join(", "));
ok("the screen says the backup is in place", !(await text(ann)).includes("You have only one owner"));
await ann.page.screenshot({ path: S + "/security-two.png" });

// Sign out, lose the first device, sign in with the phone alone.
await ann.page.getByRole("button", { name: "Profile and more" }).click();
await ann.page.getByRole("menuitem", { name: "Sign out" }).click();
await ann.page.getByRole("button", { name: /^Create your account|^Sign in with (a|your) passkey/ }).first().waitFor();
await ann.unplug(device1Again);
await ann.page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await ann.page.getByRole("button", { name: /already have one|^Sign in with your passkey$/ }).click();
await ann.page.getByRole("button", { name: "Profile and more" }).waitFor({ timeout: 300000 });
await ann.page.waitForTimeout(2500);
me = await ann.state();
ok("with only the phone, signing in gets the same account", me.account === annAccount);
ok("and the phone is the one signed in", me.signers.find((s) => s.current)?.label === "My phone");

// The backup acts as an owner: it pauses and resumes the account, approving on its own rule.
await ann.page.getByRole("button", { name: "Profile and more" }).click();
await ann.page.getByRole("menuitem", { name: "Pause everything" }).click();
await ann.page.getByRole("button", { name: /^Pause/ }).last().click().catch(() => {});
await ann.page.getByText("Everything is paused").waitFor({ timeout: 300000 });
ok("the backup passkey paused the account on-chain", (await ann.state()).paused === true);
await ann.page.getByRole("button", { name: /Resume/ }).first().click();
await ann.page.getByText("Spending resumed").waitFor({ timeout: 300000 });
ok("and resumed it", (await ann.state()).paused === false);

// The lost first passkey is removed with the backup.
await ann.page.goto(B + "/app/security", { waitUntil: "domcontentloaded" });
await ann.page.getByRole("button", { name: "Remove First passkey" }).waitFor();
ok("only the passkey that is not signed in can be removed", (await ann.page.getByRole("button", { name: "Remove My phone" }).count()) === 0);
await ann.page.getByRole("button", { name: "Remove First passkey" }).click();
await ann.page.getByText("was removed").waitFor({ timeout: 300000 });
me = await ann.state();
ok("the lost passkey is gone", me.signers.length === 1 && me.signers[0].label === "My phone");

// The last passkey cannot be removed.
const last = await fetch(B + "/api/actions", {
  method: "POST", headers: { "content-type": "application/json", origin: B, cookie: await ann.cookie() },
  body: JSON.stringify({ type: "remove-signer", params: { credentialId: me.signers[0].credentialId }, signer: "passkey" }),
});
ok("the account's last passkey cannot be removed", last.status === 400);
await ann.context.close();

// ===== Approving from a link, signed in fresh, as on a phone
const cara = await person();
await cara.plug();
await cara.page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await cara.page.getByRole("button", { name: "Create your account" }).click();
await cara.page.getByRole("button", { name: "Profile and more" }).waitFor({ timeout: 300000 });

async function connectAssistant(who, name) {
  const registered = await (await fetch(B + "/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: name, redirect_uris: [CALLBACK] }) })).json();
  const verifier = randomBytes(32).toString("base64url");
  const params = new URLSearchParams({ response_type: "code", client_id: registered.client_id, redirect_uri: CALLBACK, state: "s", code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", scope: "mandates", resource: B + "/mcp" });
  await who.page.goto(B + "/oauth/authorize?" + params, { waitUntil: "domcontentloaded" });
  await who.page.getByRole("button", { name: /^Allow/ }).click();
  await who.page.waitForURL(/localhost:5555\/callback\?/, { timeout: 300000 });
  const code = new URL(who.page.url()).searchParams.get("code");
  return (await (await fetch(B + "/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", client_id: registered.client_id, code, redirect_uri: CALLBACK, code_verifier: verifier, resource: B + "/mcp" }) })).json()).access_token;
}
async function tool(token, name, args = {}) {
  const reply = await fetch(B + "/mcp", { method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
  const body = await reply.text();
  const data = JSON.parse(body.slice(body.indexOf("data: ") + 6).trim());
  const out = data.result?.content?.[0]?.text;
  return { error: data.result?.isError, value: out ? JSON.parse(out) : undefined };
}

const token = await connectAssistant(cara, "Cara's assistant");
const proposed = await tool(token, "propose_mandate", { task: "Cara's research", budget: "4", max_per_payment: "0.5", hours: 6, services: ["Chainlens"] });
await cara.page.goto(proposed.value.reviewLink, { waitUntil: "domcontentloaded" });
await cara.page.getByRole("button", { name: "Approve mandate" }).click();
await cara.page.getByText("Mandate approved.").waitFor({ timeout: 300000 });
// The mandate is read back from testnet, which can lag a moment behind the approval.
let listed = [];
for (let i = 0; i < 30 && !listed.length; i++) {
  listed = (await tool(token, "list_mandates")).value ?? [];
  if (!listed.length) await new Promise((resolve) => setTimeout(resolve, 2000));
}
const mandate = listed[0]?.mandate;
ok("the assistant sees the mandate the owner approved", mandate !== undefined, JSON.stringify(listed).slice(0, 80));
const history = (await tool(token, "list_services")).value.find((s) => s.url.endsWith("/chainlens/history")).url;
const refused = await tool(token, "pay", { mandate, url: history });
ok("the assistant is refused for being over the per-payment maximum, and gets an approval link", refused.value?.paid === false && /\/approve\//.test(refused.value?.approvalRequested ?? ""), refused.value?.reason);

// The phone: no session, but the same passkey (synced). Open the link.
await cara.context.clearCookies();
await cara.page.goto(refused.value.approvalRequested, { waitUntil: "domcontentloaded" });
await cara.page.getByText("Sign in to see this request").waitFor({ timeout: 240000 }).catch(async (error) => {
  await cara.page.screenshot({ path: S + "/approve-link-failed.png" });
  console.log("approval link at", cara.page.url(), "shows:", (await text(cara)).slice(0, 300).replace(/\n/g, " | "));
  throw error;
});
ok("the link asks the person to sign in with their passkey", true);
await cara.page.screenshot({ path: S + "/approve-signin.png" });
await cara.page.getByRole("button", { name: "Sign in with a passkey" }).click();
await cara.page.locator("button.thumb").waitFor({ timeout: 300000 });
ok("after signing in, the request is theirs to approve", (await text(cara)).includes("Cara's assistant wants to pay Chainlens"));
await cara.page.screenshot({ path: S + "/approve-request.png" });
await cara.page.locator("button.thumb").press("Enter");
await cara.page.getByText("Approved once").waitFor({ timeout: 300000 });
ok("sliding to approve asks for the passkey and approves it once, on-chain", true);
const paid = await tool(token, "pay", { mandate, url: history });
ok("the assistant then pays the $2.40 it was refused", paid.value?.paid === true, paid.value?.receipt);

// A stranger opening the link sees nothing of it.
const stranger = await person();
await stranger.plug();
await stranger.page.goto(refused.value.approvalRequested, { waitUntil: "domcontentloaded" });
await stranger.page.getByText("Sign in to see this request").waitFor({ timeout: 240000 });
ok("someone else opening the link only sees a sign-in", !(await text(stranger)).includes("Chainlens"));

console.log(errors.length ? "browser errors: " + errors.join(" | ") : "no browser errors");
await browser.close();
process.exit(failed ? 1 : 0);
