// A new passkey account runs the built-in demo, end to end on testnet, with a virtual authenticator.
// (The runner starts the server it needs; see run.mjs.)
import { B, S, chromium, exe } from "./lib.mjs";

let failed = 0;
const ok = (label, good, detail = "") => {
  console.log(good ? "ok  " : "FAIL", label, detail);
  if (!good) failed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(240000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const cdp = await context.newCDPSession(page);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", {
  options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
});
const cookie = async () => (await context.cookies()).map((c) => c.name + "=" + c.value).join("; ");
const state = async () => (await fetch(B + "/api/state", { headers: { cookie: await cookie() }, signal: AbortSignal.timeout(120000) })).json();
const live = async (command, headers = {}) =>
  fetch(B + "/api/live", { method: "POST", headers: { "content-type": "application/json", origin: B, ...headers }, body: JSON.stringify({ command }) });

ok("someone not signed in cannot start a demo", (await live("start")).status === 401);

await page.goto(B + "/app", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: /^Create (your )?account( with a passkey)?$/ }).click();
await page.getByText("Your account is ready").first().waitFor({ timeout: 300000 });
let me = await state();
ok("new passkey account with test money", me.accountKind === "passkey" && me.balance >= me.live.cost, `$${me.balance}, demo needs $${me.live.cost}`);
ok("it has a demo agent of its own and a mandate to approve", !!me.live.agent && !!me.live.setup && me.live.setup.agent === me.live.agent);
ok("nothing runs before the owner approves", me.mandates.length === 0 && me.live.step === 0);
const early = await live("start", { cookie: await cookie() });
ok("starting without the mandate spends nothing", (await (await sleep(4000), state())).receipts.length === 0, String(early.status));
await page.reload({ waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Watch Atlas work live" }).waitFor({ timeout: 120000 });
await page.screenshot({ path: S + "/demo-new.png", fullPage: true });

await page.getByRole("button", { name: "Watch Atlas work live" }).click();
const t0 = Date.now();
for (;;) {
  await sleep(5000);
  me = await state();
  if (me.live.total && me.live.step >= me.live.total && !me.live.running) break;
  if (Date.now() - t0 > 900000) break;
}
ok("the demo ran to the end", me.live.step === me.live.total, `step ${me.live.step}/${me.live.total}, ${Math.round((Date.now() - t0) / 1000)}s, "${me.live.message}"`);
const mandates = me.mandates.filter((m) => m.kind === "mandate");
ok("one mandate, for this account's demo agent", mandates.length === 1 && mandates[0].agent === me.live.agent, mandates[0]?.name);
ok("real payments inside it", Math.abs(mandates[0].spent - me.live.cost) < 0.001, `spent $${mandates[0].spent}`);
const paid = me.receipts.filter((r) => r.status === "paid").length;
const blocked = me.receipts.filter((r) => r.status === "blocked").length;
ok("receipts: six paid, two refused", paid === 6 && blocked === 2, `${paid} paid, ${blocked} blocked`);
ok("Atlas is now listed, by name", me.agents.some((a) => a.address === me.live.agent && a.name === "Atlas"));
ok("no second mandate is asked for", me.live.setup === null);
const waiting = me.requests.find((r) => r.state === "pending" && r.amount > 2);
ok("a refused payment is waiting for the owner", !!waiting, waiting ? `${waiting.service} $${waiting.amount}` : "");
await page.screenshot({ path: S + "/demo-done.png", fullPage: true });

if (waiting) {
  await page.goto(`${B}/approve/${waiting.id}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Approve payment|Slide/ }).first().focus();
  await page.keyboard.press("Enter");
  const t1 = Date.now();
  let after;
  for (;;) {
    await sleep(5000);
    after = (await state()).requests.find((r) => r.id === waiting.id);
    if (after?.txHash || Date.now() - t1 > 240000) break;
  }
  ok("approved with the passkey, and Atlas paid it", after?.state === "approved" && !!after.txHash, `${after?.state} ${after?.txHash?.slice(0, 8) ?? ""}`);
}
ok("no page errors", errors.length === 0, errors.join(" / "));
console.log(failed ? `${failed} FAILED` : "all ok");
await browser.close();
process.exit(failed ? 1 : 0);
