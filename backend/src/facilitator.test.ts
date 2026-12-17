import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair, StrKey, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { createScheme } from "./facilitator.ts";

const id = (byte: number) => Buffer.alloc(32, byte);
const contract = (byte: number) => StrKey.encodeContract(id(byte));

const TOKEN = 1;
const OTHER_TOKEN = 2;
const POLICY = 3;
const UNKNOWN = 4;
const payer = contract(9);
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
const transferBy = (token: number) =>
  event(token, [symbol("transfer"), address(payer), address(payee)], amount(100n));
const notice = (emitter: number) => event(emitter, [symbol("spending_limit_enforced"), address(payer)], amount(100n));

/** The library's event check, as our scheme runs it. Undefined means accepted. */
function verdict(events: xdr.DiagnosticEvent[]): string | undefined {
  const scheme = createScheme(Keypair.random().secret(), new Set([contract(POLICY)])) as unknown as {
    validateSimulationEvents: (...args: unknown[]) => { invalidReason: string } | undefined;
  };
  return scheme.validateSimulationEvents(events, payer, payee, 100n, contract(TOKEN))?.invalidReason;
}

test("accepts a transfer alongside a trusted policy's notice", () => {
  assert.equal(verdict([notice(POLICY), transferBy(TOKEN)]), undefined);
});

test("still rejects a notice from a contract it does not trust", () => {
  assert.equal(verdict([notice(UNKNOWN), transferBy(TOKEN)]), "invalid_exact_stellar_payload_event_not_transfer");
});

test("still rejects a second transfer, including one a trusted policy emits", () => {
  const multiple = "invalid_exact_stellar_payload_multiple_transfers";
  const wrongAsset = "invalid_exact_stellar_payload_event_wrong_asset";
  assert.equal(verdict([transferBy(TOKEN), transferBy(TOKEN)]), multiple);
  assert.equal(verdict([transferBy(TOKEN), transferBy(OTHER_TOKEN)]), wrongAsset);
  assert.equal(verdict([transferBy(TOKEN), transferBy(POLICY)]), wrongAsset);
});

test("still requires the transfer itself", () => {
  assert.equal(verdict([notice(POLICY)]), "invalid_exact_stellar_payload_no_transfer_events");
});
