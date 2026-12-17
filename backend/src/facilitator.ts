/**
 * An x402 facilitator that accepts payments from Arche smart accounts.
 *
 * The stock Stellar scheme (@x402/stellar 2.34.0) rejects a payment whose
 * simulation emits any contract event other than the token transfer. A smart
 * account with a spending limit always emits one, `spending_limit_enforced`.
 * This facilitator ignores events from policy contracts it was told to trust,
 * and leaves every other check as it was.
 *
 * It also raises the fee ceiling: a smart account payment costs several times
 * the stock 50,000 stroops, because the account verifies a signature and runs
 * its policies on-chain.
 */
import { Address, xdr } from "@stellar/stellar-sdk";
import type { FacilitatorClient } from "@x402/core/server";
import { x402Facilitator } from "@x402/core/facilitator";
import { createEd25519Signer } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/facilitator";
import { X402_NETWORK } from "@arche/core";

/** 0.1 XLM. A payment under one policy measured about 222,000 stroops. */
const MAX_FEE_STROOPS = 1_000_000;

type EventCheck = (events: xdr.DiagnosticEvent[], ...rest: unknown[]) => unknown;

/** True for a trusted policy's own notice. Anything that looks like a transfer is kept. */
export function isPolicyNotice({ event }: xdr.DiagnosticEvent, policies: ReadonlySet<string>): boolean {
  if (event.type.name !== "contract" || !event.contractId) return false;
  const emitter = Address.fromScAddress(xdr.ScAddress.scAddressTypeContract(event.contractId)).toString();
  const topic = event.body.v0.topics[0];
  const isTransfer = topic?.type === "scvSymbol" && topic.sym.toString() === "transfer";
  return policies.has(emitter) && !isTransfer;
}

export function createScheme(feeSecret: string, trustedPolicies: ReadonlySet<string>): ExactStellarScheme {
  const scheme = new ExactStellarScheme([createEd25519Signer(feeSecret, X402_NETWORK)], {
    maxTransactionFeeStroops: MAX_FEE_STROOPS,
  });

  // The check is private in the library, which is why its version is pinned.
  const internals = scheme as unknown as { validateSimulationEvents?: EventCheck };
  const stockCheck = internals.validateSimulationEvents?.bind(scheme);
  if (!stockCheck) throw new Error("@x402/stellar changed: review backend/src/facilitator.ts");
  internals.validateSimulationEvents = (events, ...rest) =>
    stockCheck(
      events.filter((event) => !isPolicyNotice(event, trustedPolicies)),
      ...rest,
    );

  return scheme;
}

/** The facilitator as the resource server expects it, running in the same process. */
export function createFacilitator(feeSecret: string, trustedPolicies: ReadonlySet<string>): FacilitatorClient {
  const facilitator = new x402Facilitator().register(X402_NETWORK, createScheme(feeSecret, trustedPolicies));
  return {
    verify: (payload, requirements) => facilitator.verify(payload, requirements),
    settle: (payload, requirements) => facilitator.settle(payload, requirements),
    getSupported: async () => facilitator.getSupported() as Awaited<ReturnType<FacilitatorClient["getSupported"]>>,
  };
}
