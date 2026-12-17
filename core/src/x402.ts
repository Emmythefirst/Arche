/** Paying x402 endpoints from the smart account, under one context rule. */
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import type { ClientStellarSigner } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/client";
import { smartAccountAuthorizer } from "./smart-account.ts";
import type { RuleSigner } from "./smart-account.ts";

export { decodePaymentResponseHeader } from "@x402/fetch";

export const X402_NETWORK = "stellar:testnet";

export function smartAccountPayer(signer: RuleSigner): ClientStellarSigner {
  return {
    address: signer.account,
    authorizeEntry: smartAccountAuthorizer(signer),
    // Never called: authorizeEntry above replaces it.
    signAuthEntry: () => Promise.reject(new Error("A smart account cannot sign a bare payload")),
  };
}

/** A `fetch` that pays a 402 response using the rule's budget, then retries. */
export function payingFetch(signer: RuleSigner, transport: typeof fetch = fetch): typeof fetch {
  const client = new x402Client().register(X402_NETWORK, new ExactStellarScheme(smartAccountPayer(signer)));
  return wrapFetchWithPayment(transport, client);
}
