/**
 * Plain-language receipts. A payment is "paid" only if the chain shows it; what
 * the agent reported adds what it was for. A refusal never reaches the chain,
 * so the report is its only record. Every word comes from the registry, the
 * owner's own names or the seller's description; nothing is made up.
 */
import { createHash } from "node:crypto";
import type { PaymentResult } from "@arche/core";
import { shortAddress, tidy, usd } from "./format.ts";
import type { Registry, Trust } from "./registry.ts";
import type { AttemptRecord, RuleRecord, Store } from "./store.ts";

export interface Receipt {
  status: "paid" | "blocked" | "failed" | "unconfirmed";
  at: string;
  mandate: { ruleId: number | null; name: string | null; approved: boolean };
  merchant: { address: string | null; name: string; trust: Trust };
  amount: bigint | null;
  txHash: string | null;
  resource: string | null;
  requestHash: string | null;
  responseHash: string | null;
  /** The seller's own words for what was bought. */
  purpose: string | null;
  /** The contract error that refused it. */
  code: number | null;
  /** Why it was refused or failed. */
  reason: string | null;
  /** The whole receipt as one sentence. */
  text: string;
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** What the payment client returned, as a record to keep. */
export function toAttempt(account: string, ruleId: number, url: string, result: PaymentResult): AttemptRecord | null {
  if (result.status === "free") return null;
  const quote = result.quote;
  return {
    account,
    ruleId,
    status: result.status,
    url,
    recipient: quote?.recipient ?? null,
    amount: quote?.amount ?? null,
    description: quote?.description ? tidy(quote.description) : null,
    code: result.status === "blocked" ? (result.code ?? null) : null,
    reason: result.status === "paid" ? null : result.reason,
    txHash: result.status === "paid" ? result.transaction : null,
    requestHash: sha256(`GET ${url}`),
    responseHash: result.status === "paid" ? sha256(result.body) : null,
    at: new Date().toISOString(),
  };
}

/** Why the contracts said no, with the numbers of the mandate that did. */
function explain(
  code: number | null,
  fallback: string | null,
  who: string,
  agent: string,
  amount: bigint | null,
  terms: RuleRecord["terms"],
  spent: bigint,
): string | null {
  switch (code) {
    case 4105:
      return `${who} is not on this mandate’s list of services.`;
    case 4005:
      return terms && amount !== null ? `${usd(amount)} is over the ${usd(BigInt(terms.maxPayment))} per-payment max.` : fallback;
    case 3221:
      return terms && amount !== null
        ? terms.periodLedgers
          ? `${usd(spent)} + ${usd(amount)} would pass the ${usd(BigInt(terms.budget))} allowed in 24 hours.`
          : `${usd(spent)} + ${usd(amount)} would pass the ${usd(BigInt(terms.budget))} budget.`
        : fallback;
    case 5001:
      return "All spending is paused. Nothing can pay.";
    case 5002:
      return `${agent} is frozen. Its payments are refused.`;
    case 3000:
      return "The mandate had already ended. Nothing can pay from it.";
    case 3002:
      return "The mandate’s deadline has passed. Nothing can pay from it.";
    case 4206:
      return "That approval has already been used.";
    default:
      return fallback ? `${fallback[0]!.toUpperCase()}${fallback.slice(1)}.` : null;
  }
}

function sentence(receipt: Omit<Receipt, "text">, agent: string): string {
  const { merchant, mandate } = receipt;
  const who =
    merchant.trust === "unknown" && merchant.name === "unrecognized"
      ? `an unrecognized seller${merchant.address ? ` (${shortAddress(merchant.address)})` : ""}`
      : merchant.name;
  const what = receipt.amount === null ? "a payment" : usd(receipt.amount);
  const purpose = receipt.purpose ? ` for ${receipt.purpose}` : "";

  const main = {
    paid: `${agent} paid ${who} ${what}${purpose}.`,
    blocked: `${agent} tried to pay ${who} ${what}${purpose}.`,
    failed: `${agent} could not pay ${who} ${what}${purpose}.`,
    unconfirmed: `${agent} reports paying ${who} ${what}${purpose}, but the chain does not show it.`,
  }[receipt.status];
  return mandate.approved && receipt.status === "paid" ? `${main} You approved this payment once.` : main;
}

/** `agentName` says whose key a mandate belongs to. */
export function buildReceipts(
  store: Store,
  registry: Registry,
  account: string,
  agentName: (publicKey: string | null) => string = () => "The agent",
): Receipt[] {
  const rules = new Map(store.rules(account).map((rule) => [rule.ruleId, rule]));
  const attempts = store.attempts(account);
  // Money the owner sent out is not something an agent paid.
  const withdrawn = new Set(store.withdrawals(account).map((withdrawal) => withdrawal.txHash));
  const payments = store.payments(account).filter((payment) => !withdrawn.has(payment.txHash));
  const reported = new Map(attempts.flatMap((attempt) => (attempt.txHash ? [[attempt.txHash, attempt]] : [])));
  const confirmed = new Set(payments.map((payment) => payment.txHash));

  function mandate(ruleId: number | null): Receipt["mandate"] {
    const rule: RuleRecord | undefined = ruleId === null ? undefined : rules.get(ruleId);
    if (rule?.kind !== "approval") return { ruleId, name: rule?.name ?? null, approved: false };
    const parent = rules.get(rule.parentRuleId!);
    return { ruleId: rule.parentRuleId, name: parent?.name ?? null, approved: true };
  }

  function merchant(address: string | null): Receipt["merchant"] {
    const known = address ? registry.get(address) : undefined;
    return known
      ? { address, name: known.name, trust: known.trust }
      : { address, name: "unrecognized", trust: "unknown" };
  }

  /** What the mandate had paid before `at`: all of it, or for a budget that renews, in the day before. */
  const spentBefore = (ruleId: number | null, at: string) => {
    const from = rules.get(ruleId ?? -1)?.terms?.periodLedgers ? Date.parse(at) - 86_400_000 : -Infinity;
    return payments.reduce((total, payment) => {
      const when = Date.parse(payment.at);
      return payment.ruleId === ruleId && when > from && when <= Date.parse(at) ? total + payment.amount : total;
    }, 0n);
  };

  function receipt(
    facts: Omit<Receipt, "text" | "resource" | "requestHash" | "responseHash" | "purpose" | "reason" | "code">,
    attempt: AttemptRecord | undefined,
  ): Receipt {
    const terms = rules.get(facts.mandate.ruleId ?? -1)?.terms ?? null;
    const agent = agentName(terms?.agent ?? null);
    const code = attempt?.code ?? null;
    const complete = {
      ...facts,
      resource: attempt?.url ?? null,
      requestHash: attempt?.requestHash ?? null,
      responseHash: attempt?.responseHash ?? null,
      purpose: attempt?.description ?? null,
      code,
      reason:
        facts.status === "paid"
          ? null
          : explain(code, attempt?.reason ?? null, facts.merchant.name, agent, facts.amount, terms, spentBefore(facts.mandate.ruleId, facts.at)),
    };
    return { ...complete, text: sentence(complete, agent) };
  }

  const fromChain = payments.map((payment) => {
    // A report only describes a payment if it agrees with it.
    const attempt = reported.get(payment.txHash);
    const agrees = attempt?.recipient === payment.recipient && attempt.amount === payment.amount;
    return receipt(
      {
        status: "paid",
        at: payment.at,
        mandate: mandate(payment.ruleId),
        merchant: merchant(payment.recipient),
        amount: payment.amount,
        txHash: payment.txHash,
      },
      agrees ? attempt : undefined,
    );
  });

  const fromReports = attempts
    .filter((attempt) => attempt.status !== "paid" || !confirmed.has(attempt.txHash!))
    .map((attempt) =>
      receipt(
        {
          status: attempt.status === "paid" ? "unconfirmed" : attempt.status,
          at: attempt.at,
          mandate: mandate(attempt.ruleId),
          merchant: merchant(attempt.recipient),
          amount: attempt.amount,
          txHash: attempt.txHash,
        },
        attempt,
      ),
    );

  return [...fromChain, ...fromReports].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
