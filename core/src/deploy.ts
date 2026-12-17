import { randomBytes } from "node:crypto";
import { Address, BASE_FEE, Operation, TransactionBuilder, hash, rpc } from "@stellar/stellar-sdk";
import type { Keypair, xdr } from "@stellar/stellar-sdk";
import { send } from "./invoke.ts";
import type { Sent } from "./invoke.ts";
import { NETWORK_PASSPHRASE, rpcServer } from "./network.ts";

async function submit(source: Keypair, operation: xdr.Operation): Promise<Sent> {
  const account = await rpcServer.getAccount(source.publicKey());
  const transaction = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(operation)
    .setTimeout(120)
    .build();
  const simulation = await rpcServer.simulateTransaction(transaction);
  if (rpc.Api.isSimulationError(simulation)) throw new Error(simulation.error);

  const ready = rpc.assembleTransaction(transaction, simulation).build();
  ready.sign(source);
  const outcome = await send(ready);
  if (!outcome.success) throw new Error(`Transaction ${outcome.hash} failed`);
  return outcome;
}

/** Uploads a contract's code and creates one instance of it. */
export async function deploy(
  source: Keypair,
  wasm: Uint8Array,
  constructorArgs: xdr.ScVal[] = [],
): Promise<{ id: string; wasmHash: string; tx: string }> {
  await submit(source, Operation.uploadContractWasm({ wasm }));
  const wasmHash = hash(wasm);
  const created = await submit(
    source,
    Operation.createCustomContract({
      address: new Address(source.publicKey()),
      wasmHash,
      salt: randomBytes(32),
      constructorArgs,
    }),
  );
  return { id: String(created.result), wasmHash: Buffer.from(wasmHash).toString("hex"), tx: created.hash };
}
