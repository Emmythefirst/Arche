// Mandates an assistant proposes wait under Approvals (and in the badge, the bell and Home), and the decision is kept.
// (The runner starts the server it needs; see run.mjs.)
import { B, S, chromium, exe } from "./lib.mjs";
import { createHash, randomBytes } from "node:crypto";
const CALLBACK = "http://localhost:5555/callback";

let failed = 0;
const ok = (label, good, detail = "") => { console.log(good ? "ok  " : "FAIL", label, detail); if (!good) failed++; };

const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(240000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/^https?:\/\/localhost:5555\//, (route) => route.fulfill({ status: 200, body: "callback" }));
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });

async function connect(name) {
  const registered = await (await fetch(B + "/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: name, redirect_uris: [CALLBACK] }) })).json();
  const verifier = randomBytes(32).toString("base64url");
  const params = new URLSearchParams({ response_type: "code", client_id: registered.client_id, redirect_uri: CALLBACK, state: "s1", code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", scope: "mandates", resource: B + "/mcp" });
  await page.goto(B + "/oauth/authorize?" + params, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /^Allow/ }).click();
  await page.waitForURL((url) => url.searchParams.has("code"));
  const code = new URL(page.url()).searchParams.get("code");
  const token = await (await fetch(B + "/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", client_id: registered.client_id, code, redirect_uri: CALLBACK, code_verifier: verifier, resource: B + "/mcp" }) })).json();
  return token.access_token;
}
async function call(token, name, args = {}) {
  const reply = await fetch(B + "/mcp", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
  const text = await reply.text();
  const line = text.split("\n").find((l) => l.startsWith("data: "));
  const data = line ? JSON.parse(line.slice(6)) : JSON.parse(text);
  return { text: data.result?.content?.[0]?.text ?? JSON.stringify(data.error ?? data), isError: !!data.result?.isError };
}
const badge = async () => (await page.locator(".pn", { hasText: "Approvals" }).locator(".pn-n").allInnerTexts())[0] ?? "";
const bellCount = async () => (await page.locator(".bell-n").allInnerTexts())[0] ?? "";

await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Create your account" }).click();
await page.getByRole("button", { name: "Profile and more" }).waitFor();
await page.waitForTimeout(2500);

const claude = await connect("Claude");
const first = await call(claude, "propose_mandate", { task: "Get uptime signals", budget: "1", max_per_payment: "0.5", hours: 24, services: ["Signalboard API"] });
const second = await call(claude, "propose_mandate", { task: "Daily headlines", budget: "1", max_per_payment: "0.2", hours: 168, renews_daily: true, services: ["Plainwire News"] });
ok("the assistant proposed two mandates", !first.isError && !second.isError && /Daily headlines/.test(second.text) || /proposed/.test(second.text), second.text.slice(0, 90).replace(/\n/g, " "));

await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Profile and more" }).waitFor();
await page.waitForTimeout(3500);
ok("the Approvals tab shows a 2", (await badge()) === "2", await badge());
ok("the bell counts them", (await bellCount()) === "2", await bellCount());
ok("Home says two mandates are waiting", (await page.getByText("2 mandates are waiting for you").count()) === 1);
await page.screenshot({ path: S + "/drafts-home.png", clip: { x: 200, y: 80, width: 900, height: 700 } });
await page.locator('button[aria-label="Notifications"], .bell-wrap button').first().click();
const bellItems = await page.locator(".bellp .bn").allInnerTexts();
ok("the bell lists both, as mandates to approve", bellItems.length === 2 && bellItems.every((t) => /Mandate to approve/.test(t)), bellItems.map((t) => t.replace(/\n/g, " / ")).join(" | ").slice(0, 160));
await page.keyboard.press("Escape");
await page.mouse.click(5, 5);

await page.locator(".pn", { hasText: "Approvals" }).click();
await page.getByText("Mandates waiting for you").waitFor();
ok("Approvals lists both under 'Mandates waiting for you'", (await page.locator("button", { hasText: "Approve mandate" }).count()) === 2);
ok("and is not an empty page", (await page.getByText("Nothing is waiting on you").count()) === 0);
const text = await page.locator("body").innerText();
ok("the renewing one says what it can add up to", /up to \$1\.00 in any 24 hours/i.test(text) && /up to \$7\.00 in all/i.test(text));
await page.screenshot({ path: S + "/drafts-approvals.png", fullPage: true });

// Reject one.
await page.locator(".card", { hasText: "Daily headlines" }).getByRole("button", { name: "Reject" }).click();
await page.getByText("Rejected").first().waitFor();
await page.waitForTimeout(3500);
ok("the badge drops to 1", (await badge()) === "1", await badge());
let earlier = await page.locator("body").innerText();
ok("the rejected draft is kept under Earlier decisions", /Mandate: Daily headlines/.test(earlier) && /Rejected\. Proposed/.test(earlier));

// Approve the other: a real mandate is made, with the passkey.
await page.locator(".card", { hasText: "Get uptime signals" }).getByRole("button", { name: "Approve mandate" }).click();
await page.locator(".pass, .bp").first().waitFor({ timeout: 300000 });
await page.waitForTimeout(3000);
ok("approving shows the new mandate", (await page.locator(".bp-name", { hasText: "Get uptime signals" }).count()) >= 1);
ok("nothing is left waiting: no badge, no bell count", (await badge()) === "" && (await bellCount()) === "", `${await badge()} / ${await bellCount()}`);
await page.locator(".pn", { hasText: "Approvals" }).click();
await page.getByText("Earlier decisions").waitFor();
await page.waitForTimeout(1500);
earlier = await page.locator("body").innerText();
ok("both decisions are listed, approved and rejected", /Mandate: Get uptime signals/.test(earlier) && /Approved\. Proposed/.test(earlier) && /Mandate: Daily headlines/.test(earlier) && /Rejected\. Proposed/.test(earlier));
ok("the empty message returns", (await page.getByText("Nothing is waiting on you").count()) === 1);
await page.screenshot({ path: S + "/drafts-after.png", fullPage: true });

ok("no page errors", errors.length === 0, errors.join(" / "));
console.log(failed ? `${failed} FAILED` : "all ok");
await browser.close();
process.exit(failed ? 1 : 0);
