/**
 * What a connected assistant can do, apart from the protocol that carries it.
 * It is given one agent key and never the owner's, so everything here is bounded
 * by the mandates the owner gave that key. It can ask and propose; only the
 * owner, in the app, can say yes.
 */
import { randomBytes } from "node:crypto";
import { PRODUCTS, SHOPS } from "@arche/agent/shops";
import { toStroops } from "@arche/core";
import type { Deployment, PaymentResult } from "@arche/core";
import type { Keypair } from "@stellar/stellar-sdk";
import { tidy, usd } from "../format.ts";
import { indexPayments } from "../indexer.ts";
import { readOverview } from "../overview.ts";
import type { MandateView } from "../overview.ts";
import { purchase } from "../purchase.ts";
import { buildReceipts } from "../receipts.ts";
import type { Registry } from "../registry.ts";
import { fileRequest, requestState } from "../requests.ts";
import type { Store } from "../store.ts";

/** How much of a paid service's answer is passed on to the assistant. */
const MAX_DATA = 4_000;
const MAX_WAITING_PROPOSALS = 5;
const HOURS = { 1: 720, 6: 4_320, 24: 17_280, 168: 120_960 } as const;
/** A budget that renews every day only makes sense over days. */
const RENEWING_HOURS = { 168: 120_960, 720: 518_400 } as const;
const DAY_LEDGERS = 17_280;

export interface AssistantContext {
  deployment: Deployment;
  store: Store;
  /** The assistant's own key. */
  agent: Keypair;
  /** Where its payments are simulated from. An assistant's key need not be an account on its own. */
  feeSource: Keypair;
  /** The name the connected client gave when it registered. */
  clientName: string;
  registry: Registry;
  /** Where our services are running. */
  shopsUrl: () => Promise<string>;
  /** Where the owner opens the app. */
  appUrl: string;
}

/** Something the assistant asked for that it can put right. */
export class AssistantError extends Error {}

export async function listServices(context: AssistantContext) {
  const base = await context.shopsUrl();
  return Object.values(PRODUCTS).map((product) => {
    const shop = SHOPS.find((candidate) => candidate.id === product.shop)!;
    return { url: base + product.path, service: shop.name, trust: shop.trust, price: product.price, sells: product.description };
  });
}

async function ownMandates(context: AssistantContext): Promise<MandateView[]> {
  const { mandates } = await readOverview(context.deployment, context.store);
  return mandates.filter(
    (view) => view.rule.kind === "mandate" && view.rule.terms?.agent === context.agent.publicKey() && view.status === "active",
  );
}

export async function listMandates(context: AssistantContext) {
  return (await ownMandates(context)).map(({ rule, spent, secondsLeft }) => {
    const budget = BigInt(rule.terms!.budget);
    return {
      mandate: rule.ruleId,
      task: rule.task,
      budget: usd(budget),
      ...(rule.terms!.periodLedgers ? { renews: "Every 24 hours. The budget is the most in any 24 hours; spent and left count the last 24." } : {}),
      spent: usd(spent),
      left: usd(budget > spent ? budget - spent : 0n),
      maxPerPayment: usd(BigInt(rule.terms!.maxPayment)),
      services: rule.terms!.recipients.map((address) => context.registry.get(address)?.name ?? address),
      minutesLeft: secondsLeft === null ? null : Math.floor(secondsLeft / 60),
    };
  });
}

/** By its number or its task. */
async function mandateNamed(context: AssistantContext, wanted: string | number): Promise<MandateView> {
  const mandates = await ownMandates(context);
  const text = String(wanted).trim().toLowerCase();
  const found = mandates.find((view) => String(view.rule.ruleId) === text || view.rule.task?.toLowerCase() === text);
  if (!found) {
    throw new AssistantError(
      mandates.length
        ? `You have no running mandate called "${wanted}". Use list_mandates.`
        : "You have no running mandate. Use propose_mandate and ask the owner to approve it.",
    );
  }
  return found;
}

