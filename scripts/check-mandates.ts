/**
 * Checks on testnet that mandates are enforced by the contracts. Creates its
 * own mandates, so it can be run again. Run `pnpm deploy:testnet` first.
 * Records the transaction hashes in deployments/testnet.json.
 */
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { Asset, BASE_FEE, Keypair, Operation, TransactionBuilder, rpc, xdr, Address } from "@stellar/stellar-sdk";
import {
  NETWORK_PASSPHRASE,
  Rejected,
  addTokenRule,
  confirm,
  createMandate,
  readRule,
  invoke,
  endMandate,
  freezeFlow,
  keyFromEnv,
  ownerCall,
  pauseFlow,
  prepare,
  requireDeployment,
  rpcServer,
  ruleSigner,
  runFlow,
  send,
  spendingLimitParams,
  submit,
  toStroops,
  topUp,
  transfer,
  writeDeployment,
} from "@arche/core";
import type { Invocation } from "@arche/core";

const ERROR = {
  ruleNotFound: 3000,
  unvalidatedContext: 3002,
  unauthorizedSigner: 3016,
  overBudget: 3221,
  paused: 5001,
  frozen: 5002,
  aboveMax: 4005,
  notListed: 4105,
  /** Whichever policy runs first refuses what none of them accept. */
  anyNotAllowed: [3223, 4004, 4104],
};
const DAY = 17_280;

const owner = keyFromEnv("OWNER_SECRET");
const agent = keyFromEnv("AGENT_SECRET");
const merchant = keyFromEnv("MERCHANT_SECRET").publicKey();
/** A real address with a USDC trustline that no mandate lists. */
const stranger = owner.publicKey();
const deployment = requireDeployment();
const account = deployment.contracts.account.id;

await topUp(deployment, owner, toStroops("5"));
const evidence: Record<string, unknown> = { account, ranAt: new Date().toISOString() };
const step = (message: string) => console.log(`- ${message}`);

const payment = (amount: string, to = merchant) => transfer(deployment.usdc, account, to, toStroops(amount));
const asAgent = (ruleId: number, key = agent, source = owner) => ({
  source,
  smartAccount: ruleSigner(deployment, key, ruleId),
});
const pay = (ruleId: number, amount: string) => invoke(payment(amount), asAgent(ruleId));

async function refused(ruleId: number, call: Invocation, codes: number | number[], key = agent) {
  const accepted = [codes].flat();
  await assert.rejects(
    prepare(call, asAgent(ruleId, key)),
    (error) => error instanceof Rejected && accepted.includes(error.code!),
    `expected rule ${ruleId} to refuse ${call.method} with #${accepted.join(" or #")}`,
  );
}

function mandate(name: string, budget: string, maxPayment: string, durationLedgers = DAY) {
  return createMandate(
    deployment,
    {
      name,
      agentPublicKey: agent.rawPublicKey(),
      budget: toStroops(budget),
      maxPayment: toStroops(maxPayment),
      recipients: [merchant],
      durationLedgers,
    },
    owner,
  );
}

async function waitFor(ledger: number) {
  while ((await rpcServer.getLatestLedger()).sequence < ledger) await sleep(2_000);
}

// The five cases.
const first = await mandate("research", "1", "0.6");
const second = await mandate("translate", "1", "0.6");
step(`created mandates ${first.ruleId} and ${second.ruleId}: budget 1 USDC, max 0.6`);

const inside = await pay(first.ruleId, "0.3");
step(`1. paid 0.3 inside mandate ${first.ruleId}: ${inside.hash}`);

await refused(first.ruleId, payment("0.6000001"), ERROR.aboveMax);
step("2. one stroop above the per-payment max refused");
const exactMax = await pay(first.ruleId, "0.6");
step(`   exactly the max paid: ${exactMax.hash}`);

await refused(first.ruleId, payment("0.05", stranger), ERROR.notListed);
step("3. unlisted recipient refused");

const short = await mandate("short-lived", "1", "0.6", 6);
await waitFor(short.validUntil + 1);
await refused(short.ruleId, payment("0.05"), ERROR.unvalidatedContext);
step(`4. expired mandate ${short.ruleId} refused`);

const exactBudget = await pay(first.ruleId, "0.1");
await refused(first.ruleId, payment("0.0000001"), ERROR.overBudget);
const independent = await pay(second.ruleId, "0.5");
step(`5. mandate ${first.ruleId} spent exactly, ${second.ruleId} still pays: ${independent.hash}`);
Object.assign(evidence, {
  insidePayment: inside.hash,
  exactMaxPayment: exactMax.hash,
  exactBudgetPayment: exactBudget.hash,
  independentPayment: independent.hash,
});

// Two payments that each fit, sent together so that one ledger takes both.
let sameLedger: Record<string, unknown> | undefined;
for (let attempt = 1; attempt <= 3 && !sameLedger; attempt++) {
  const rule = await mandate("same-ledger", "1", "0.6");
  const prepared = [
    await prepare(payment("0.6"), asAgent(rule.ruleId, agent, owner)),
    await prepare(payment("0.6"), asAgent(rule.ruleId, agent, agent)),
  ];
  const hashes = await Promise.all(prepared.map(submit));
  const results = await Promise.all(hashes.map(confirm));

  const applied = results.filter((result) => result.success);
  const blocked = results.filter((result) => !result.success);
  assert.equal(applied.length, 1, "exactly one of the two must be applied");
  assert.equal(blocked[0]!.errorCode, ERROR.overBudget);
  if (applied[0]!.ledger === blocked[0]!.ledger) {
    sameLedger = { ledger: applied[0]!.ledger, applied: applied[0]!.hash, failed: blocked[0]!.hash };
  }
}
assert.ok(sameLedger, "the two payments never landed in one ledger; run again");
evidence.sameLedger = sameLedger;
step(`same ledger ${sameLedger.ledger}: one applied, one failed on-chain: ${sameLedger.failed}`);

