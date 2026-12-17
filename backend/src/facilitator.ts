/**
 * An x402 facilitator that accepts payments from Arche smart accounts.
 *
 * The stock Stellar scheme (@x402/stellar 2.34.0) rejects a payment whose
 * simulation emits any contract event other than the token transfer. A smart
 * account with a spending limit always emits one, `spending_limit_enforced`.
 * This facilitator ignores that one event, from the one policy contract it is
 * given, about the paying account. Every other check is the library's: the
 * asset, recipient and amount of both the call and its transfer event, the
 * payer's signature, and that the transaction succeeded on the ledger.
 *
 * It also raises the fee ceiling: a smart account payment costs several times
 * the stock 50,000 stroops, because the account verifies a signature and runs
 * its policies on-chain.
 *
 * And it refuses an authorization it is already settling or has settled. The
 * ledger rejects a reused authorization by itself; this catches it sooner,
 * before a second copy sent at the same moment costs a fee.
 */
import { setTimeout as sleep } from "node:timers/promises";
import { Address, Transaction, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { FacilitatorClient } from "@x402/core/server";
import { x402Facilitator } from "@x402/core/facilitator";
import { createEd25519Signer } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/facilitator";
import { NETWORK_PASSPHRASE, X402_NETWORK } from "@arche/core";

/** 0.1 XLM. A payment under three policies needs a few hundred thousand stroops. */
const MAX_FEE_STROOPS = 1_000_000;

export const REPLAYED = "invalid_exact_stellar_payload_replayed";

type EventCheck = (events: xdr.DiagnosticEvent[], payer: string, ...rest: unknown[]) => unknown;

/** True only for the spending limit policy saying it let `payer` spend. */
export function isSpendingLimitNotice(
  { event }: xdr.DiagnosticEvent,
  spendingLimitPolicy: string,
  payer: string,
): boolean {
  if (event.type.name !== "contract" || !event.contractId) return false;
  const emitter = Address.fromScAddress(xdr.ScAddress.scAddressTypeContract(event.contractId)).toString();
  const [name, account, ...others] = event.body.v0.topics;
  return (
    emitter === spendingLimitPolicy &&
    name?.type === "scvSymbol" &&
    name.sym.toString() === "spending_limit_enforced" &&
    account !== undefined &&
    scValToNative(account) === payer &&
    others.length === 0
  );
}

export function createScheme(feeSecret: string, spendingLimitPolicy: string): ExactStellarScheme {
  const scheme = new ExactStellarScheme([createEd25519Signer(feeSecret, X402_NETWORK)], {
    maxTransactionFeeStroops: MAX_FEE_STROOPS,
  });

  // The check is private in the library, which is why its version is pinned.
  const internals = scheme as unknown as { validateSimulationEvents?: EventCheck };
  const stockCheck = internals.validateSimulationEvents?.bind(scheme);
  if (!stockCheck) throw new Error("@x402/stellar changed: review backend/src/facilitator.ts");
  internals.validateSimulationEvents = (events, payer, ...rest) =>
    stockCheck(
      events.filter((event) => !isSpendingLimitNotice(event, spendingLimitPolicy, payer)),
      payer,
      ...rest,
    );

  return scheme;
}

/** `address:nonce` of every authorization in the payment. A nonce is single use. */
function authorizations(payload: Parameters<FacilitatorClient["settle"]>[0]): string[] {
  const { transaction } = payload.payload as { transaction?: unknown };
  if (typeof transaction !== "string") return [];
  try {
    const [operation] = new Transaction(transaction, NETWORK_PASSPHRASE).operations;
    if (operation?.type !== "invokeHostFunction") return [];
    return (operation.auth ?? []).flatMap(({ credentials }) => {
      const signed =
        credentials.type === "sorobanCredentialsAddress"
          ? credentials.address
          : credentials.type === "sorobanCredentialsAddressV2"
            ? credentials.addressV2
            : undefined;
      return signed ? [`${Address.fromScAddress(signed.address)}:${signed.nonce}`] : [];
    });
  } catch {
    // Unreadable payloads are left for the scheme to reject.
    return [];
  }
}

const SETTLE_TRIES = 3;

/**
 * The public RPC now and then fails a lookup that settlement makes before it
 * sends anything, such as "Account not found" for an account in use a moment
 * ago. Such a payment is tried again. That cannot pay twice: its authorization
 * carries a nonce the chain accepts once.
 */
export function retryUnsent(
  settle: FacilitatorClient["settle"],
  pause: (attempt: number) => Promise<unknown> = (attempt) => sleep(2_000 * attempt),
): FacilitatorClient["settle"] {
  return async (payload, requirements) => {
    for (let attempt = 1; ; attempt++) {
      const result = await settle(payload, requirements);
      // With a transaction hash it reached the network; other reasons are final.
      const unsent = !result.success && !result.transaction && result.errorReason === "unexpected_settle_error";
      if (!unsent || attempt === SETTLE_TRIES) return result;
      await pause(attempt);
    }
  };
}

export function rejectReplays(facilitator: FacilitatorClient): FacilitatorClient {
  const claimed = new Set<string>();

  return {
    getSupported: () => facilitator.getSupported(),

    async verify(payload, requirements) {
      if (authorizations(payload).some((key) => claimed.has(key))) {
        return { isValid: false, invalidReason: REPLAYED };
      }
      return facilitator.verify(payload, requirements);
    },

    async settle(payload, requirements) {
      const keys = authorizations(payload);
      if (keys.some((key) => claimed.has(key))) {
        return { success: false, errorReason: REPLAYED, transaction: "", network: requirements.network };
      }
      // Claimed before the first await, so a second copy cannot slip in.
      for (const key of keys) claimed.add(key);
      let succeeded = false;
      try {
        const result = await facilitator.settle(payload, requirements);
        succeeded = result.success;
        return result;
      } finally {
        if (!succeeded) for (const key of keys) claimed.delete(key);
      }
    },
  };
}

/** The facilitator as the resource server expects it, running in the same process. */
export function createFacilitator(feeSecret: string, spendingLimitPolicy: string): FacilitatorClient {
  const facilitator = new x402Facilitator().register(X402_NETWORK, createScheme(feeSecret, spendingLimitPolicy));
  return rejectReplays({
    verify: (payload, requirements) => facilitator.verify(payload, requirements),
    settle: retryUnsent((payload, requirements) => facilitator.settle(payload, requirements)),
    getSupported: async () => facilitator.getSupported() as Awaited<ReturnType<FacilitatorClient["getSupported"]>>,
  });
}
