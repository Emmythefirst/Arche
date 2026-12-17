import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Account,
  Address,
  Keypair,
  Operation,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";
import type { FacilitatorClient } from "@x402/core/server";
import { NETWORK_PASSPHRASE, X402_NETWORK } from "@arche/core";
import { REPLAYED, createScheme, rejectReplays, retryUnsent } from "./facilitator.ts";

const id = (byte: number) => Buffer.alloc(32, byte);
const contract = (byte: number) => StrKey.encodeContract(id(byte));

const TOKEN = 1;
const OTHER_TOKEN = 2;
const POLICY = 3;
const UNKNOWN = 4;
const payer = contract(9);
const someoneElse = contract(8);
const payee = Keypair.random().publicKey();

function event(emitter: number, topics: xdr.ScVal[], data: xdr.ScVal): xdr.DiagnosticEvent {
  return new xdr.DiagnosticEvent({
    inSuccessfulContractCall: true,
    event: new xdr.ContractEvent({
      ext: xdr.ExtensionPoint.v0(),
      contractId: new xdr.ContractId(id(emitter)),
      type: xdr.ContractEventType.contract,
      body: xdr.ContractEventBody.v0(new xdr.ContractEventV0({ topics, data })),
    }),
  });
}

const symbol = (name: string) => xdr.ScVal.scvSymbol(name);
const address = (value: string) => nativeToScVal(value, { type: "address" });
const amount = (value: bigint) => nativeToScVal(value, { type: "i128" });
const transferBy = (token: number, from = payer, to = payee, value = 100n) =>
  event(token, [symbol("transfer"), address(from), address(to)], amount(value));
const notice = (emitter: number, name = "spending_limit_enforced", account = payer) =>
  event(emitter, [symbol(name), address(account)], amount(100n));

/** The library's event check, as our scheme runs it. Undefined means accepted. */
function verdict(events: xdr.DiagnosticEvent[]): string | undefined {
  const scheme = createScheme(Keypair.random().secret(), contract(POLICY)) as unknown as {
    validateSimulationEvents: (...args: unknown[]) => { invalidReason: string } | undefined;
  };
  return scheme.validateSimulationEvents(events, payer, payee, 100n, contract(TOKEN))?.invalidReason;
}

const NOT_TRANSFER = "invalid_exact_stellar_payload_event_not_transfer";

test("accepts a transfer alongside the spending limit's notice", () => {
  assert.equal(verdict([notice(POLICY), transferBy(TOKEN)]), undefined);
});

test("ignores only that event, from that contract, about the payer", () => {
  const others = [
    notice(UNKNOWN),
    notice(POLICY, "spending_limit_changed"),
    notice(POLICY, "spending_limit_enforced", someoneElse),
    event(POLICY, [symbol("spending_limit_enforced")], amount(1n)),
    event(POLICY, [symbol("spending_limit_enforced"), address(payer), address(payee)], amount(1n)),
  ];
  for (const other of others) assert.equal(verdict([other, transferBy(TOKEN)]), NOT_TRANSFER);
});

test("still checks the asset, sender, recipient and amount of the transfer", () => {
  const rejected = (bad: xdr.DiagnosticEvent) => verdict([notice(POLICY), bad]);
  assert.equal(rejected(transferBy(OTHER_TOKEN)), "invalid_exact_stellar_payload_event_wrong_asset");
  assert.equal(rejected(transferBy(TOKEN, someoneElse)), "invalid_exact_stellar_payload_event_wrong_from");
  assert.equal(
    rejected(transferBy(TOKEN, payer, Keypair.random().publicKey())),
    "invalid_exact_stellar_payload_event_wrong_to",
  );
  assert.equal(rejected(transferBy(TOKEN, payer, payee, 101n)), "invalid_exact_stellar_payload_event_wrong_amount");
});

test("still requires exactly one transfer", () => {
  assert.equal(verdict([notice(POLICY)]), "invalid_exact_stellar_payload_no_transfer_events");
  assert.equal(
    verdict([transferBy(TOKEN), transferBy(TOKEN)]),
    "invalid_exact_stellar_payload_multiple_transfers",
  );
});