// A budget that renews, as the app makes one but with a window of seconds instead of a day.
const PERIOD = 12;
const renewing = await createMandate(
  deployment,
  {
    name: "allowance",
    agentPublicKey: agent.rawPublicKey(),
    budget: toStroops("0.5"),
    maxPayment: toStroops("0.5"),
    recipients: [merchant],
    durationLedgers: DAY,
    periodLedgers: PERIOD,
  },
  owner,
);
const spent = await pay(renewing.ruleId, "0.5");
await refused(renewing.ruleId, payment("0.5"), ERROR.overBudget);
assert.equal((await readRule(deployment, renewing.ruleId, owner.publicKey()))!.recent, toStroops("0.5"));
await waitFor(spent.ledger + PERIOD);
const window = (await readRule(deployment, renewing.ruleId, owner.publicKey()))!;
// The contract's own total has not moved yet: it only drops old spends at the next payment.
assert.deepEqual([window.recent, window.spent], [0n, toStroops("0.5")]);
const refilled = await pay(renewing.ruleId, "0.5");
evidence.rollover = { periodLedgers: PERIOD, spent: spent.hash, afterRollover: refilled.hash };
step(`renewing budget: refused inside ${PERIOD} ledgers, paid again after: ${refilled.hash}`);
await endMandate(deployment, renewing.ruleId, owner);

// What the agent's key cannot do.
await refused(0, payment("0.05"), ERROR.unvalidatedContext);
step("agent refused on the owner rule");
await refused(second.ruleId, payment("0.05"), ERROR.unauthorizedSigner, Keypair.random());
step("a key that is not the mandate's signer refused");

const allowance = (token: string): Invocation => ({
  contract: token,
  method: "approve",
  args: [
    new Address(account).toScVal(),
    new Address(stranger).toScVal(),
    xdr.ScVal.scvI128(new xdr.Int128Parts({ hi: 0n, lo: 1n })),
    xdr.ScVal.scvU32(first.validUntil),
  ],
});
await refused(second.ruleId, allowance(Asset.native().contractId(NETWORK_PASSPHRASE)), ERROR.unvalidatedContext);
await refused(
  second.ruleId,
  { contract: account, method: "remove_context_rule", args: [xdr.ScVal.scvU32(first.ruleId)] },
  ERROR.unvalidatedContext,
);
step("calls to another token and to the account's own rules refused");
await refused(second.ruleId, allowance(deployment.usdc), ERROR.anyNotAllowed);
step("approve on USDC refused");

// An authorization that was applied cannot be attached to another transaction.
const once = await prepare(payment("0.1"), asAgent(second.ruleId));
const original = once.operations[0] as { auth?: xdr.SorobanAuthorizationEntry[] };
assert.equal((await send(once)).success, true);
const copy = new TransactionBuilder(await rpcServer.getAccount(owner.publicKey()), {
  fee: BASE_FEE,
  networkPassphrase: NETWORK_PASSPHRASE,
})
  .addOperation(
    Operation.invokeContractFunction({
      contract: deployment.usdc,
      function: "transfer",
      args: payment("0.1").args,
      auth: original.auth!,
    }),
  )
  .setTimeout(60)
  .build();
const replay = await rpcServer.simulateTransaction(copy);
// ExistingValue: the ledger already holds this authorization's nonce.
assert.ok(rpc.Api.isSimulationError(replay) && replay.error.includes("Error(Auth, ExistingValue)"), "must refuse the replay");
step("replayed authorization refused by the ledger");

// The owner's switches: one transaction each.
const throwSwitch = (flow: ReturnType<typeof pauseFlow>) => runFlow(flow, owner);
const paused = await throwSwitch(pauseFlow(deployment, true, owner.publicKey()));
await refused(second.ruleId, payment("0.05"), ERROR.paused);
await throwSwitch(pauseFlow(deployment, false, owner.publicKey()));
step(`paused: mandate refused; unpaused again: ${paused.hash}`);
const frozen = await throwSwitch(freezeFlow(deployment, agent.rawPublicKey(), true, owner.publicKey()));
await refused(second.ruleId, payment("0.05"), ERROR.frozen);
await throwSwitch(freezeFlow(deployment, agent.rawPublicKey(), false, owner.publicKey()));
const thawed = await pay(second.ruleId, "0.05");
step(`agent frozen: refused; unfrozen it pays again: ${thawed.hash}`);
Object.assign(evidence, { paused: paused.hash, frozen: frozen.hash });

// Ending a mandate.
const ended = await endMandate(deployment, second.ruleId, owner);
await refused(second.ruleId, payment("0.05"), ERROR.ruleNotFound);
evidence.mandateEnded = ended.hash;
step(`ended mandate ${second.ruleId} refused: ${ended.hash}`);

writeDeployment({ ...deployment, evidence: { ...deployment.evidence, mandates: evidence } });
console.log("All checks passed. Recorded in deployments/testnet.json");
