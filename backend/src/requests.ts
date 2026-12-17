/**
 * A refused payment the owner may allow once. Filing one does nothing on-chain:
 * only the owner's signature, on a one-time rule, can let the payment through.
 */
import { randomBytes } from "node:crypto";
import type { ApprovalRequest, Store } from "./store.ts";

/**
 * Refusals the owner can overrule: not listed, above the max, over budget. A
 * pause, a freeze or an ended mandate is the owner saying no already.
 */
export const APPROVABLE = new Set([4105, 4005, 3221]);
export const REQUEST_MINUTES = 15;

export type RequestState = ApprovalRequest["status"] | "expired";

/** How long signing and adding the one-off rule may take before it is given up on. */
const SIGNING_MINUTES = 5;

export function requestState(request: ApprovalRequest, now: number): RequestState {
  if (request.status === "pending" && Date.parse(request.expiresAt) <= now) return "expired";
  // Left half done, by a crash or a wallet window that was closed.
  if (request.status === "approving" && now - Date.parse(request.decidedAt!) > SIGNING_MINUTES * 60_000) return "expired";
  return request.status;
}

export interface Refused {
  account: string;
  ruleId: number;
  recipient: string;
  amount: bigint;
  url: string;
  description: string | null;
  code: number | undefined;
}

/** Files the request, or returns the one already waiting for the same payment. */
export function fileRequest(store: Store, refused: Refused, now: number): ApprovalRequest | undefined {
  if (refused.code === undefined || !APPROVABLE.has(refused.code)) return undefined;
  const waiting = store
    .requests(refused.account)
    .find(
      (request) =>
        requestState(request, now) === "pending" &&
        request.ruleId === refused.ruleId &&
        request.recipient === refused.recipient &&
        request.amount === refused.amount,
    );
  if (waiting) return waiting;

  const request: ApprovalRequest = {
    ...refused,
    code: refused.code,
    id: randomBytes(16).toString("base64url"),
    status: "pending",
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + REQUEST_MINUTES * 60_000).toISOString(),
    decidedAt: null,
    approvalRuleId: null,
    txHash: null,
  };
  store.addRequest(request);
  return request;
}
