import assert from "node:assert/strict";
import { test } from "node:test";
import { Address, Keypair, StrKey, hash, scValToNative, xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "./network.ts";
import { authDigest, smartAccountAuthorizer } from "./smart-account.ts";
import type { RuleSigner } from "./smart-account.ts";

const contractId = (byte: number): string => StrKey.encodeContract(Buffer.alloc(32, byte));
const signer: RuleSigner = {
  account: contractId(1),
  verifier: contractId(2),
  key: Keypair.random(),
  ruleId: 3,
};

test("the digest depends on the account, the rule and the payload", () => {
  const payload = hash("payload");
  const base = authDigest(signer, payload);
  const differs = (other: Uint8Array) => assert.notDeepEqual(other, base);

  differs(authDigest({ ...signer, account: contractId(9) }, payload));
  differs(authDigest({ ...signer, ruleId: 4 }, payload));
  differs(authDigest(signer, hash("other")));
});

test("authorizes an entry with a signature the verifier will accept", async () => {
  const unsigned = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
      new xdr.SorobanAddressCredentials({
        address: new Address(signer.account).toScAddress(),
        nonce: 7n,
        signatureExpirationLedger: 0,
        signature: xdr.ScVal.scvVoid(),
      }),
    ),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
          contractAddress: new Address(contractId(4)).toScAddress(),
          functionName: "transfer",
          args: [],
        }),
      ),
      subInvocations: [],
    }),
  });

  const signed = await smartAccountAuthorizer(signer)(unsigned, signer.key, 500, NETWORK_PASSPHRASE);

  assert.equal(signed.credentials.type, "sorobanCredentialsAddress");
  if (signed.credentials.type !== "sorobanCredentialsAddress") return;
  assert.equal(signed.credentials.address.signatureExpirationLedger, 500);

  const payload = scValToNative(signed.credentials.address.signature) as {
    context_rule_ids: number[];
    signers: Record<string, Uint8Array>;
  };
  assert.deepEqual(payload.context_rule_ids, [3]);

  const hostPayload = hash(
    xdr.HashIdPreimage.envelopeTypeSorobanAuthorization(
      new xdr.HashIdPreimageSorobanAuthorization({
        networkId: hash(NETWORK_PASSPHRASE),
        nonce: 7n,
        signatureExpirationLedger: 500,
        invocation: signed.rootInvocation,
      }),
    ).toXdr(),
  );
  const [signature] = Object.values(payload.signers);
  assert.ok(signer.key.verify(Buffer.from(authDigest(signer, hostPayload)), Buffer.from(signature!)));
});
