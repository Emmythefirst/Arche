/**
 * Checks on testnet that a passkey can own an Arche account: that one is created
 * from a passkey alone, that its owner actions (pause, make and end a mandate)
 * are accepted when the passkey signs them, and that every wrong signature is
 * refused by the contracts.
 *
 * The "device" here is a P-256 key held in this script that answers exactly as a
 * phone or laptop does: authenticator data with the presence and verification
 * flags, client data naming the challenge, and a DER signature over both.
 * A browser test (virtual authenticator) covers the real WebAuthn calls.
 */
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import {
  addBackupFlow,
  addWalletBackupFlow,
  assertionXdr,
  createMandateFlow,
  endMandateFlow,
  instantiate,
  keyFromEnv,
  pauseFlow,
  passkeySigner,
  publicKeyFromSpki,
  readPaused,
  removeOwnerFlow,
  requireDeployment,
  runFlow,
  toStroops,
  topUp,
  usdcHeld,
  withdrawFlow,
} from "@arche/core";
import type { Deployment, OwnerAuthorizer, PasskeyAssertion } from "@arche/core";
import { readRule, readRuleCount } from "@arche/core";
import { Keypair } from "@stellar/stellar-sdk";

const deployment = requireDeployment();
const verifier = deployment.contracts.webauthnVerifier?.id;
if (!verifier) throw new Error("Run `pnpm deploy:passkey` first");
// Whoever pays the fees: here the testnet key in .env, in the app a server key.
const sponsor = keyFromEnv("OWNER_SECRET");
const step = (message: string) => console.log(`- ${message}`);

const FLAGS = { present: 0x01, verified: 0x04 };

/** A phone or laptop with one passkey. */
function device(rpId = "arche.example") {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const point = publicKeyFromSpki(new Uint8Array(publicKey.export({ type: "spki", format: "der" })));
  return {
    point,
    /** What the device answers to a challenge. `flags` and `challenge` can be made wrong on purpose. */
    answer(digest: Uint8Array, flags = FLAGS.present | FLAGS.verified, challenge = digest): PasskeyAssertion {
      const clientDataJSON = Buffer.from(
        JSON.stringify({
          type: "webauthn.get",
          challenge: Buffer.from(challenge).toString("base64url"),
          origin: `https://${rpId}`,
          crossOrigin: false,
        }),
      );
      const authenticatorData = Buffer.concat([
        createHash("sha256").update(rpId).digest(),
        Buffer.from([flags]),
        Buffer.from([0, 0, 0, 1]),
      ]);
      const signed = Buffer.concat([authenticatorData, createHash("sha256").update(clientDataJSON).digest()]);
      return {
        authenticatorData,
        clientDataJSON,
        signature: new Uint8Array(sign("sha256", signed, { key: privateKey, dsaEncoding: "der" })),
      };
    },
  };
}

function authorizerFor(owner: ReturnType<typeof device>, answer = owner.answer): OwnerAuthorizer {
  return {
    signer: passkeySigner(verifier!, owner.point),
    sign: async (digest) => assertionXdr(answer(digest)),
  };
}

const passkey = device();
const credentialId = randomBytes(32);

// 1. An account from a passkey alone.
const salt = createHash("sha256").update(Buffer.concat([Buffer.from("arche-account:"), credentialId])).digest();
const created = await instantiate(sponsor, deployment.contracts.account.wasmHash, [passkeySigner(verifier, passkey.point)], salt);
step(`created account ${created.id} owned by a passkey: ${created.tx}`);

const mine: Deployment = {
  ...deployment,
  contracts: { ...deployment.contracts, account: { ...deployment.contracts.account, id: created.id, owner: "" } },
};
const owner = authorizerFor(passkey);
const rules = await readRuleCount(mine, sponsor.publicKey());
assert.equal(rules, 1, "a new account has only its owner rule");

// 2. The passkey's signature is accepted for an owner action.
assert.equal(await readPaused(mine, sponsor.publicKey()), false);
await runFlow(pauseFlow(mine, true, sponsor.publicKey(), owner), sponsor);
assert.equal(await readPaused(mine, sponsor.publicKey()), true);
await runFlow(pauseFlow(mine, false, sponsor.publicKey(), owner), sponsor);
assert.equal(await readPaused(mine, sponsor.publicKey()), false);
step("the passkey paused and resumed the account");

