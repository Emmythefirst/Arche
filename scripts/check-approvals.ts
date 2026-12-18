/**
 * Checks on testnet that an approval pays what was approved, once. Creates its
 * own mandate and approvals. Run `pnpm deploy:testnet` first.
 */
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import {
  Rejected,
  confirm,
  createApproval,
  createMandate,
  keyFromEnv,
  prepare,
  requireDeployment,
  rpcServer,
  ruleSigner,
  submit,
  toStroops,
  topUp,
  transfer,
  writeDeployment,
} from "@arche/core";

const ERROR = { unvalidatedContext: 3002, aboveMax: 4005, wrongPayment: 4205, alreadyUsed: 4206 };

const owner = keyFromEnv("OWNER_SECRET");
const agent = keyFromEnv("AGENT_SECRET");
const merchant = keyFromEnv("MERCHANT_SECRET").publicKey();
const deployment = requireDeployment();
const account = deployment.contracts.account.id;
const step = (message: string) => console.log(`- ${message}`);

await topUp(deployment, owner, toStroops("5"));

const payment = (amount: string, to = merchant) => transfer(deployment.usdc, account, to, toStroops(amount));
const signers = (ruleId: number, source = owner) => ({ source, smartAccount: ruleSigner(deployment, agent, ruleId) });

async function refused(ruleId: number, amount: string, code: number, to = merchant) {
  await assert.rejects(
    prepare(payment(amount, to), signers(ruleId)),
    (error) => error instanceof Rejected && error.code === code,
    `expected rule ${ruleId} to refuse ${amount} USDC with #${code}`,
  );
}

const approve = (amount: string, durationLedgers = 120) =>
  createApproval(
    deployment,
    { agentPublicKey: agent.rawPublicKey(), recipient: merchant, amount: toStroops(amount), durationLedgers },
    owner,
  );

const mandate = await createMandate(
  deployment,
  {
    name: "needs-approval",
    agentPublicKey: agent.rawPublicKey(),
    budget: toStroops("1"),
    maxPayment: toStroops("0.5"),
    recipients: [merchant],
    durationLedgers: 17_280,
  },
  owner,
);
await refused(mandate.ruleId, "0.8", ERROR.aboveMax);
step(`mandate ${mandate.ruleId} refused 0.8 USDC: above its max of 0.5`);

const approval = await approve("0.8");
step(`owner approved that payment once, as rule ${approval.ruleId}: ${approval.tx}`);
await refused(approval.ruleId, "0.4", ERROR.wrongPayment);
await refused(approval.ruleId, "0.8", ERROR.wrongPayment, owner.publicKey());
step("a smaller amount and another recipient refused");

// Two copies, each valid alone, sent together.
const copies = [
  await prepare(payment("0.8"), signers(approval.ruleId, owner)),
  await prepare(payment("0.8"), signers(approval.ruleId, agent)),
];
console.log(`  fee of an approved payment: ${copies[0]!.fee} stroops`);
const results = await Promise.all((await Promise.all(copies.map(submit))).map(confirm));
const paid = results.filter((result) => result.success);
const blocked = results.filter((result) => !result.success);
assert.equal(paid.length, 1, "exactly one copy must pay");
assert.equal(blocked[0]!.errorCode, ERROR.alreadyUsed);
step(`paid once: ${paid[0]!.hash}; the other copy failed on the ledger: ${blocked[0]!.hash}`);

await refused(approval.ruleId, "0.8", ERROR.alreadyUsed);
step("paying again refused");

// Long enough to survive a slow network between the two owner transactions.
const short = await approve("0.1", 20);
while ((await rpcServer.getLatestLedger()).sequence <= short.validUntil) await sleep(2_000);
await refused(short.ruleId, "0.1", ERROR.unvalidatedContext);
step(`unused approval ${short.ruleId} lapsed`);

writeDeployment({
  ...deployment,
  evidence: {
    ...deployment.evidence,
    approvals: { approved: approval.tx, paid: paid[0]!.hash, secondCopyFailed: blocked[0]!.hash },
  },
});
console.log("All checks passed. Recorded in deployments/testnet.json");
