import { Address, scValToNative, rpc, Operation, TransactionBuilder, BASE_FEE } from "@stellar/stellar-sdk";
import type { Keypair } from "@stellar/stellar-sdk";
import { transfer } from "./calls.ts";
import type { Deployment } from "./deployments.ts";
import { invoke } from "./invoke.ts";
import { NETWORK_PASSPHRASE, rpcServer } from "./network.ts";

/** The USDC an address holds, in the smallest unit. Reads only. */
export async function usdcHeld(deployment: Deployment, holder: string, reader: Keypair): Promise<bigint> {
  const transaction = new TransactionBuilder(await rpcServer.getAccount(reader.publicKey()), {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      Operation.invokeContractFunction({
        contract: deployment.usdc,
        function: "balance",
        args: [new Address(holder).toScVal()],
      }),
    )
    .setTimeout(60)
    .build();
  const simulation = await rpcServer.simulateTransaction(transaction);
  if (rpc.Api.isSimulationError(simulation)) throw new Error(simulation.error);
  return scValToNative(simulation.result!.retval) as bigint;
}

/** Tops the smart account up to `target` from the owner's own USDC. */
export async function topUp(deployment: Deployment, owner: Keypair, target: bigint): Promise<void> {
  const account = deployment.contracts.account.id;
  const missing = target - (await usdcHeld(deployment, account, owner));
  if (missing > 0n) await invoke(transfer(deployment.usdc, owner.publicKey(), account, missing), { source: owner });
}
