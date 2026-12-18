/** Sending money out of the account: an owner action, like any other, approved by whoever owns it. */
import { transfer } from "./calls.ts";
import type { Deployment } from "./deployments.ts";
import { ownerCall } from "./owner.ts";
import type { OwnerAuthority } from "./owner.ts";

/**
 * Sends `amount` USDC from the account to `to`. The account's owner rules cover
 * any call, so this needs no mandate; an agent's rules cannot do it.
 */
export function withdrawFlow(deployment: Deployment, to: string, amount: bigint, source: string, authority?: OwnerAuthority) {
  const account = deployment.contracts.account.id;
  return ownerCall(account, source, transfer(deployment.usdc, account, to, amount), authority);
}
