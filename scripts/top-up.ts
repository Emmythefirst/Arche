/**
 * Tops the account up with testnet USDC from the owner key in .env, so agents
 * have something to spend. It works for any copy of the app, since the money is
 * on testnet and the key only needs to hold USDC.
 *
 *   pnpm top-up        brings the account to 10 USDC
 *   pnpm top-up 25     brings it to 25 USDC
 *
 * It tops up TO that amount: if the account already holds it, nothing is sent.
 */
import { keyFromEnv, requireDeployment, toStroops, topUp, usdcHeld } from "@arche/core";
import { usd } from "../backend/src/format.ts";

const argument = process.argv[2] ?? "10";
let target: bigint;
try {
  target = toStroops(argument);
} catch {
  target = 0n;
}
if (target <= 0n || target > toStroops("1000")) {
  console.error(`"${argument}" is not an amount between 0 and 1,000 USDC. Example: pnpm top-up 25`);
  process.exit(1);
}

const deployment = requireDeployment();
const owner = keyFromEnv("OWNER_SECRET");
const account = deployment.contracts.account.id;
const held = (holder: string) => usdcHeld(deployment, holder, owner.publicKey());

const before = await held(account);
console.log(`The account holds ${usd(before)}.`);
if (before >= target) {
  console.log(`That is already ${usd(target)} or more, so nothing was sent.`);
  process.exit(0);
}

const needed = target - before;
const available = await held(owner.publicKey());
if (available < needed) {
  console.error(
    `The owner key in .env holds ${usd(available)} but ${usd(needed)} is needed. ` +
      "Run `pnpm setup:testnet` to buy it more testnet USDC, or ask for a smaller amount.",
  );
  process.exit(1);
}

await topUp(deployment, owner, target);
console.log(`Sent ${usd(needed)}. The account now holds ${usd(await held(account))}.`);
