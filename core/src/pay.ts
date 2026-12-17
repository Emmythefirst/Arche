/**
 * Buying from an x402 endpoint under one of the account's rules. The quote is
 * first dry-run against the contracts, so a refusal comes with its reason, and
 * only that quote is then signed and paid.
 */
import type { Keypair } from "@stellar/stellar-sdk";
import { x402Client, x402HTTPClient } from "@x402/core/client";
import type { PaymentRequired } from "@x402/core/types";
import type { ClientStellarSigner } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/client";
import { transfer } from "./calls.ts";
import { Rejected, prepare } from "./invoke.ts";
import { USDC_CONTRACT } from "./network.ts";
import { describeRefusal } from "./refusals.ts";
import { smartAccountAuthorizer } from "./smart-account.ts";
import type { RuleSigner } from "./smart-account.ts";

export const X402_NETWORK = "stellar:testnet";
/** What a paid service returns is untrusted, and only this much of it is read. */
const MAX_BODY_BYTES = 64 * 1024;

export interface Quote {
  url: string;
  recipient: string;
  /** In the token's smallest unit. */
  amount: bigint;
  /** What the seller says is being bought. Untrusted. */
  description?: string;
}

export type PaymentResult =
  /** No payment was asked for. */
  | { status: "free"; body: string }
  | { status: "paid"; quote: Quote; transaction: string; body: string; paymentHeader: Record<string, string> }
  /** The contracts would refuse it. Nothing was sent. */
  | { status: "blocked"; quote: Quote; code: number | undefined; reason: string }
  /** It was sent, and the service or its facilitator did not accept it. */
  | { status: "failed"; quote: Quote | undefined; reason: string };

export function smartAccountPayer(signer: RuleSigner): ClientStellarSigner {
  return {
    address: signer.account,
    authorizeEntry: smartAccountAuthorizer(signer),
    // Never called: authorizeEntry above replaces it.
    signAuthEntry: () => Promise.reject(new Error("A smart account cannot sign a bare payload")),
  };
}

async function readCapped(response: Response): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    chunks.push(chunk);
    size += chunk.length;
    if (size >= MAX_BODY_BYTES) break;
  }
  return Buffer.concat(chunks).subarray(0, MAX_BODY_BYTES).toString("utf8");
}

/** `feeSource` only serves to simulate; the service's facilitator pays the fee. */
export async function payUrl(url: string, signer: RuleSigner, feeSource: Keypair): Promise<PaymentResult> {
  const client = new x402Client().register(X402_NETWORK, new ExactStellarScheme(smartAccountPayer(signer)));
  // By default the library refuses anything over $1. Amounts are limited by the
  // contracts here, where an approved payment may be larger. It still pays only
  // in USDC.
  client.setSpendControls({ maxAmountPerPayment: false });
  const http = new x402HTTPClient(client);

  const asked = await fetch(url);
  if (asked.status !== 402) return { status: "free", body: await readCapped(asked) };

  const required: PaymentRequired = http.getPaymentRequiredResponse((name) => asked.headers.get(name));
  const terms = required.accepts.find(
    (option) => option.scheme === "exact" && option.network === X402_NETWORK && option.asset === USDC_CONTRACT,
  );
  if (!terms) return { status: "failed", quote: undefined, reason: "the service does not take testnet USDC" };
  const { description } = required.resource ?? {};
  const quote: Quote = {
    url,
    recipient: terms.payTo,
    amount: BigInt(terms.amount),
    ...(description ? { description } : {}),
  };

  try {
    await prepare(transfer(USDC_CONTRACT, signer.account, quote.recipient, quote.amount), {
      source: feeSource,
      smartAccount: signer,
    });
  } catch (error) {
    if (!(error instanceof Rejected)) throw error;
    return { status: "blocked", quote, code: error.code, reason: describeRefusal(error.code) };
  }

  const payload = await http.createPaymentPayload({ ...required, accepts: [terms] });
  const paymentHeader = http.encodePaymentSignatureHeader(payload);
  const paid = await fetch(url, { headers: paymentHeader });
  if (!paid.ok) {
    const refusal = paid.headers.get("payment-required");
    const reason = refusal && (JSON.parse(Buffer.from(refusal, "base64").toString()) as { error?: string }).error;
    return { status: "failed", quote, reason: reason || `the service answered HTTP ${paid.status}` };
  }
  const settlement = http.getPaymentSettleResponse((name) => paid.headers.get(name));
  return { status: "paid", quote, transaction: settlement.transaction, body: await readCapped(paid), paymentHeader };
}
