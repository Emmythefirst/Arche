import assert from "node:assert/strict";
import { test } from "node:test";
import { Account, Address, Keypair, Operation, StrKey, TransactionBuilder, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "@arche/core";
import { ruleIdOf } from "./indexer.ts";

const contract = (byte: number) => StrKey.encodeContract(Buffer.alloc(32, byte));
const account = contract(1);

function transaction(signer: string, signature: xdr.ScVal) {
  const auth = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddressV2(
      new xdr.SorobanAddressCredentials({
        address: new Address(signer).toScAddress(),
        nonce: 1n,
        signatureExpirationLedger: 1,
        signature,
      }),
    ),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
          contractAddress: new Address(contract(2)).toScAddress(),
          functionName: "transfer",
          args: [],
        }),
      ),
      subInvocations: [],
    }),
  });
  return new TransactionBuilder(new Account(Keypair.random().publicKey(), "1"), {
    fee: "100",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(Operation.invokeContractFunction({ contract: contract(2), function: "transfer", args: [], auth: [auth] }))
    .setTimeout(60)
    .build();
}

const payload = (ruleId: number) =>
  xdr.ScVal.scvMap([
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("context_rule_ids"),
      val: xdr.ScVal.scvVec([nativeToScVal(ruleId, { type: "u32" })]),
    }),
  ]);

test("reads the rule from the account's own authorization", () => {
  assert.equal(ruleIdOf(transaction(account, payload(7)), account), 7);
});

test("finds no rule when another address authorized the transaction", () => {
  assert.equal(ruleIdOf(transaction(contract(3), payload(7)), account), null);
});
