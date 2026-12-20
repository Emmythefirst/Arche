import "server-only";
/**
 * The live demo: the scripted agent doing its task while the owner watches.
 * Every step is a real payment or refusal on testnet.
 *
 * It runs on the app's own account and on any account made with a passkey, each with its own agent key and its own
 * run. A person approves the demo mandate like any other before it starts: this file never signs as an owner for them.
 */
import { createMandate, keyFromEnv, toStroops, topUp, usdcHeld } from "@arche/core";
import type { Deployment, PaymentResult } from "@arche/core";
import { DEMO_MANDATE, STORY } from "@arche/agent/story";
import { PRODUCTS, SHOPS } from "@arche/agent/shops";
import { usd } from "@arche/backend/format";
import { readOverview } from "@arche/backend/overview";
import type { MandateView } from "@arche/backend/overview";
import { purchase } from "@arche/backend/purchase";
import type { LiveInfo } from "@/lib/snapshot";
import { sponsorKey } from "./accounts";
import { demoAgent, demoModeAvailable, isOwnAccount, registry, store } from "./context";
import { testShops } from "./shops";

const PAUSE_BETWEEN_STEPS = 1_500;
/** Payments are sent one facilitator at a time, so only a few people's demos run at once. */
const MOST_AT_ONCE = 3;

/** What the payments the story expects to make add up to, in dollars. */
export const DEMO_COST =
  Math.round(
    STORY.filter((step) => step.expect === "paid").reduce((sum, step) => {
      const product = Object.values(PRODUCTS).find((entry) => entry.path === step.path)!;
      return sum + Number(product.price.replace("$", ""));
    }, 0) * 100,
  ) / 100;

/** A reason the demo cannot start that the person can do something about. */
export class CannotStart extends Error {}

interface Run {
  running: boolean;
  step: number;
  message: string;
}

const shared = globalThis as unknown as { archeLiveRuns?: Map<string, Run> };
const runs = (shared.archeLiveRuns ??= new Map());

const runOf = (account: string): Run => {
  let run = runs.get(account);
  if (!run) runs.set(account, (run = { running: false, step: 0, message: "" }));
  return run;
};

export function liveInfo(account: string): Omit<LiveInfo, "agent" | "setup"> {
  const run = runs.get(account) ?? { running: false, step: 0, message: "" };
  return { ...run, total: STORY.length, cost: DEMO_COST };
}

/** The demo mandate that is running, if one is. */
export const runningDemoMandate = (mandates: MandateView[], agent: string): MandateView | undefined =>
  mandates.find(
    (view) =>
      view.status === "active" &&
      view.rule.kind === "mandate" &&
      view.rule.task === DEMO_MANDATE.task &&
      view.rule.terms?.agent === agent,
  );

/** The services the demo mandate lists. */
function demoRecipients(): string[] {
  const listed = [...registry().values()];
  return DEMO_MANDATE.shops.map((id) => {
    const name = SHOPS.find((shop) => shop.id === id)!.name;
    const merchant = listed.find((entry) => entry.name === name);
    if (!merchant) throw new CannotStart("The service list is missing entries. Run `pnpm setup:testnet`.");
    return merchant.address;
  });
}

/** The demo mandate as the parameters of an ordinary create-mandate action, for a person to approve. */
export const demoMandateParams = (agent: string): Record<string, unknown> => ({
  task: DEMO_MANDATE.task,
  agent,
  budget: DEMO_MANDATE.budget,
  maxPayment: DEMO_MANDATE.maxPayment,
  durationLedgers: DEMO_MANDATE.durationLedgers,
  recipients: demoRecipients(),
});

/** Signs the demo mandate for the app's own account, which demo mode may do. */
async function createForOwnAccount(current: Deployment, run: Run): Promise<number> {
  const agent = keyFromEnv("AGENT_SECRET");
  run.message = "Atlas needs a mandate. Signing one for it on testnet…";
  const recipients = demoRecipients();
  const terms = {
    name: "research-depin",
    agentPublicKey: agent.rawPublicKey(),
    budget: toStroops(DEMO_MANDATE.budget),
    maxPayment: toStroops(DEMO_MANDATE.maxPayment),
    recipients,
    durationLedgers: DEMO_MANDATE.durationLedgers,
  };
  const created = await createMandate(current, terms, keyFromEnv("OWNER_SECRET"));
  store().recordRule({
    account: current.contracts.account.id,
    ruleId: created.ruleId,
    kind: "mandate",
    name: terms.name,
    task: DEMO_MANDATE.task,
    parentRuleId: null,
    createdTx: created.tx,
    createdAt: new Date().toISOString(),
    terms: {
      agent: agent.publicKey(),
      budget: String(terms.budget),
      maxPayment: String(terms.maxPayment),
      recipients,
      validUntil: created.validUntil,
    },
  });
  return created.ruleId;
}