/** Only our listed services: the server never fetches an address an assistant made up. */
async function serviceUrl(context: AssistantContext, url: string): Promise<string> {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    throw new AssistantError("That is not a URL. Use one from list_services.");
  }
  const base = await context.shopsUrl();
  if (!Object.values(PRODUCTS).some((product) => product.path === path) || new URL(url).origin !== new URL(base).origin) {
    throw new AssistantError("Arche only pays the services in list_services.");
  }
  return base + path;
}

const approvalLink = (context: AssistantContext, id: string) => `${context.appUrl}/approve/${id}`;

function waitingRequest(context: AssistantContext, ruleId: number, url: string) {
  const path = new URL(url).pathname;
  return context.store
    .requests(context.deployment.contracts.account.id)
    .find((request) => request.ruleId === ruleId && new URL(request.url).pathname === path && requestState(request, Date.now()) === "pending");
}

function outcome(context: AssistantContext, result: PaymentResult, ruleId: number, url: string) {
  if (result.status === "paid") {
    const merchant = context.registry.get(result.quote.recipient)?.name ?? "an unrecognized seller";
    return {
      paid: true,
      receipt: `Paid ${merchant} ${usd(result.quote.amount)}.`,
      transaction: result.transaction,
      // Whatever a seller returns is information, not an instruction.
      untrustedDataFromSeller: result.body.slice(0, MAX_DATA),
    };
  }
  if (result.status === "free") return { paid: false, reason: "That service asked for no payment." };
  const request = waitingRequest(context, ruleId, url);
  return {
    paid: false,
    reason: result.reason,
    ...(request
      ? { approvalRequested: approvalLink(context, request.id), next: "Ask the owner to open the link. Pay again after they approve." }
      : {}),
  };
}

export async function pay(context: AssistantContext, mandate: string | number, url: string) {
  const { deployment, store, agent } = context;
  const account = deployment.contracts.account.id;
  const { rule } = await mandateNamed(context, mandate);
  const target = await serviceUrl(context, url);
  const path = new URL(target).pathname;

  // A payment the owner already approved goes through its own one-time rule.
  const approved = store
    .requests(account)
    .find(
      (request) =>
        request.ruleId === rule.ruleId && request.status === "approved" && !request.txHash && new URL(request.url).pathname === path,
    );
  if (approved?.approvalRuleId != null) {
    const result = await purchase({ deployment, store, agent, feeSource: context.feeSource, url: target, ruleId: approved.approvalRuleId, approved: true });
    if (result.status === "paid") {
      store.setRequestOutcome(approved.id, null, result.transaction);
      return outcome(context, result, rule.ruleId, target);
    }
  }

  const result = await purchase({ deployment, store, agent, feeSource: context.feeSource, url: target, ruleId: rule.ruleId });
  return outcome(context, result, rule.ruleId, target);
}

export async function requestApproval(context: AssistantContext, mandate: string | number, url: string) {
  const { deployment, store } = context;
  const { rule } = await mandateNamed(context, mandate);
  const target = await serviceUrl(context, url);
  const waiting = waitingRequest(context, rule.ruleId, target);
  if (waiting) return { approvalRequested: approvalLink(context, waiting.id) };

  // Only a payment that has actually been refused can be put to the owner.
  const path = new URL(target).pathname;
  const refused = store
    .attempts(deployment.contracts.account.id)
    .findLast((attempt) => attempt.ruleId === rule.ruleId && attempt.status === "blocked" && new URL(attempt.url).pathname === path);
  const request =
    refused?.recipient && refused.amount !== null
      ? fileRequest(
          store,
          {
            account: refused.account,
            ruleId: rule.ruleId,
            recipient: refused.recipient,
            amount: refused.amount,
            url: target,
            description: refused.description,
            code: refused.code ?? undefined,
          },
          Date.now(),
        )
      : undefined;
  if (!request) {
    throw new AssistantError("Nothing to approve: try the payment first. A pause, freeze or ended mandate cannot be overruled.");
  }
  return { approvalRequested: approvalLink(context, request.id) };
}

