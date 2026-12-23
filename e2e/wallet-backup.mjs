// A wallet as another owner of a passkey account, and no dashboard flash before the welcome.
import { B, S, chromium, exe, env } from "./lib.mjs";

import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
const PASSPHRASE = "Test SDF Network ; September 2015";

// Two funded testnet keys from .env stand in for Stellar wallets. Their secrets are never printed.
const wallet = Keypair.fromSecret(env.AGENT_SECRET);
const bystander = Keypair.fromSecret(env.MERCHANT_SECRET);

let failed = 0;
function ok(label, good, detail = "") {
  console.log(good ? "ok  " : "FAIL", label, detail);
  if (!good) failed++;
}

/** What a wallet does: signs a challenge, signs each transaction. Returns the session cookie. */
async function signIn(key) {
  const challenge = await (await fetch(`${B}/api/session?address=${key.publicKey()}`)).json();
  const tx = TransactionBuilder.fromXdr(challenge.challenge, PASSPHRASE);
  tx.sign(key);
  const reply = await fetch(B + "/api/session", {
    method: "POST", headers: { "content-type": "application/json", origin: B },
    body: JSON.stringify({ signedXdr: tx.toXDR(), address: key.publicKey() }),
  });
  const cookie = (reply.headers.get("set-cookie") ?? "").split(";")[0];
  return { status: reply.status, cookie, body: await reply.json().catch(() => ({})) };
}
async function walletAction(key, cookie, type, params) {
  const post = (body) => fetch(B + "/api/actions", { method: "POST", headers: { "content-type": "application/json", origin: B, cookie }, body: JSON.stringify(body) });
  let reply = await post({ type, params, signer: key.publicKey() });
  let body = await reply.json();
  while (reply.ok && !body.done) {
    const tx = TransactionBuilder.fromXdr(body.xdr, PASSPHRASE);
    tx.sign(key);
    reply = await post({ id: body.id, signedXdr: tx.toXDR() });
    body = await reply.json();
  }
  return { status: reply.status, body };
}
const stateOf = async (cookie) => (await fetch(B + "/api/state", { headers: { cookie } })).json();