// 3. A mandate: two owner transactions, both approved by the passkey.
const agent = Keypair.random();
const terms = {
  name: "passkey-check",
  agentPublicKey: agent.rawPublicKey(),
  budget: toStroops("1"),
  maxPayment: toStroops("0.5"),
  recipients: [keyFromEnv("MERCHANT_SECRET").publicKey()],
  durationLedgers: 720,
};
const made = await runFlow(createMandateFlow(mine, terms, sponsor.publicKey(), owner), sponsor);
const rule = await readRule(mine, made.ruleId, sponsor.publicKey());
assert.ok(rule, "the mandate is on the account");
step(`the passkey made mandate ${made.ruleId}: ${made.tx}`);
await runFlow(endMandateFlow(mine, made.ruleId, sponsor.publicKey(), owner), sponsor);
assert.equal(await readRuleCount(mine, sponsor.publicKey()), 1);
step("the passkey ended it");

// 4. Everything else is refused.
async function refused(label: string, authorizer: OwnerAuthorizer) {
  await assert.rejects(runFlow(pauseFlow(mine, true, sponsor.publicKey(), authorizer), sponsor), label);
  assert.equal(await readPaused(mine, sponsor.publicKey()), false, `${label}: nothing may change`);
}
const stranger = device();
await refused("another device's passkey", authorizerFor(stranger));
await refused("a device that did not verify the user", authorizerFor(passkey, (digest) => passkey.answer(digest, FLAGS.present)));
await refused("a device that signed another challenge", authorizerFor(passkey, (digest) => passkey.answer(digest, undefined, randomBytes(32))));
await refused("a signature made for a different account", {
  signer: passkeySigner(verifier, passkey.point),
  sign: async (digest) => assertionXdr(passkey.answer(createHash("sha256").update(digest).digest())),
});
// The owner's passkey does not own someone else's account.
const theirs = await instantiate(sponsor, deployment.contracts.account.wasmHash, [passkeySigner(verifier, stranger.point)], randomBytes(32));
const notMine: Deployment = { ...mine, contracts: { ...mine.contracts, account: { ...mine.contracts.account, id: theirs.id } } };
await assert.rejects(runFlow(pauseFlow(notMine, true, sponsor.publicKey(), authorizerFor(passkey)), sponsor));
assert.equal(await readPaused(notMine, sponsor.publicKey()), false);
step("refused: another passkey, no user verification, a different challenge, a different digest, another account");

// 5. A backup: a second passkey as a second owner, so losing one device is not losing the account.
const second = device();
const backup = await runFlow(addBackupFlow(mine, "backup", second.point, sponsor.publicKey(), owner), sponsor);
assert.ok(backup.ruleId > 0, "the backup has an owner rule of its own");
assert.equal(await readRuleCount(mine, sponsor.publicKey()), 2);
step(`the first passkey added a backup passkey as owner rule ${backup.ruleId}: ${backup.tx}`);

const backupOwner: OwnerAuthorizer = { ...authorizerFor(second), ruleId: backup.ruleId };
await runFlow(pauseFlow(mine, true, sponsor.publicKey(), backupOwner), sponsor);
assert.equal(await readPaused(mine, sponsor.publicKey()), true);
await runFlow(pauseFlow(mine, false, sponsor.publicKey(), backupOwner), sponsor);
step("the backup alone paused and resumed the account");

// Each passkey is good only on its own rule.
await assert.rejects(runFlow(pauseFlow(mine, true, sponsor.publicKey(), { ...authorizerFor(second), ruleId: 0 }), sponsor));
await assert.rejects(runFlow(pauseFlow(mine, true, sponsor.publicKey(), { ...authorizerFor(passkey), ruleId: backup.ruleId }), sponsor));
await assert.rejects(runFlow(pauseFlow(mine, true, sponsor.publicKey(), { ...authorizerFor(stranger), ruleId: backup.ruleId }), sponsor));
assert.equal(await readPaused(mine, sponsor.publicKey()), false);
step("refused: the backup on the first rule, the first on the backup's, a stranger on either");

// The device that held the first passkey is lost: the backup removes it.
await runFlow(removeOwnerFlow(mine, 0, sponsor.publicKey(), backupOwner), sponsor);
assert.equal(await readRuleCount(mine, sponsor.publicKey()), 1);
await assert.rejects(runFlow(pauseFlow(mine, true, sponsor.publicKey(), owner), sponsor));
await runFlow(pauseFlow(mine, true, sponsor.publicKey(), backupOwner), sponsor);
assert.equal(await readPaused(mine, sponsor.publicKey()), true);
await runFlow(pauseFlow(mine, false, sponsor.publicKey(), backupOwner), sponsor);
step("the backup removed the lost passkey: it is refused now, and the backup still works");

