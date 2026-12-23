// The Money screen in a real browser: address, test money, sending out, the list, the refusals.
import { B, S, chromium, exe, env, jsQR } from "./lib.mjs";

import { Keypair } from "@stellar/stellar-sdk";
const merchant = Keypair.fromSecret(env.MERCHANT_SECRET).publicKey();

let failed = 0;
function ok(label, good, detail = "") {
  console.log(good ? "ok  " : "FAIL", label, detail);
  if (!good) failed++;
}

const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(300000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
const cookie = async () => (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");
// The public testnet sometimes drops a read: ask again before giving up.
const state = async () => {
  for (let i = 0; i < 8; i++) {
    const reply = await fetch(B + "/api/state", { headers: { cookie: await cookie() } });
    if (reply.ok) return reply.json();
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("the account state could not be read");
};

await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Create your account" }).click();
await page.getByRole("button", { name: "Profile and more" }).waitFor();
const mine = await state();
ok("a passkey account with starting money", mine.accountKind === "passkey" && mine.balance > 0, "$" + mine.balance);
const before = mine.balance;

// ===== The screen
await page.goto(B + "/app/money", { waitUntil: "domcontentloaded" });
await page.getByRole("heading", { name: "Add money & send out", exact: true }).waitFor();
const body = await page.locator("body").innerText();
await page.getByRole("button", { name: "Profile and more" }).click();
ok("the profile menu leads here", (await page.getByRole("menuitem", { name: /Add money or send out/ }).count()) === 1);
await page.keyboard.press("Escape");
ok("the account's short address is shown", body.includes(mine.account.slice(0, 4)) && body.includes(mine.account.slice(-4)));
ok("and the test money button is offered", (await page.getByRole("button", { name: "Get test money" }).count()) === 1);
// The Show QR window has the full address and a QR code that decodes (with an independent reader, jsQR) to it.
await page.getByRole("button", { name: "Show QR" }).click();
const receive = page.getByRole("dialog", { name: "Receive money" });
await receive.waitFor();
ok("the full address is in the window", (await receive.innerText()).includes(mine.account));
await page.addScriptTag({ path: jsQR });
const decoded = await page.evaluate(async () => {
  const svg = document.querySelector('svg[aria-label="QR code of the account address"]');
  if (!svg) return null;
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
  const img = new Image();
  img.src = url;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 400;
  const g = canvas.getContext("2d");
  g.drawImage(img, 0, 0, 400, 400);
  const data = g.getImageData(0, 0, 400, 400);
  return window.jsQR(data.data, 400, 400)?.data ?? "unreadable";
});
ok("the QR code decodes to the account address", decoded === mine.account, String(decoded).slice(0, 12));
await page.screenshot({ path: S + "/money.png", fullPage: true });
await receive.getByRole("button", { name: "Close" }).click();

// ===== Adding money: the faucet, once
const first = await page.evaluate(async () => { const r = await fetch("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }); return { status: r.status, body: await r.json() }; });
ok("the faucet gives test money", first.status === 200 && first.body.amount > 0, JSON.stringify(first.body));
const second = await page.evaluate(async () => (await fetch("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status);
ok("but only once a day", second === 429, "status " + second);
ok("the balance went up", (await state()).balance > before);
const afterFaucet = (await state()).balance;

// ===== Sending out: the form checks first
const to = page.getByLabel("Address to send to");
const amount = page.getByLabel("Amount to send");
const review = page.getByRole("button", { name: "Review and send" });
ok("nothing can be sent from an empty form", await review.isDisabled());
await to.fill("not an address");
ok("a bad address is explained", (await page.getByRole("status").innerText()).includes("does not look like a Stellar address"));
await to.fill(mine.account);
ok("its own address is refused", (await page.getByRole("status").innerText()).includes("own address"));
await to.fill(merchant);
await amount.fill("100000");
ok("more than the balance is explained", (await page.getByRole("status").innerText()).includes("less than that"));
ok("and cannot be reviewed", await review.isDisabled());
await amount.fill("0");
ok("zero is refused", await review.isDisabled());

// ===== Sending $1: review, confirm, passkey approves
await amount.fill("1");
await review.click();
ok("a confirmation names the amount and destination", (await page.locator("body").innerText()).includes("Send $1.00 to " + merchant.slice(0, 4)));
await page.getByRole("button", { name: "Cancel" }).click();
ok("it can be cancelled", (await page.getByRole("button", { name: "Confirm and send" }).count()) === 0);
await review.click();
await page.getByRole("button", { name: "Confirm and send" }).click();
await page.getByText("Sent.").first().waitFor();
await page.getByText("Sent out").waitFor();
const after = await state();
ok("the balance dropped by one dollar", Math.abs(afterFaucet - after.balance - 1) < 0.001, `${afterFaucet} -> ${after.balance}`);
ok("the send is listed with its destination", after.withdrawals.length === 1 && after.withdrawals[0].to === merchant && after.withdrawals[0].amount === 1);
ok("the page shows it, with a link", (await page.locator("a", { hasText: "View" }).first().getAttribute("href")).includes(after.withdrawals[0].txHash));
ok("the form is cleared", (await to.inputValue()) === "" && (await amount.inputValue()) === "");
ok("it is not counted as an agent payment in Activity", !(after.activity ?? after.receipts ?? []).some?.((a) => JSON.stringify(a).includes(after.withdrawals[0].txHash)));
await page.screenshot({ path: S + "/money-sent.png", fullPage: true });

// ===== "All of it" fills the balance, and a send of that to an address with no USDC setup is refused plainly.
const stranger = Keypair.random().publicKey();
await to.fill(stranger);
await page.getByRole("button", { name: "All of it" }).click();
ok("All of it fills the amount", Number.parseFloat(await amount.inputValue()) > 0);
await amount.fill("0.50");
await review.click();
await page.getByRole("button", { name: "Confirm and send" }).click();
const heard = new Set();
for (let i = 0; i < 24; i++) { for (const line of (await page.locator("body").innerText()).split("\n")) heard.add(line); await page.waitForTimeout(500); }
const refused = await page.locator("body").innerText();
const unchanged = await state();
ok("an address that cannot hold USDC is refused and nothing moves", unchanged.withdrawals.length === 1 && Math.abs(unchanged.balance - after.balance) < 0.001);
console.log("   page lines:", [...heard].filter((l) => /could|cannot|can’t|refus|fail|trust|sent|error|went wrong/i.test(l)).join(" / "));

// ===== Someone not signed in can neither read nor send
const anon = await fetch(B + "/api/faucet", { method: "POST", headers: { "content-type": "application/json", origin: B }, body: "{}" });
ok("the faucet needs a signed-in passkey account", anon.status === 401 || anon.status === 403, "status " + anon.status);
const anonSend = await fetch(B + "/api/actions", { method: "POST", headers: { "content-type": "application/json", origin: B }, body: JSON.stringify({ type: "withdraw", params: { to: merchant, amount: "1" }, signer: "passkey" }) });
ok("and so does sending", anonSend.status === 401 || anonSend.status === 403, "status " + anonSend.status);

console.log(errors.length ? "browser errors: " + errors.join(" | ") : "no browser errors");
await browser.close();
process.exit(failed ? 1 : 0);
