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
import { authDigestFor, authDigestPreimage, delegatedPayload, payloadWith } from "./smart-account.ts";

/** Time the owner has to approve in their wallet: about ten minutes. */
const AUTH_VALID_LEDGERS = 120;
const WALLET_TIMEOUT_SECONDS = 600;

export type OwnerFlow<T> = AsyncGenerator<Transaction, T, Sent>;

/**
 * An owner that signs the transaction itself, as a wallet does, but under an owner
 * rule other than the account's first: a wallet added as a backup.
 */
export interface WalletRule {
  ruleId: number;
}

/** Who approves an owner action: a passkey through the server, or a wallet signing the transaction. */
export type OwnerAuthority = OwnerAuthorizer | WalletRule;

/**
 * An owner that is not a Stellar account, such as a passkey. The account is told
 * who the owner is (`signer`) and is given that owner's signature over a digest,
 * which `sign` fetches: from the owner's device, however long that takes.
 * The transaction's source then only pays the fee, so a server can do it.
 */
export interface OwnerAuthorizer {
  /** The owner as the account holds it, for example `Signer::External(verifier, key)`. */
  signer: xdr.ScVal;
  /** The owner rule this signer is on: 0 for the account's first owner, another for a backup. */
  ruleId?: number;
  /** Resolves with the signature bytes the signer's verifier expects, for `digest`. */
  sign(digest: Uint8Array): Promise<Uint8Array>;
}

/** One id per call the account is asked to authorize: all under the same owner rule. */
function ownerRuleIds(invocation: xdr.SorobanAuthorizedInvocation, ruleId = 0): number[] {
  return [ruleId, ...invocation.subInvocations.flatMap((inner) => ownerRuleIds(inner, ruleId))];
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
  ruleId = 0,
): Promise<xdr.SorobanAuthorizationEntry[]> {
  const ruleIds = ownerRuleIds(entry.rootInvocation, ruleId);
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

/** Authorizes an owner call with the owner's own signature, as an `AuthPayload` under the owner rule. */
async function authorizeWith(
  account: string,
  authorizer: OwnerAuthorizer,
  entry: xdr.SorobanAuthorizationEntry,
  validUntil: number,
): Promise<xdr.SorobanAuthorizationEntry[]> {
  const ruleIds = ownerRuleIds(entry.rootInvocation, authorizer.ruleId ?? 0);
  const signed = await authorizeEntry(
    entry,
    async (_preimage, payload) => {
      const signature = await authorizer.sign(authDigestFor(account, ruleIds, payload!));
      return { signatureScVal: payloadWith(ruleIds, authorizer.signer, signature) };
    },
    validUntil,
    NETWORK_PASSPHRASE,
  );
  // The signature is the owner's own, so nothing else needs approving.
  return [signed];
}

/**
 * A call the account's owner rule authorizes. `source` is the transaction's
 * source: the owner themselves, who signs it with their wallet, or, with an
 * `authorizer`, whoever pays the fee.
 */
export async function buildOwnerCall(
  account: string,
  source: string,
  invocation: Invocation,
  authority?: OwnerAuthority,
): Promise<Transaction> {
  const owner = source;
  // A passkey's answer comes from its device; a wallet's own rule only says which rule the wallet is on.
  const authorizer = authority && "sign" in authority ? authority : undefined;
  const walletRule = authority && !("sign" in authority) ? authority.ruleId : 0;
  const { contract, method, args } = invocation;
  const call = (auth?: xdr.SorobanAuthorizationEntry[]) =>
    Operation.invokeContractFunction({ contract, function: method, args, ...(auth ? { auth } : {}) });

  const recording = await simulate(await build(owner, call()));
  const validUntil = (await rpcServer.getLatestLedger()).sequence + AUTH_VALID_LEDGERS;

  const auth: xdr.SorobanAuthorizationEntry[] = [];
  for (const entry of recording.result?.auth ?? []) {
    if (entry.credentials.type === "sorobanCredentialsSourceAccount") auth.push(entry);
    else if (authorizer) auth.push(...(await authorizeWith(account, authorizer, entry, validUntil)));
    else auth.push(...(await authorizeAsOwner(account, owner, entry, validUntil, walletRule)));
  }

  // Simulating again runs the account's checks. The signature is still to come.
  const transaction = await build(owner, call(auth.length ? auth : undefined), WALLET_TIMEOUT_SECONDS);
  return assemble(transaction, await simulate(transaction));
}

/** A single owner call as a flow. */
export async function* ownerCall(
  account: string,
  owner: string,
  invocation: Invocation,
  authority?: OwnerAuthority,
): OwnerFlow<Sent> {
  return yield await buildOwnerCall(account, owner, invocation, authority);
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