// 6. A Stellar wallet as another owner. It signs its own transactions, under its own rule.
const wallet = keyFromEnv("AGENT_SECRET"); // a funded Stellar account standing in for a wallet
const bystander = keyFromEnv("MERCHANT_SECRET");
const walletRule = await runFlow(addWalletBackupFlow(mine, "wallet", wallet.publicKey(), sponsor.publicKey(), backupOwner), sponsor);
assert.equal(await readRuleCount(mine, sponsor.publicKey()), 2);
step(`the passkey added a Stellar wallet as owner rule ${walletRule.ruleId}: ${walletRule.tx}`);

await runFlow(pauseFlow(mine, true, wallet.publicKey(), { ruleId: walletRule.ruleId }), wallet);
assert.equal(await readPaused(mine, sponsor.publicKey()), true);
await runFlow(pauseFlow(mine, false, wallet.publicKey(), { ruleId: walletRule.ruleId }), wallet);
assert.equal(await readPaused(mine, sponsor.publicKey()), false);
step("the wallet alone paused and resumed the account");

await assert.rejects(runFlow(pauseFlow(mine, true, wallet.publicKey(), { ruleId: backup.ruleId }), wallet), "the wallet is not the passkey's rule");
await assert.rejects(runFlow(pauseFlow(mine, true, bystander.publicKey(), { ruleId: walletRule.ruleId }), bystander), "another wallet on the wallet's rule");
await assert.rejects(runFlow(pauseFlow(mine, true, wallet.publicKey(), { ruleId: 0 }), wallet), "a rule that no longer exists");
assert.equal(await readPaused(mine, sponsor.publicKey()), false);
step("refused: the wallet on the passkey's rule, another wallet on the wallet's, the wallet on a removed rule");

await runFlow(removeOwnerFlow(mine, backup.ruleId, wallet.publicKey(), { ruleId: walletRule.ruleId }), wallet);
assert.equal(await readRuleCount(mine, sponsor.publicKey()), 1);
await assert.rejects(runFlow(pauseFlow(mine, true, sponsor.publicKey(), backupOwner), sponsor));
step("the wallet removed the passkey that held the other rule: the passkey is refused now");

// 7. Sending money out. The account has no USDC yet, so the sponsor gives it some.
await topUp(mine, sponsor, toStroops("3"));
const held = (who: string) => usdcHeld(mine, who, sponsor.publicKey());
const account = mine.contracts.account.id;
const shop = keyFromEnv("MERCHANT_SECRET").publicKey(); // has a USDC trustline
assert.equal(await held(account), toStroops("3"));

// The wallet is the account's only owner now, on its own rule, and sends money out.
const before = await held(shop);
const sent = await runFlow(withdrawFlow(mine, shop, toStroops("1.25"), wallet.publicKey(), { ruleId: walletRule.ruleId }), wallet);
assert.equal(await held(account), toStroops("1.75"));
assert.equal((await held(shop)) - before, toStroops("1.25"));
step(`the wallet owner sent 1.25 USDC out of the account: ${sent.hash}`);

// More than the account holds, and a destination that cannot hold USDC, are refused and change nothing.
await assert.rejects(runFlow(withdrawFlow(mine, shop, toStroops("50"), wallet.publicKey(), { ruleId: walletRule.ruleId }), wallet));
await assert.rejects(runFlow(withdrawFlow(mine, Keypair.random().publicKey(), toStroops("1"), wallet.publicKey(), { ruleId: walletRule.ruleId }), wallet));
assert.equal(await held(account), toStroops("1.75"));
step("refused: more than it holds, and an address that cannot hold USDC");

// A passkey owner sends out too: the wallet adds one back, and the sponsor pays the fee.
const returning = device();
const added = await runFlow(addBackupFlow(mine, "second", returning.point, wallet.publicKey(), { ruleId: walletRule.ruleId }), wallet);
const viaPasskey = await runFlow(withdrawFlow(mine, shop, toStroops("0.25"), sponsor.publicKey(), { ...authorizerFor(returning), ruleId: added.ruleId }), sponsor);
assert.equal(await held(account), toStroops("1.5"));
step(`a passkey owner sent 0.25 USDC out, with the sponsor paying the fee: ${viaPasskey.hash}`);

console.log("All passkey checks passed.");
