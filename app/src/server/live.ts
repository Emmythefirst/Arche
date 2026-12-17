import "server-only";
/**
 * The live demo: the scripted agent doing its task while the owner watches.
 * Every step is a real payment or refusal on testnet.
 */
import { createMandate, keyFromEnv, toStroops, topUp } from "@arche/core";
import type { Deployment, PaymentResult } from "@arche/core";
import { DEMO_MANDATE, STORY } from "@arche/agent/story";
import { SHOPS } from "@arche/agent/shops";
import { usd } from "@arche/backend/format";
import { readOverview } from "@arche/backend/overview";
import { purchase } from "@arche/backend/purchase";
import type { LiveInfo } from "@/lib/snapshot";
import { demoModeAvailable, registry, store } from "./context";
import { testShops } from "./shops";

const PAUSE_BETWEEN_STEPS = 1_500;

interface Run {
  running: boolean;
  step: number;
  message: string;
}

const shared = globalThis as unknown as { archeLive?: Run };
const run = (shared.archeLive ??= { running: false, step: 0, message: "" });

export function liveInfo(): LiveInfo {
  return { ...run, total: STORY.length };
}

/** The running mandate for the demo task, creating one in demo mode. */
async function demoMandate(current: Deployment): Promise<number> {
  const agent = keyFromEnv("AGENT_SECRET");
  const { mandates } = await readOverview(current, store());
  const running = mandates.find(
    (view) =>
      view.status === "active" &&
      view.rule.kind === "mandate" &&
      view.rule.task === DEMO_MANDATE.task &&
      view.rule.terms?.agent === agent.publicKey(),
  );
  if (running) return running.rule.ruleId;
  if (!demoModeAvailable(current)) {
    throw new Error(`Create a mandate named “${DEMO_MANDATE.task}” first: your wallet has to sign it.`);
  }

  run.message = "Atlas needs a mandate. Signing one for it on testnet…";
  const owner = keyFromEnv("OWNER_SECRET");
  const listed = [...registry().values()];
  const names = DEMO_MANDATE.shops.map((id) => SHOPS.find((shop) => shop.id === id)!.name);
  const recipients = names.map((name) => listed.find((merchant) => merchant.name === name)!.address);
  const terms = {
    name: "research-depin",
    agentPublicKey: agent.rawPublicKey(),
    budget: toStroops(DEMO_MANDATE.budget),
    maxPayment: toStroops(DEMO_MANDATE.maxPayment),
    recipients,
    durationLedgers: DEMO_MANDATE.durationLedgers,
  };
  const created = await createMandate(current, terms, owner);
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

async function work(current: Deployment): Promise<void> {
  const agent = keyFromEnv("AGENT_SECRET");
  const ruleId = await demoMandate(current);
  if (demoModeAvailable(current)) await topUp(current, keyFromEnv("OWNER_SECRET"), toStroops("6"));
  const shops = await testShops(current);

  while (run.running && run.step < STORY.length) {
    const step = STORY[run.step]!;
    run.message = step.ask;
    const result = await purchase({ deployment: current, store: store(), agent, url: shops.url + step.path, ruleId });
    run.message = describe(result);

    // A stop by the owner is not the story's own refusal: the step is tried again.
    const stopped = result.status === "blocked" && (result.code === 5001 || result.code === 5002);
    if (stopped) break;
    run.step++;
    await new Promise((resolve) => setTimeout(resolve, PAUSE_BETWEEN_STEPS));
  }
  if (run.step >= STORY.length) run.message = "Demo finished.";
}

export function startLive(current: Deployment): void {
  if (run.running) return;
  if (run.step >= STORY.length) run.step = 0;
  run.running = true;
  run.message = "Atlas is getting ready…";
  void work(current)
    .catch((error: unknown) => {
      console.error(error);
      run.message = error instanceof Error ? error.message : "The demo stopped on an error.";
    })
    .finally(() => {
      run.running = false;
    });
}

export function stopLive(): void {
  run.running = false;
  run.message = "Paused.";
}

export function resetLive(): void {
  if (run.running) return;
  run.step = 0;
  run.message = "";
}