const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(300000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
// Everything the page ever shows, from the first paint on.
await context.addInitScript(() => {
  window.__seen = [];
  const note = () => window.__seen.push(document.body?.innerText ?? "");
  new MutationObserver(note).observe(document, { childList: true, subtree: true, characterData: true });
});
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
const pageCookie = async () => (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");

// ===== No flash: a first-time visitor sees the welcome, never the dashboard
await page.goto(B + "/app", { waitUntil: "commit" });
await page.getByRole("button", { name: "Create your account" }).waitFor({ timeout: 120000 });
const seen = await page.evaluate(() => window.__seen);
ok("the welcome screen came up", seen.some((text) => text.includes("Money authorized for a purpose.")));
ok("the dashboard was never drawn before it", !seen.some((text) => /Mandates|Activity|Dry run/.test(text)), seen.length + " paints");

// ===== A passkey account
await page.getByRole("button", { name: "Create your account" }).click();
await page.getByRole("button", { name: "Profile and more" }).waitFor({ timeout: 300000 });
const mine = await stateOf(await pageCookie());
ok("a passkey account", mine.accountKind === "passkey" && mine.signers.length === 1, mine.account.slice(0, 8));
const accountId = mine.account;

// The passkey approves adding the wallet, through the page the way the app does it.
const added = await page.evaluate(async (address) => {
  const decode = (t) => Uint8Array.from(atob(t.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(t.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
  const encode = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const post = async (body) => (await fetch("/api/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
  let reply = await post({ type: "add-wallet-backup", params: { address, label: "My Varial" }, signer: "passkey" });
  while (reply && reply.needs === "passkey") {
    const credential = await navigator.credentials.get({ publicKey: { challenge: decode(reply.digest), rpId: reply.rpId, allowCredentials: [{ type: "public-key", id: decode(reply.credentialId) }], userVerification: "required" } });
    reply = await post({ id: reply.id, assertion: { authenticatorData: encode(credential.response.authenticatorData), clientDataJSON: encode(credential.response.clientDataJSON), signature: encode(credential.response.signature) } });
  }
  return reply;
}, wallet.publicKey());
ok("the passkey added the wallet as an owner", added.done === true, JSON.stringify(added).slice(0, 80));
const withWallet = await stateOf(await pageCookie());
ok("the Security screen's data lists both owners", withWallet.signers.length === 2 && withWallet.signers.some((s) => s.kind === "wallet" && s.address === wallet.publicKey()));

await page.goto(B + "/app/security", { waitUntil: "domcontentloaded" });
await page.getByText("My Varial").waitFor({ timeout: 120000 });
ok("the screen names it a Stellar wallet", (await page.locator("body").innerText()).includes("Stellar wallet " + wallet.publicKey().slice(0, 4)));
ok("and offers to add another", (await page.getByRole("button", { name: "Add my Stellar wallet" }).count()) === 1);
await page.screenshot({ path: S + "/security-wallet.png" });

// ===== The wallet signs in on its own, to the same account
const session = await signIn(wallet);
ok("the wallet signs in to the passkey account", session.status === 200 && session.body.account === accountId);
const asWallet = await stateOf(session.cookie);
ok("the page then shows that account, signed with the wallet", asWallet.account === accountId && asWallet.signingWith === "wallet" && asWallet.accountKind === "passkey");

// ...and acts as an owner: signs the transaction itself, on its own rule.
const paused = await walletAction(wallet, session.cookie, "pause", { paused: true });
ok("the wallet paused the account on-chain", paused.status === 200 && paused.body.done === true && (await stateOf(session.cookie)).paused === true, JSON.stringify(paused.body).slice(0, 60));
const resumed = await walletAction(wallet, session.cookie, "pause", { paused: false });
ok("and resumed it", resumed.body.done === true && (await stateOf(session.cookie)).paused === false);

// ===== What the wallet may not do
const other = await signIn(bystander);
ok("another wallet cannot sign in to it", other.status === 403);
const wrongWallet = await fetch(B + "/api/actions", { method: "POST", headers: { "content-type": "application/json", origin: B, cookie: session.cookie }, body: JSON.stringify({ type: "pause", params: { paused: true }, signer: bystander.publicKey() }) });
ok("a request naming another wallet is refused", wrongWallet.status === 403);
const asPasskey = await fetch(B + "/api/actions", { method: "POST", headers: { "content-type": "application/json", origin: B, cookie: session.cookie }, body: JSON.stringify({ type: "pause", params: { paused: true }, signer: "passkey" }) });
ok("a wallet session cannot pretend to be a passkey", asPasskey.status === 403);
const self = (await stateOf(session.cookie)).signers.find((s) => s.kind === "wallet").credentialId;
const removeSelf = await walletAction(wallet, session.cookie, "remove-signer", { credentialId: self });
ok("the wallet cannot remove itself", removeSelf.status === 400);
const twice = await walletAction(wallet, session.cookie, "add-wallet-backup", { address: wallet.publicKey() });
ok("the same wallet cannot be added twice", twice.status === 400);

// ===== The wallet removes the lost passkey; the account is the wallet's alone.
const passkeyRow = (await stateOf(session.cookie)).signers.find((s) => s.kind === "passkey");
const removed = await walletAction(wallet, session.cookie, "remove-signer", { credentialId: passkeyRow.credentialId });
ok("the wallet removed the lost passkey", removed.body.done === true && (await stateOf(session.cookie)).signers.length === 1);
const lastOne = await walletAction(wallet, session.cookie, "remove-signer", { credentialId: self });
ok("and the last owner cannot be removed", lastOne.status === 400);
const stillActs = await walletAction(wallet, session.cookie, "pause", { paused: true });
await walletAction(wallet, session.cookie, "pause", { paused: false });
ok("the wallet alone still runs the account", stillActs.body.done === true);

// The removed passkey can no longer approve anything.
await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
const lost = await page.evaluate(async () => (await fetch("/api/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "pause", params: { paused: true }, signer: "passkey" }) })).status);
ok("the removed passkey's session can no longer act", lost >= 400, "status " + lost);

console.log(errors.length ? "browser errors: " + errors.join(" | ") : "no browser errors");
await browser.close();
process.exit(failed ? 1 : 0);
