/**
 * One purchase by an agent of ours: pay under a rule, remember what happened,
 * and file a refusal the owner could overrule.
 */
import { payUrl, ruleSigner } from "@arche/core";
import type { Deployment, PaymentResult } from "@arche/core";
import type { Keypair } from "@stellar/stellar-sdk";
import { toAttempt } from "./receipts.ts";
import { fileRequest } from "./requests.ts";
import type { Store } from "./store.ts";

export interface Purchase {
  deployment: Deployment;
  store: Store;
  agent: Keypair;
  url: string;
  ruleId: number;
  /** An approved payment is not asked about again. */
  approved?: boolean;
  /** Where the payment is simulated from, when the agent's key has no account of its own. */
  feeSource?: Keypair;
}

export async function purchase({ deployment, store, agent, url, ruleId, approved, feeSource }: Purchase): Promise<PaymentResult> {
  const account = deployment.contracts.account.id;
  const result = await payUrl(url, ruleSigner(deployment, agent, ruleId), feeSource ?? agent);
  const attempt = toAttempt(account, ruleId, url, result);
  if (attempt) store.recordAttempt(attempt);
  if (result.status === "blocked" && !approved) {
    const { recipient, amount, description } = result.quote;
    fileRequest(
      store,
      { account, ruleId, recipient, amount, url, description: description ?? null, code: result.code },
      Date.now(),
    );
  }
  return result;
}
