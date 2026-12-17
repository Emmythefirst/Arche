/**
 * Reads the account's payments from testnet: the token's transfer events give
 * who was paid and how much, and the transaction's authorization says which
 * rule the account was asked to use.
 *
 * The public RPC keeps about seven days of events, so this has to run at least
 * that often or older payments are missed.
 */
import { setTimeout as sleep } from "node:timers/promises";
import { Address, TransactionBuilder, scValToNative, rpc, xdr } from "@stellar/stellar-sdk";
import type { Transaction } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, rpcServer } from "@arche/core";
import type { Deployment } from "@arche/core";
import type { Store } from "./store.ts";

/** The most ledgers one events request may span. */
const WINDOW = 10_000;
const SMALLEST_WINDOW = 200;
const PAGE = 100;
/** The RPC's "request exceeded processing limit threshold". */
const TOO_MUCH_WORK = -32001;

/**
 * Reads the ledgers from `from` to `latest`, a window at a time. A busy server
 * refuses a window it cannot search in time, so it is asked for half as much.
 */
export async function inWindows(
  from: number,
  latest: number,
  read: (start: number, end: number) => Promise<void>,
  pause: () => Promise<unknown> = () => sleep(1_000),
): Promise<void> {
  let size = WINDOW;
  while (from <= latest) {
    const end = Math.min(from + size, latest + 1);
    try {
      await read(from, end);
    } catch (error) {
      if ((error as { code?: number }).code !== TOO_MUCH_WORK || size <= SMALLEST_WINDOW) throw error;
      size = Math.ceil(size / 2);
      await pause();
      continue;
    }
    from = end;
  }
}

/** The rule named in the account's authorization of this transaction. */
export function ruleIdOf(envelope: Transaction, account: string): number | null {
  const [operation] = envelope.operations;
  if (operation?.type !== "invokeHostFunction") return null;
  for (const { credentials } of operation.auth ?? []) {
    const signed =
      credentials.type === "sorobanCredentialsAddress"
        ? credentials.address
        : credentials.type === "sorobanCredentialsAddressV2"
          ? credentials.addressV2
          : undefined;
    if (!signed || Address.fromScAddress(signed.address).toString() !== account) continue;
    const payload = scValToNative(signed.signature) as { context_rule_ids?: number[] } | null;
    return payload?.context_rule_ids?.[0] ?? null;
  }
  return null;
}

async function ruleIdFor(txHash: string, account: string): Promise<number | null> {
  const transaction = await rpcServer.getTransaction(txHash);
  if (transaction.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction ${txHash} has events but cannot be read`);
  }
  const parsed = TransactionBuilder.fromXdr(transaction.envelopeXdr, NETWORK_PASSPHRASE);
  return ruleIdOf("innerTransaction" in parsed ? parsed.innerTransaction : parsed, account);
}

/** Records payments not yet seen. Returns how many ledgers it read up to. */
export async function indexPayments(deployment: Deployment, store: Store): Promise<number> {
  const account = deployment.contracts.account.id;
  const topics = [
    [xdr.ScVal.scvSymbol("transfer").toXdr("base64"), new Address(account).toScVal().toXdr("base64"), "*", "*"],
  ];
  const filters: rpc.Api.EventFilter[] = [{ type: "contract", contractIds: [deployment.usdc], topics }];

  const { sequence: latest } = await rpcServer.getLatestLedger();
  const { oldestLedger } = await rpcServer.getHealth();
  // A few ledgers past the oldest, which can move on before the request lands.
  // There is nothing to find before the account was deployed.
  const deployed = deployment.contracts.account.ledger ?? 0;
  const from = Math.max((store.cursor(account) ?? 0) + 1, oldestLedger + 10, deployed);

  // Recording a payment twice does nothing, so a window can be read again.
  await inWindows(from, latest, async (startLedger, endLedger) => {
    let page = await rpcServer.getEvents({ startLedger, endLedger, filters, limit: PAGE });
    for (;;) {
      for (const event of page.events) {
        const value = scValToNative(event.value) as bigint | { amount: bigint };
        store.recordPayment({
          account,
          txHash: event.txHash,
          ruleId: await ruleIdFor(event.txHash, account),
          recipient: String(scValToNative(event.topic[2]!)),
          amount: typeof value === "bigint" ? value : value.amount,
          ledger: event.ledger,
          at: event.ledgerClosedAt,
        });
      }
      if (page.events.length < PAGE) break;
      page = await rpcServer.getEvents({ cursor: page.cursor, filters, limit: PAGE });
    }
    store.setCursor(account, endLedger - 1);
  });
  store.setCursor(account, latest);
  return latest;
}
