/**
 * Contract storage is rented. The account and the policies top up a record's
 * lease to 30 days whenever they read it with less than 29 left, and whoever
 * sends that transaction pays. Left alone, a mandate's first payment would pay
 * the whole lease for its records: up to about 0.4 XLM, far above what a
 * facilitator should be made to pay. So the owner pays it up front, for long
 * enough that no payment during the mandate has anything to top up.
 */
import { Operation, SorobanDataBuilder, rpc, xdr } from "@stellar/stellar-sdk";
import type { Transaction } from "@stellar/stellar-sdk";
import { build } from "./invoke.ts";
import type { Invocation } from "./invoke.ts";
import { rpcServer } from "./network.ts";

const DAY_IN_LEDGERS = 17_280;
/** The lease length the contracts keep topping up to. */
const CONTRACT_LEASE = 30 * DAY_IN_LEDGERS;

/** The stored records that reading `calls` would touch. */
async function recordsReadBy(calls: Invocation[], source: string): Promise<xdr.LedgerKey[]> {
  const keys = new Map<string, xdr.LedgerKey>();
  for (const { contract, method, args } of calls) {
    const operation = Operation.invokeContractFunction({ contract, function: method, args });
    const simulation = await rpcServer.simulateTransaction(await build(source, operation));
    if (rpc.Api.isSimulationError(simulation)) throw new Error(`${method}: ${simulation.error}`);

    const { readOnly, readWrite } = simulation.transactionData.build().resources.footprint;
    for (const key of [...readOnly, ...readWrite]) {
      // The contracts' own code and settings are not this mandate's to pay for.
      if (key.type !== "contractData" || key.contractData.key.type === "scvLedgerKeyContractInstance") continue;
      keys.set(key.toXdr("base64"), key);
    }
  }
  return [...keys.values()];
}

/**
 * A transaction, for `payer` to sign, that keeps the records `calls` read
 * leased past `ledgers` from now.
 */
export async function rentPayment(calls: Invocation[], ledgers: number, payer: string): Promise<Transaction> {
  const data = new SorobanDataBuilder().setReadOnly(await recordsReadBy(calls, payer)).build();
  const operation = Operation.extendFootprintTtl({ extendTo: CONTRACT_LEASE + ledgers });
  return rpcServer.prepareTransaction(await build(payer, operation, 600, data));
}