/** A payment payload whose payer authorization carries `nonce`. */
function payment(nonce: bigint): Parameters<FacilitatorClient["settle"]>[0] {
  const auth = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
      new xdr.SorobanAddressCredentials({
        address: new Address(payer).toScAddress(),
        nonce,
        signatureExpirationLedger: 1,
        signature: xdr.ScVal.scvVoid(),
      }),
    ),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
          contractAddress: new Address(contract(TOKEN)).toScAddress(),
          functionName: "transfer",
          args: [],
        }),
      ),
      subInvocations: [],
    }),
  });
  const transaction = new TransactionBuilder(new Account(Keypair.random().publicKey(), "1"), {
    fee: "100",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(Operation.invokeContractFunction({ contract: contract(TOKEN), function: "transfer", args: [], auth: [auth] }))
    .setTimeout(60)
    .build();
  return { x402Version: 2, payload: { transaction: transaction.toXdr() } } as never;
}

const requirements = { network: X402_NETWORK } as never;

/** Stands in for the real facilitator; `succeed` decides how settlement ends. */
function stub() {
  const calls = { verify: 0, settle: 0, succeed: true };
  const inner: FacilitatorClient = {
    getSupported: () => Promise.reject(new Error("not used")),
    verify: async () => {
      calls.verify++;
      return { isValid: true };
    },
    settle: async () => {
      calls.settle++;
      return { success: calls.succeed, transaction: "tx", network: X402_NETWORK };
    },
  };
  return { calls, facilitator: rejectReplays(inner) };
}

test("refuses a settled authorization at verify and at settle", async () => {
  const { calls, facilitator } = stub();
  assert.equal((await facilitator.settle(payment(1n), requirements)).success, true);

  assert.equal((await facilitator.verify(payment(1n), requirements)).invalidReason, REPLAYED);
  assert.equal((await facilitator.settle(payment(1n), requirements)).errorReason, REPLAYED);
  assert.deepEqual([calls.verify, calls.settle], [0, 1]);

  assert.equal((await facilitator.settle(payment(2n), requirements)).success, true);
});

test("settles only one of two copies sent at the same moment", async () => {
  const { calls, facilitator } = stub();
  const results = await Promise.all([
    facilitator.settle(payment(1n), requirements),
    facilitator.settle(payment(1n), requirements),
  ]);
  assert.deepEqual(results.map((result) => result.success), [true, false]);
  assert.equal(calls.settle, 1);
});

test("lets a payment that failed to settle be tried again", async () => {
  const { calls, facilitator } = stub();
  calls.succeed = false;
  await facilitator.settle(payment(1n), requirements);
  calls.succeed = true;
  assert.equal((await facilitator.settle(payment(1n), requirements)).success, true);
});

type Settled = Awaited<ReturnType<FacilitatorClient["settle"]>>;

/** Answers with each result in turn, counting the calls. */
function settling(...results: Partial<Settled>[]) {
  let calls = 0;
  const settle = retryUnsent(
    async () => ({ success: false, transaction: "", network: X402_NETWORK, ...results[Math.min(calls++, results.length - 1)] }),
    async () => {},
  );
  return { run: () => settle({} as never, {} as never), calls: () => calls };
}

test("a settlement that never got sent is tried again, a few times only", async () => {
  const unsent = { errorReason: "unexpected_settle_error" };
  const recovers = settling(unsent, { success: true, transaction: "abc" });
  assert.equal((await recovers.run()).success, true);
  assert.equal(recovers.calls(), 2);

  const down = settling(unsent);
  assert.equal((await down.run()).success, false);
  assert.equal(down.calls(), 3);
});

test("a settlement that reached the network, or was refused, is not repeated", async () => {
  for (const result of [
    { errorReason: "unexpected_settle_error", transaction: "abc" },
    { errorReason: "settle_exact_stellar_transaction_failed", transaction: "abc" },
    { errorReason: "settle_exact_stellar_transaction_submission_failed" },
    { success: true, transaction: "abc" },
  ]) {
    const once = settling(result);
    await once.run();
    assert.equal(once.calls(), 1, JSON.stringify(result));
  }
});