const nameOf = (address: string) => registry().get(address)?.name ?? "an unrecognized seller";

function describe(result: PaymentResult): string {
  if (result.status === "paid") return `Paid ${nameOf(result.quote.recipient)} ${usd(result.quote.amount)}`;
  if (result.status === "blocked") return `Refused: ${result.reason}`;
  return result.status === "failed" ? `Failed: ${result.reason}` : "Nothing to pay";
}

async function work(current: Deployment, run: Run): Promise<void> {
  const account = current.contracts.account.id;
  const own = isOwnAccount(account);
  const agent = demoAgent(account)!;
  const { mandates } = await readOverview(current, store());
  let ruleId = runningDemoMandate(mandates, agent.publicKey())?.rule.ruleId;
  if (ruleId === undefined) {
    if (!own || !demoModeAvailable(current)) {
      throw new CannotStart(`Create a mandate named “${DEMO_MANDATE.task}” first: its owner has to approve it.`);
    }
    ruleId = await createForOwnAccount(current, run);
  }
  if (own && demoModeAvailable(current)) await topUp(current, keyFromEnv("OWNER_SECRET"), toStroops("6"));
  const shops = await testShops(current);
  // A person's demo agent only signs: the sponsor's account is what its payments are simulated from.
  const feeSource = own ? undefined : sponsorKey();

  while (run.running && run.step < STORY.length) {
    const step = STORY[run.step]!;
    run.message = step.ask;
    const result = await purchase({ deployment: current, store: store(), agent, feeSource, url: shops.url + step.path, ruleId });
    run.message = describe(result);

    // A stop by the owner is not the story's own refusal: the step is tried again.
    const stopped = result.status === "blocked" && (result.code === 5001 || result.code === 5002);
    if (stopped) break;
    run.step++;
    await new Promise((resolve) => setTimeout(resolve, PAUSE_BETWEEN_STEPS));
  }
  if (run.step >= STORY.length) run.message = "Demo finished.";
}

export async function startLive(current: Deployment): Promise<void> {
  const account = current.contracts.account.id;
  const run = runOf(account);
  if (run.running) return;
  if (!demoAgent(account)) throw new CannotStart("The demo agent is not set up on this server.");
  if ([...runs.values()].filter((other) => other.running).length >= MOST_AT_ONCE) {
    throw new CannotStart("The demo agent is busy with other people. Try again in a minute.");
  }
  if (run.step >= STORY.length) run.step = 0;
  // Claimed before anything is awaited, so two clicks cannot start two runs.
  run.running = true;
  run.message = "Atlas is getting ready…";
  try {
    // A person's account is refused here, before anything runs, if it is not ready.
    if (!isOwnAccount(account)) {
      const { mandates } = await readOverview(current, store());
      if (!runningDemoMandate(mandates, demoAgent(account)!.publicKey())) {
        throw new CannotStart(`Create a mandate named “${DEMO_MANDATE.task}” first: its owner has to approve it.`);
      }
      const sponsor = sponsorKey();
      if (run.step === 0 && sponsor && (await usdcHeld(current, account, sponsor.publicKey())) < toStroops(String(DEMO_COST))) {
        throw new CannotStart(`The demo pays $${DEMO_COST.toFixed(2)} of test money. Add some under Money, then try again.`);
      }
    }
  } catch (error) {
    run.running = false;
    run.message = "";
    throw error;
  }
  void work(current, run)
    .catch((error: unknown) => {
      console.error(error);
      run.message = error instanceof Error ? error.message : "The demo stopped on an error.";
    })
    .finally(() => {
      run.running = false;
    });
}

export function stopLive(account: string): void {
  const run = runs.get(account);
  if (!run) return;
  run.running = false;
  run.message = "Paused.";
}

export function resetLive(account: string): void {
  const run = runs.get(account);
  if (!run || run.running) return;
  run.step = 0;
  run.message = "";
}
