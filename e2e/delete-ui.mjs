// Deleting an account: refused while it holds money, refused without the word, then done; the old passkey no longer gets in.
import { B, S, chromium, exe, env } from "./lib.mjs";
import { Keypair } from "@stellar/stellar-sdk";
const merchant = Keypair.fromSecret(env.MERCHANT_SECRET).publicKey();
let failed = 0;
const ok = (label, good, detail = "") => { console.log(good ? "ok  " : "FAIL", label, detail); if (!good) failed++; };
const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(300000);
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
const cookie = async () => (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");
const state = async () => fetch(B + "/api/state", { headers: { cookie: await cookie() } });
const del = async (confirm) => { const r = await fetch(B + "/api/actions", { method: "POST", headers: { "content-type": "application/json", origin: B, cookie: await cookie() }, body: JSON.stringify({ type: "delete-account", params: { confirm }, signer: "passkey" }) }); return { status: r.status, body: await r.json() }; };

await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Create your account" }).click();
await page.getByRole("button", { name: "Profile and more" }).waitFor();
const mine = await (await state()).json();
ok("a passkey account that holds money", mine.accountKind === "passkey" && mine.balance > 0, "$" + mine.balance);

// The dialog on Settings says to send the money out first.
await page.goto(B + "/app/settings", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Delete account" }).click();
await page.getByText(/still holds/).waitFor();
ok("the dialog asks to send the money out first", true);
ok("the server refuses too", (await del("delete")).status === 409);
await page.getByRole("button", { name: "Close" }).click();

// Send everything out.
await page.goto(B + "/app/money", { waitUntil: "domcontentloaded" });
await page.getByLabel("Address to send to").fill(merchant);
await page.getByRole("button", { name: "All of it" }).click();
await page.getByRole("button", { name: "Review and send" }).click();
await page.getByRole("button", { name: "Confirm and send" }).click();
await page.getByText("Sent out").waitFor();
await page.waitForTimeout(3000);
ok("the account is empty", (await (await state()).json()).balance === 0);

// Now the word is needed.
ok("the server wants the word", (await del("nope")).status === 400);
await page.goto(B + "/app/settings", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Delete account" }).click();
const button = page.getByRole("button", { name: "Delete my account" });
ok("the button waits for the word", await button.isDisabled());
await page.getByLabel("Type delete to confirm").fill("delete");
await button.click();
await page.getByRole("button", { name: "Create your account" }).waitFor();
ok("deleting returns to the welcome", true);
ok("the account's data is refused afterwards", (await state()).status === 401);

// The passkey on the device no longer finds an account.
await page.getByRole("button", { name: /already have one|^Sign in with your passkey$/ }).click();
await page.waitForTimeout(4000);
ok("signing in with the old passkey finds nothing", (await page.getByRole("button", { name: "Profile and more" }).count()) === 0);
await browser.close();
process.exit(failed ? 1 : 0);
