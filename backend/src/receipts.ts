/**
 * Plain-language receipts. A payment is "paid" only if the chain shows it; what
 * the agent reported adds what it was for. A refusal never reaches the chain,
 * so the report is its only record. Every word comes from the registry, the
 * owner's own names or the seller's description; nothing is made up.
 */
import { createHash } from "node:crypto";
import type { PaymentResult } from "@arche/core";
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
  /** Why it was refused or failed. */
  reason: string | null;
  /** The whole receipt as one sentence. */
  text: string;
}

const MAX_DESCRIPTION = 120;
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** A seller's text goes on one line, without control characters, and short. */
export function tidy(text: string): string {
  const flat = text.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").replace(/["“”]/g, "'").trim();
  return flat.length > MAX_DESCRIPTION ? `${flat.slice(0, MAX_DESCRIPTION - 1)}…` : flat;
}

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
    reason: result.status === "paid" ? null : result.reason,
    txHash: result.status === "paid" ? result.transaction : null,
    requestHash: sha256(`GET ${url}`),
    responseHash: result.status === "paid" ? sha256(result.body) : null,
    at: new Date().toISOString(),
  };
}

export function formatUsdc(amount: bigint): string {
  const [whole, fraction] = [amount / 10_000_000n, (amount % 10_000_000n).toString().padStart(7, "0")];
  return `${whole}.${fraction.replace(/0+$/, "").padEnd(2, "0")} USDC`;
}

const shorten = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

function sentence(receipt: Omit<Receipt, "text">): string {
  const { merchant, mandate, reason } = receipt;
  const who =
    merchant.trust === "unknown"
      ? `an unrecognized seller${merchant.address ? ` (${shorten(merchant.address)})` : ""}`
      : merchant.name;
  const what = receipt.amount === null ? "a payment" : formatUsdc(receipt.amount);
  const purpose = receipt.purpose ? `, described by the seller as “${receipt.purpose}”` : "";
  const named = mandate.name ? `“${mandate.name}”` : mandate.ruleId === null ? "no mandate" : `rule ${mandate.ruleId}`;
  const approval = receipt.status === "paid" ? "approved by you for" : "under your one-time approval for";
  const under = mandate.approved ? `${approval} mandate ${named}` : `under mandate ${named}`;

  const opening = {
    paid: `Paid ${what} to ${who}`,
    blocked: `Blocked: ${what} to ${who}`,
    failed: `Failed: ${what} to ${who}`,
    unconfirmed: `Unconfirmed: the agent reports paying ${what} to ${who}`,
  }[receipt.status];
  return `${opening}${purpose}, ${under}.${reason ? ` Why: ${reason}.` : ""}`;
}

export function buildReceipts(store: Store, registry: Registry, account: string): Receipt[] {
  const rules = new Map(store.rules(account).map((rule) => [rule.ruleId, rule]));
  const attempts = store.attempts(account);
  const payments = store.payments(account);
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

  function receipt(
    facts: Omit<Receipt, "text" | "resource" | "requestHash" | "responseHash" | "purpose" | "reason">,
    attempt: AttemptRecord | undefined,
  ): Receipt {
    const complete = {
      ...facts,
      resource: attempt?.url ?? null,
      requestHash: attempt?.requestHash ?? null,
      responseHash: attempt?.responseHash ?? null,
      purpose: attempt?.description ?? null,
      reason: attempt?.reason ?? null,
    };
    return { ...complete, text: sentence(complete) };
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
