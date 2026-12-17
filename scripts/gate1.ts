/**
 * Gate 1, part one: checks on testnet that the smart account's rules do what we
 * rely on. Run `pnpm deploy:testnet --fresh` first for untouched budgets.
 * Records the transaction hashes in deployments/testnet.json.
 */
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
import {
  Rejected,
  addTokenRule,
  invoke,
  keyFromEnv,
  prepare,
  removeRule,
  requireDeployment,
  rpcServer,
  send,
  spendingLimitParams,
  toStroops,
  transfer,
  writeDeployment,
} from "@arche/core";
import type { RuleSigner } from "@arche/core";

const ERROR = { ruleNotFound: 3000, unvalidatedContext: 3002, overLimit: 3221 };
/** Total rules to create, including the owner rule and the first agent rule. */
const TARGET_RULES = 10;

const owner = keyFromEnv("OWNER_SECRET");
const agent = keyFromEnv("AGENT_SECRET");
const merchant = keyFromEnv("MERCHANT_SECRET").publicKey();

const deployment = requireDeployment();
const { account, ed25519Verifier, spendingLimitPolicy } = deployment.contracts;

const ruleSigner = (ruleId: number, key = agent): RuleSigner => ({
  account: account.id,
  verifier: ed25519Verifier.id,
  key,
  ruleId,
});

const payment = (amount: string) => transfer(deployment.usdc, account.id, merchant, toStroops(amount));

const asAgent = (ruleId: number, source = owner) => ({ source, smartAccount: ruleSigner(ruleId) });

async function pay(ruleId: number, amount: string): Promise<string> {
  return (await invoke(payment(amount), asAgent(ruleId))).hash;
}

async function refused(ruleId: number, amount: string, code: number, key = agent): Promise<number> {
  await assert.rejects(
    prepare(payment(amount), { source: owner, smartAccount: ruleSigner(ruleId, key) }),
    (error) => error instanceof Rejected && error.code === code,
    `expected rule ${ruleId} to refuse ${amount} USDC with #${code}`,
  );
  return code;
}

async function addRule(name: string, limit: string, validFor: number) {
  const validUntil = (await rpcServer.getLatestLedger()).sequence + validFor;
  const sent = await invoke(
    addTokenRule(account.id, {
      token: deployment.usdc,
      name,
      validUntil,
      verifier: ed25519Verifier.id,
      signerPublicKey: agent.rawPublicKey(),
      policies: [{ address: spendingLimitPolicy.id, params: spendingLimitParams(toStroops(limit), 17_280) }],
    }),
    // Only the owner rule (0) can change the account's rules.
    { source: owner, smartAccount: ruleSigner(0, owner) },
  );
  return { id: (sent.result as { id: number }).id, tx: sent.hash, validUntil };
}

const step = (message: string) => console.log(`- ${message}`);
const evidence: Record<string, unknown> = { account: account.id, ranAt: new Date().toISOString() };

// 1. Rule 1 has a limit of 5 USDC: a payment inside it succeeds, one beyond it does not.
evidence.payment = await pay(1, "2");
step(`paid 2 USDC under rule 1: ${evidence.payment}`);
step(`4 USDC more refused in simulation with #${await refused(1, "4", ERROR.overLimit)}`);

// 2. The same limit at the ledger itself. Both payments of 2 USDC fit what is
// left (3), so both are prepared; only one can be applied.
const first = await prepare(payment("2"), asAgent(1, owner));
const second = await prepare(payment("2"), asAgent(1, agent));
const applied = await send(first);
const blocked = await send(second);
assert.equal(applied.success, true);
assert.equal(blocked.success, false, "the second payment must fail on the ledger");
assert.equal(blocked.errorCode, ERROR.overLimit);
evidence.overLimitFailedOnLedger = blocked.hash;
step(`over-limit payment failed on the ledger with #${blocked.errorCode}: ${blocked.hash}`);

// 3. Many rules on one account, each with its own budget.
const rules: Awaited<ReturnType<typeof addRule>>[] = [];
for (let n = 3; n <= TARGET_RULES; n++) rules.push(await addRule(`task-${n}`, "1", 17_280));
evidence.rulesAdded = rules;
step(`added ${rules.length} rules (ids ${rules[0]!.id} to ${rules.at(-1)!.id}), ${TARGET_RULES} on the account`);

const [ruleA, ruleB] = rules as [(typeof rules)[number], (typeof rules)[number]];
const paymentA = await pay(ruleA.id, "1");
step(`rule ${ruleA.id} paid 1 USDC and is now spent: ${paymentA}`);
await refused(ruleA.id, "0.1", ERROR.overLimit);
const paymentB = await pay(ruleB.id, "1");
step(`rule ${ruleB.id} still has its own budget: ${paymentB}`);
evidence.twoRulesPaid = { [ruleA.id]: paymentA, [ruleB.id]: paymentB };

// 4. Expiry, removal and the limits of the agent's key.
const unspent = rules[2]!;
await refused(0, "0.1", ERROR.unvalidatedContext);
step("agent key refused on the owner rule");

const shortLived = await addRule("short-lived", "1", 5);
while ((await rpcServer.getLatestLedger()).sequence <= shortLived.validUntil) await sleep(3_000);
await refused(shortLived.id, "0.1", ERROR.unvalidatedContext);
step(`expired rule ${shortLived.id} refused`);

const removal = await invoke(removeRule(account.id, unspent.id), { source: owner, smartAccount: ruleSigner(0, owner) });
await refused(unspent.id, "0.1", ERROR.ruleNotFound);
step(`removed rule ${unspent.id} refused: ${removal.hash}`);
evidence.ruleRemoved = removal.hash;

writeDeployment({ ...deployment, gate1: { ...deployment.gate1, rules: evidence } });
console.log("All checks passed. Recorded in deployments/testnet.json");
