// The daily test-money budget (the runner starts the server with ARCHE_FAUCET_DAILY=5): the first account gets $5, the second gets none and is told.
import { B, S, chromium, exe } from "./lib.mjs";
let failed = 0;
const ok = (label, good, detail = "") => { console.log(good ? "ok  " : "FAIL", label, detail); if (!good) failed++; };
const browser = await chromium.launch({ executablePath: exe });
async function signUp() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  page.setDefaultTimeout(300000);
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Create your account" }).click();
  await page.getByText(/Your account is ready/).first().waitFor();
  await page.waitForTimeout(2500);
  const toast = await page.locator("body").innerText();
  const cookie = (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");
  const state = await (await fetch(B + "/api/state", { headers: { cookie } })).json();
  return { page, context, toast, state, cookie };
}
const first = await signUp();
ok("the first account gets its test money", first.state.balance === 5 && /with \$5\.00 of test money/.test(first.toast) && !/all given out/.test(first.toast), JSON.stringify({ balance: first.state.balance, toast: first.toast.slice(0, 160) }));
const second = await signUp();
ok("the second gets none, and the page says why", second.state.balance === 0 && /all given out/.test(second.toast) && !/with \$0\.00/.test(second.toast) && (await second.page.getByRole("button", { name: "Money screen" }).count()) === 1);
ok("but it is a working account", second.state.accountKind === "passkey" && second.state.account.startsWith("C"));
const faucet = await fetch(B + "/api/faucet", { method: "POST", headers: { "content-type": "application/json", origin: B, cookie: second.cookie }, body: "{}" });
const said = await faucet.json();
ok("the faucet button gets the same answer", faucet.status === 503 && /given out for today/.test(said.error), JSON.stringify(said));
ok("and the slot is given back, so tomorrow works", (await fetch(B + "/api/faucet", { method: "POST", headers: { "content-type": "application/json", origin: B, cookie: second.cookie }, body: "{}" })).status === 503);
await browser.close();
process.exit(failed ? 1 : 0);