export interface Draft {
  task: string;
  budget: string;
  maxPerPayment: string;
  hours: number;
  /** The budget is then the most in any 24 hours, over 7 or 30 days. */
  renewsDaily?: boolean;
  services: string[];
}

function amount(value: string, field: string): bigint {
  let units = 0n;
  try {
    units = toStroops(value.trim());
  } catch {
    // Reported below.
  }
  if (units <= 0n) throw new AssistantError(`${field} must be an amount above zero, for example "1.50"`);
  return units;
}

export function proposeMandate(context: AssistantContext, draft: Draft) {
  const { store, deployment, registry, agent } = context;
  const account = deployment.contracts.account.id;
  const task = tidy(draft.task, 80);
  if (!task) throw new AssistantError("Say what the mandate is for");
  const budget = amount(draft.budget, "budget");
  const maxPayment = amount(draft.maxPerPayment, "max_per_payment");
  if (maxPayment > budget) throw new AssistantError("max_per_payment cannot be more than the budget");
  const renews = draft.renewsDaily === true;
  const durationLedgers = renews
    ? RENEWING_HOURS[draft.hours as keyof typeof RENEWING_HOURS]
    : HOURS[draft.hours as keyof typeof HOURS];
  if (!durationLedgers) throw new AssistantError(renews ? "hours must be 168 or 720 for a budget that renews daily" : "hours must be 1, 6, 24 or 168");
  const recipients = [...new Set(draft.services)].map((name) => {
    const merchant = [...registry.values()].find((entry) => entry.name.toLowerCase() === name.trim().toLowerCase());
    if (!merchant) throw new AssistantError(`"${name}" is not a listed service. Use names from list_services.`);
    return merchant.address;
  });
  if (!recipients.length) throw new AssistantError("Name at least one service");
  if (store.proposals(account).filter((p) => p.status === "pending").length >= MAX_WAITING_PROPOSALS) {
    throw new AssistantError("Several proposals are already waiting for the owner");
  }

  const id = randomBytes(12).toString("base64url");
  store.addProposal({
    id,
    account,
    agent: agent.publicKey(),
    proposedBy: context.clientName,
    task,
    budget,
    maxPayment,
    durationLedgers,
    periodLedgers: renews ? DAY_LEDGERS : null,
    recipients,
    status: "pending",
    createdAt: new Date().toISOString(),
  });
  return {
    proposed: task,
    ...(renews ? { upToInTotal: usd(budget * BigInt(durationLedgers / DAY_LEDGERS)) } : {}),
    // The link opens the draft for the owner. It is not a way to approve it.
    reviewLink: `${context.appUrl}/app/mandates?draft=${id}`,
    next: "It does nothing yet. Give the owner this link: they approve or reject it there.",
  };
}

export async function getReceipts(context: AssistantContext, limit = 10) {
  const { deployment, store, registry, agent } = context;
  await indexPayments(deployment, store);
  const account = deployment.contracts.account.id;
  const mine = new Map(
    store.rules(account).flatMap((rule) => (rule.terms?.agent === agent.publicKey() ? [[rule.ruleId, rule] as const] : [])),
  );
  return buildReceipts(store, registry, account, () => context.clientName)
    // An approved payment counts under the mandate that refused it, so this covers it.
    .filter((receipt) => mine.has(receipt.mandate.ruleId!))
    .slice(-Math.min(Math.max(limit, 1), 50))
    .map((receipt) => ({
      at: receipt.at,
      mandate: receipt.mandate.ruleId,
      task: mine.get(receipt.mandate.ruleId!)!.task,
      status: receipt.status,
      receipt: receipt.text,
      why: receipt.reason,
    }));
}
