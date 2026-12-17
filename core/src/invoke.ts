import { setTimeout as sleep } from "node:timers/promises";
import { Address, BASE_FEE, Operation, TransactionBuilder, rpc, scValToNative } from "@stellar/stellar-sdk";
import type { Keypair, Transaction, xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, rpcServer } from "./network.ts";
import { smartAccountAuthorizer } from "./smart-account.ts";
import type { RuleSigner } from "./smart-account.ts";

/** How long a signed authorization stays valid, about five minutes. */
const AUTH_VALID_LEDGERS = 60;

export interface Invocation {
  contract: string;
  method: string;
  args: xdr.ScVal[];
}

export interface Signers {
  /** Pays the network fee and provides the sequence number. */
  source: Keypair;
  /** Signs for the smart account, when the call needs its authorization. */
  smartAccount?: RuleSigner;
}

/** The first contract error raised, which is the one that caused the failure. */
function contractError(events: xdr.DiagnosticEvent[]): number | undefined {
  for (const { event } of events) {
    for (const topic of event.body.v0.topics) {
      if (topic.type === "scvError" && topic.error.type === "sceContract") return topic.error.contractCode;
    }
  }
  return undefined;
}

/** A call the contracts refused. `code` is the contract error, when there is one. */
export class Rejected extends Error {
  readonly code: number | undefined;

  constructor(detail: string, events: xdr.DiagnosticEvent[]) {
    const code = contractError(events);
    super(code === undefined ? `Rejected: ${detail.split("\n")[0]}` : `Rejected with contract error #${code}`);
    this.name = "Rejected";
    this.code = code;
  }
}

async function build(source: Keypair, operation: xdr.Operation): Promise<Transaction> {
  const account = await rpcServer.getAccount(source.publicKey());
  return new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(operation)
    .setTimeout(120)
    .build();
}

async function simulate(transaction: Transaction): Promise<rpc.Api.SimulateTransactionSuccessResponse> {
  const simulation = await rpcServer.simulateTransaction(transaction);
  if (rpc.Api.isSimulationError(simulation)) throw new Rejected(simulation.error, simulation.events);
  return simulation;
}

/** Simulates, authorizes and signs a contract call, ready to send. */
export async function prepare(invocation: Invocation, signers: Signers): Promise<Transaction> {
  const { contract, method, args } = invocation;
  const call = (auth?: xdr.SorobanAuthorizationEntry[]) =>
    Operation.invokeContractFunction({ contract, function: method, args, ...(auth ? { auth } : {}) });

  const recording = await simulate(await build(signers.source, call()));
  const validUntil = (await rpcServer.getLatestLedger()).sequence + AUTH_VALID_LEDGERS;

  const auth = await Promise.all(
    (recording.result?.auth ?? []).map(async (authEntry) => {
      const { credentials } = authEntry;
      if (credentials.type === "sorobanCredentialsSourceAccount") return authEntry;

      const address =
        credentials.type === "sorobanCredentialsAddress" ? credentials.address : null;
      const addressV2 = credentials.type === "sorobanCredentialsAddressV2" ? credentials.addressV2 : null;
      const required = Address.fromScAddress((address ?? addressV2)!.address).toString();
      const smartAccount = signers.smartAccount;
      if (!smartAccount || required !== smartAccount.account) {
        throw new Error(`No signer for ${required}`);
      }
      return smartAccountAuthorizer(smartAccount)(authEntry, smartAccount.key, validUntil, NETWORK_PASSPHRASE);
    }),
  );

  // Simulating again with the signature runs the account's checks and policies.
  const transaction = await build(signers.source, call(auth));
  const enforced = await simulate(transaction);
  const ready = rpc.assembleTransaction(transaction, enforced).build();
  ready.sign(signers.source);
  return ready;
}

export interface Sent {
  hash: string;
  /** The ledger that applied it. */
  ledger: number;
  success: boolean;
  result: unknown;
  /** The contract error that made a submitted transaction fail, if reported. */
  errorCode: number | undefined;
}

const SEND_TRIES = 3;

/** Submits a prepared transaction without waiting for it. */
export async function submit(transaction: Transaction): Promise<string> {
  // Public RPC requests fail now and then. Sending the same signed transaction
  // again is safe: the network knows it by its hash and applies it once.
  for (let attempt = 1; ; attempt++) {
    let sent: rpc.Api.SendTransactionResponse;
    try {
      sent = await rpcServer.sendTransaction(transaction);
    } catch (error) {
      if (attempt === SEND_TRIES) throw error;
      await sleep(1_000 * attempt);
      continue;
    }
    if (sent.status !== "PENDING" && sent.status !== "DUPLICATE") {
      throw new Error(`Submission failed with status ${sent.status}`);
    }
    return sent.hash;
  }
}

/** Waits for the ledger's verdict on a submitted transaction. */
export async function confirm(hash: string): Promise<Sent> {
  const outcome = await rpcServer.pollTransaction(hash, { attempts: 30 });
  if (outcome.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
    throw new Error(`Transaction ${hash} was not confirmed in time`);
  }
  const success = outcome.status === rpc.Api.GetTransactionStatus.SUCCESS;
  const result = success && outcome.returnValue ? scValToNative(outcome.returnValue) : undefined;
  const errorCode = success ? undefined : contractError(outcome.diagnosticEventsXdr ?? []);
  return { hash, ledger: outcome.ledger, success, result, errorCode };
}

export async function send(transaction: Transaction): Promise<Sent> {
  return confirm(await submit(transaction));
}

/** Prepares and sends a call, throwing if the ledger does not accept it. */
export async function invoke(invocation: Invocation, signers: Signers): Promise<Sent> {
  const outcome = await send(await prepare(invocation, signers));
  if (!outcome.success) throw new Error(`Transaction ${outcome.hash} failed`);
  return outcome;
}
