/**
 * What the owner does. The account's owner is an ordinary Stellar account, so
 * everything here ends in a plain transaction signature, which a wallet such as
 * Freighter can give.
 *
 * Each action is a flow: it yields transactions one at a time, unsigned, and is
 * told how each went. A script signs them with a key (`runFlow`); the app hands
 * them to the owner's wallet.
 */
import { Address, Operation, authorizeEntry, xdr } from "@stellar/stellar-sdk";
import type { Keypair, Transaction } from "@stellar/stellar-sdk";
import { assemble, build, send, simulate } from "./invoke.ts";
import type { Invocation, Sent } from "./invoke.ts";
import { NETWORK_PASSPHRASE, rpcServer } from "./network.ts";
import { authDigestPreimage, delegatedPayload } from "./smart-account.ts";

/** Time the owner has to approve in their wallet: about ten minutes. */
const AUTH_VALID_LEDGERS = 120;
const WALLET_TIMEOUT_SECONDS = 600;

export type OwnerFlow<T> = AsyncGenerator<Transaction, T, Sent>;

/** One id per call the account is asked to authorize: all under the owner rule. */
function ownerRuleIds(invocation: xdr.SorobanAuthorizedInvocation): number[] {
  return [0, ...invocation.subInvocations.flatMap(ownerRuleIds)];
}

/**
 * The account's authorization names the owner as a `Delegated` signer, and the
 * owner approves it with `require_auth`, which their transaction signature
 * covers because they are the transaction's source.
 */
async function authorizeAsOwner(
  account: string,
  owner: string,
  entry: xdr.SorobanAuthorizationEntry,
  validUntil: number,
): Promise<xdr.SorobanAuthorizationEntry[]> {
  const ruleIds = ownerRuleIds(entry.rootInvocation);
  let digestPreimage: xdr.ScVal | undefined;
  const signed = await authorizeEntry(
    entry,
    async (_preimage, payload) => {
      digestPreimage = authDigestPreimage(account, ruleIds, payload!);
      return { signatureScVal: delegatedPayload(owner, ruleIds) };
    },
    validUntil,
    NETWORK_PASSPHRASE,
  );
  const approval = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
          contractAddress: new Address(account).toScAddress(),
          functionName: "__check_auth",
          args: [digestPreimage!],
        }),
      ),
      subInvocations: [],
    }),
  });
  return [signed, approval];
}

/** A call the account's owner rule authorizes, ready for `owner` to sign. */
export async function buildOwnerCall(account: string, owner: string, invocation: Invocation): Promise<Transaction> {
  const { contract, method, args } = invocation;
  const call = (auth?: xdr.SorobanAuthorizationEntry[]) =>
    Operation.invokeContractFunction({ contract, function: method, args, ...(auth ? { auth } : {}) });

  const recording = await simulate(await build(owner, call()));
  const validUntil = (await rpcServer.getLatestLedger()).sequence + AUTH_VALID_LEDGERS;

  const auth: xdr.SorobanAuthorizationEntry[] = [];
  for (const entry of recording.result?.auth ?? []) {
    if (entry.credentials.type === "sorobanCredentialsSourceAccount") auth.push(entry);
    else auth.push(...(await authorizeAsOwner(account, owner, entry, validUntil)));
  }

  // Simulating again runs the account's checks. The signature is still to come.
  const transaction = await build(owner, call(auth.length ? auth : undefined), WALLET_TIMEOUT_SECONDS);
  return assemble(transaction, await simulate(transaction));
}

/** A single owner call as a flow. */
export async function* ownerCall(account: string, owner: string, invocation: Invocation): OwnerFlow<Sent> {
  return yield await buildOwnerCall(account, owner, invocation);
}

/** Signs and sends each step of a flow with a key. */
export async function runFlow<T>(flow: OwnerFlow<T>, owner: Keypair): Promise<T> {
  let step = await flow.next();
  while (!step.done) {
    step.value.sign(owner);
    const sent = await send(step.value);
    if (!sent.success) throw new Error(`Transaction ${sent.hash} failed`);
    step = await flow.next(sent);
  }
  return step.value;
}
