// The whole passkey flow in a real browser with a virtual authenticator (a built-in test device).
import { B, S, chromium, exe } from "./lib.mjs";


let failed = 0;
function ok(label, good, detail = "") {
  console.log(good ? "ok  " : "FAIL", label, detail);
  if (!good) failed++;
}

const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(240000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

// A phone-like device that checks the person (a fingerprint) and always passes.
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
  options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
});

const state = async () => (await fetch(B + "/api/state", { headers: { cookie: await cookie() } })).json();
async function cookie() {
  return (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");
}
const text = () => page.locator("body").innerText();

await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: /^Create (your )?account( with a passkey)?$/ }).waitFor({ timeout: 120000 });
ok("a visitor is offered a passkey account, not demo mode", (await page.getByText("Demo mode signs for you.").count()) === 0);
await page.screenshot({ path: S + "/passkey-start.png" });

// Create the account
await page.getByRole("button", { name: /^Create (your )?account( with a passkey)?$/ }).click();
await page.getByText("Your account is ready").first().waitFor({ timeout: 300000 });
let me = await state();
ok("signed in as a passkey account", me.accountKind === "passkey", me.account);
ok("it is not the app's own account", me.account !== "CBKNHNQCKLYKTYV2BZTR6JZI2DNHR3SLNPU5WL4ZA7K5PZBZOKTTCYR4");
ok("it was given test USDC to start", me.balance > 0, "$" + me.balance);
ok("it has no agents or assistants yet", me.agents.length === 0 && Array.isArray(me.assistants) && me.assistants.length === 0 && me.demo === false);
await page.getByRole("button", { name: "Profile and more" }).waitFor({ timeout: 120000 });
ok("a new account is offered the scripted demo (demo-agent-ui runs it)", (await page.getByText("Watch Atlas work live").count()) > 0);
await page.getByRole("button", { name: "Profile and more" }).click();
ok("the profile menu says so", (await text()).includes("Signed in with your passkey."));
await page.keyboard.press("Escape");
const credentials = (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials;
ok("the device holds one passkey, made for this website", credentials.length === 1 && credentials[0].rpId === "localhost", credentials[0]?.rpId);
await page.screenshot({ path: S + "/passkey-account.png" });

// An owner action approved by the passkey: pause everything, then resume
await page.getByRole("button", { name: "Profile and more" }).click();
await page.getByRole("menuitem", { name: "Pause everything" }).click();
await page.getByRole("button", { name: /^Pause/ }).last().click().catch(() => {});
await page.getByText("Everything is paused").waitFor({ timeout: 300000 });
me = await state();
ok("the passkey paused the account on-chain", me.paused === true);
await page.getByRole("button", { name: /Resume/ }).first().click();
await page.getByText("Spending resumed").waitFor({ timeout: 300000 });
me = await state();
ok("and resumed it", me.paused === false);

// Staying signed in, signing out, signing back in
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
await page.getByRole("button", { name: "Profile and more" }).click();
{ const t = await text(); ok("a reload keeps the session", t.includes("Signed in with your passkey."), t.slice(0, 120).replace(/\n/g, " | ")); }
await page.keyboard.press("Escape");
const account = me.account;
await page.getByRole("button", { name: "Profile and more" }).click();
await page.getByRole("menuitem", { name: "Sign out" }).click();
await page.getByRole("button", { name: /already have one|^Sign in with (a|your) passkey$/ }).waitFor();
ok("signing out shows the sign-in choices again", true);
const out = await fetch(B + "/api/state");
ok("signed out, the account's data is refused", out.status === 401, "status " + out.status);
await page.getByRole("button", { name: /already have one|^Sign in with (a|your) passkey$/ }).click();
await page.getByRole("button", { name: "Profile and more" }).waitFor();
await page.waitForTimeout(2500);
me = await state();
ok("signing in with the passkey gets the same account back", me.accountKind === "passkey" && me.account === account);

// A stranger's request cannot act on this account
const stranger = await fetch(B + "/api/actions", {
  method: "POST",
  headers: { "content-type": "application/json", origin: B },
  body: JSON.stringify({ type: "pause", params: { paused: true }, signer: "passkey" }),
});
ok("someone without the session cannot start a passkey action", stranger.status === 401);
const wrongRun = await fetch(B + "/api/actions", {
  method: "POST",
  headers: { "content-type": "application/json", origin: B, cookie: await cookie() },
  body: JSON.stringify({ id: "not-a-run", assertion: {} }),
});
ok("a made-up approval id is refused", wrongRun.status >= 400);

// A device with no passkey cannot sign in
await cdp.send("WebAuthn.clearCredentials", { authenticatorId });
await page.getByRole("button", { name: "Profile and more" }).click();
await page.getByRole("menuitem", { name: "Sign out" }).click();
await page.getByRole("button", { name: /already have one|^Sign in with (a|your) passkey$/ }).click();
await page.waitForTimeout(3000);
ok("with no passkey on the device, sign-in fails in words", /cancelled|timed out|No passkey|not/i.test(await text()));

console.log(errors.length ? "browser errors: " + errors.join(" | ") : "no browser errors");
await browser.close();
process.exit(failed ? 1 : 0);
