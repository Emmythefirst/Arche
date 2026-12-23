// The whole sign-in story in a real browser with a virtual authenticator. Starts and restarts its own server on :3300.
// New accounts get no test money here (the daily budget is set below one gift), so the sponsor is not drawn down.
import { join } from "node:path";
import { B, S, chromium, dataDir, exe, startApp } from "./lib.mjs";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

let failed = 0;
const ok = (label, good, detail = "") => {
  console.log(good ? "ok  " : "FAIL", label, detail);
  if (!good) failed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let server;
const start = async () => (server = await startApp({ ARCHE_FAUCET_DAILY: "1" }));
const stop = () => server.stop();

await start();
const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
page.setDefaultTimeout(240000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", {
  options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
});
const sessionOf = async () => (await context.cookies()).find((c) => c.name === "arche_session");
const signedInHome = () => page.getByRole("button", { name: "Profile and more" });
/** The welcome screen's account buttons, top first. */
const choices = async () => (await page.getByRole("button", { name: /account|sign in|Sign in/ }).allInnerTexts()).join(" / ");
const days = (cookie) => (cookie.expires - Date.now() / 1000) / 86400;

try {
  await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Create your account" }).waitFor();
  ok("a newcomer is offered a new account first", (await choices()).startsWith("Create your account"), await choices());
  await page.getByRole("button", { name: "Create your account" }).click();
  await signedInHome().waitFor();
  const first = await sessionOf();
  ok("the sign-in cookie lasts seven days", Math.abs(days(first) - 7) < 0.02, days(first).toFixed(2) + " days");

  // Back to the landing page, then in again: no sign-in page on the way.
  await page.goto(B + "/", { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: "Open the app" }).first().click();
  let welcomed = false;
  for (let i = 0; i < 120 && !(await signedInHome().count()); i++) {
    welcomed ||= (await page.getByRole("button", { name: /Create (your|a new) account/ }).count()) > 0;
    await sleep(250);
  }
  ok("Open the app goes straight in, with no sign-in page on the way", !welcomed && (await signedInHome().count()) === 1);

  // An update restarts the server.
  await stop();
  await start();
  await page.reload({ waitUntil: "domcontentloaded" });
  await signedInHome().waitFor();
  ok("still signed in after the server restarts", true);

  // The session ends while the app is open.
  const db = new DatabaseSync(join(dataDir(), "arche.db"));
  const hash = createHash("sha256").update((await sessionOf()).value).digest("base64url");
  const changed = db.prepare("UPDATE sessions SET expiresAt = ? WHERE hash = ?").run(Date.now() - 1000, hash).changes;
  db.close();
  await page.getByRole("button", { name: /Sign in with your passkey/ }).waitFor({ timeout: 30000 });
  ok("an ended session goes straight to sign-in", Number(changed) === 1 && (await signedInHome().count()) === 0);
  ok("and says why", (await page.getByText("You have been signed out").count()) === 1);
  ok("sign in comes first for someone who has been here", (await choices()).startsWith("Sign in with your passkey / Create a new account"), await choices());
  await page.screenshot({ path: S + "/signin-ended.png" });
  await page.getByRole("button", { name: "Sign in with your passkey" }).click();
  await signedInHome().waitFor();
  ok("one passkey confirmation gets back in", true);

  // Signing out on purpose needs no explanation.
  await signedInHome().click();
  await page.getByRole("menuitem", { name: /Sign out/ }).click();
  await page.getByRole("button", { name: "Sign in with your passkey" }).waitFor();
  await sleep(4000);
  ok("signing out shows the welcome without a signed-out warning", (await page.getByText("You have been signed out").count()) === 0);
  await page.getByRole("button", { name: "Sign in with your passkey" }).click();
  await signedInHome().waitFor();

  // Deleting the account (it holds nothing).
  await page.goto(B + "/app/settings", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel("Type delete to confirm").fill("delete");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByRole("button", { name: "Create your account" }).waitFor();
  await sleep(4000);
  ok("after deleting, this browser is a newcomer's again, with no warning", (await choices()).startsWith("Create your account") && (await page.getByText("You have been signed out").count()) === 0, await choices());
  ok("no page errors", errors.length === 0, errors.join(" / "));
} finally {
  await browser.close();
  await stop();
}
console.log(failed ? `${failed} FAILED` : "all ok");
process.exit(failed ? 1 : 0);
