/** The contract calls Arche makes, with their arguments encoded. */
import { Address, StrKey, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import type { Invocation } from "./invoke.ts";
import { externalSigner } from "./smart-account.ts";

export function transfer(token: string, from: string, to: string, amount: bigint): Invocation {
  return {
    contract: token,
    method: "transfer",
    args: [new Address(from).toScVal(), new Address(to).toScVal(), nativeToScVal(amount, { type: "i128" })],
  };
}

export function spendingLimitParams(spendingLimit: bigint, periodLedgers: number): xdr.ScVal {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol("period_ledgers"), val: xdr.ScVal.scvU32(periodLedgers) }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("spending_limit"),
      val: nativeToScVal(spendingLimit, { type: "i128" }),
    }),
  ]);
}

export function txMaxParams(maxAmount: bigint): xdr.ScVal {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol("max_amount"), val: nativeToScVal(maxAmount, { type: "i128" }) }),
  ]);
}

export function allowlistParams(recipients: string[]): xdr.ScVal {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("recipients"),
      val: xdr.ScVal.scvVec(recipients.map((recipient) => new Address(recipient).toScVal())),
    }),
  ]);
}

export function oneTimeParams(recipient: string, amount: bigint): xdr.ScVal {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol("amount"), val: nativeToScVal(amount, { type: "i128" }) }),
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol("recipient"), val: new Address(recipient).toScVal() }),
  ]);
}

export interface NewRule {
  token: string;
  /** At most 20 bytes. */
  name: string;
  /** Last ledger at which the rule can be used. */
  validUntil: number;
  verifier: string;
  signerPublicKey: Uint8Array;
  policies: { address: string; params: xdr.ScVal }[];
}

/** Adds a rule that lets one signer call one token. Only the owner can do this. */
export function addTokenRule(account: string, rule: NewRule): Invocation {
  // Contract maps must be ordered by the key's bytes, which is not the order of
  // the C... strings: base32 puts the digits after the letters.
  const policies = [...rule.policies].sort((a, b) =>
    Buffer.compare(StrKey.decodeContract(a.address), StrKey.decodeContract(b.address)),
  );
  return {
    contract: account,
    method: "add_context_rule",
    args: [
      xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("CallContract"), new Address(rule.token).toScVal()]),
      xdr.ScVal.scvString(rule.name),
      xdr.ScVal.scvU32(rule.validUntil),
      xdr.ScVal.scvVec([externalSigner(rule.verifier, rule.signerPublicKey)]),
      xdr.ScVal.scvMap(
        policies.map(
          (policy) => new xdr.ScMapEntry({ key: new Address(policy.address).toScVal(), val: policy.params }),
        ),
      ),
    ],
  };
}

/**
 * A second owner: a rule that covers any call, held by `signer`, with no limits
 * and no end. Either owner can then act alone, and either can remove the other.
 */
export function addOwnerRule(account: string, name: string, signer: xdr.ScVal): Invocation {
  return {
    contract: account,
    method: "add_context_rule",
    args: [
      xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Default")]),
      xdr.ScVal.scvString(name),
      // No last ledger: an owner does not expire.
      xdr.ScVal.scvVoid(),
      xdr.ScVal.scvVec([signer]),
      xdr.ScVal.scvMap([]),
    ],
  };
}

export function removeRule(account: string, ruleId: number): Invocation {
  return { contract: account, method: "remove_context_rule", args: [xdr.ScVal.scvU32(ruleId)] };
}

/** The owner's switches. `freeze` takes the signer exactly as rules hold it. */
export function pause(account: string): Invocation {
  return { contract: account, method: "pause", args: [] };
}

export function unpause(account: string): Invocation {
  return { contract: account, method: "unpause", args: [] };
}

export function freeze(account: string, verifier: string, agentPublicKey: Uint8Array): Invocation {
  return { contract: account, method: "freeze", args: [externalSigner(verifier, agentPublicKey)] };
}

export function unfreeze(account: string, verifier: string, agentPublicKey: Uint8Array): Invocation {
  return { contract: account, method: "unfreeze", args: [externalSigner(verifier, agentPublicKey)] };
}
