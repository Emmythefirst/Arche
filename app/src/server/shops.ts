import "server-only";
import { keyFromEnv } from "@arche/core";
import type { Deployment } from "@arche/core";
import { startShops } from "@arche/agent/shop-server";
import { PRODUCTS, SHOPS } from "@arche/agent/shops";
import type { Shop } from "@arche/agent/shops";
import { createFacilitator } from "@arche/backend/facilitator";
import { registry } from "./context";

const shared = globalThis as unknown as { archeShops?: Promise<{ url: string }> };

/** The test services, started the first time the demo agent needs them. */
export function testShops(current: Deployment): Promise<{ url: string }> {
  shared.archeShops ??= (async () => {
    const listed = [...registry().values()];
    const addresses = Object.fromEntries(
      SHOPS.map((shop) => {
        const merchant = listed.find((entry) => entry.name === shop.name);
        if (!merchant) throw new Error("The service list is missing entries. Run `pnpm setup:testnet`.");
        return [shop.id, merchant.address];
      }),
    ) as Record<Shop["id"], string>;
    const facilitator = createFacilitator(
      keyFromEnv("FACILITATOR_SECRET").secret(),
      current.contracts.spendingLimitPolicy.id,
    );
    return startShops(addresses, facilitator);
  })();
  return shared.archeShops;
}

/**
 * A recorded address of one of our services, pointed at where they run now.
 * Undefined for anything that is not one of ours.
 */
export async function ourUrl(current: Deployment, recorded: string): Promise<string | undefined> {
  const { pathname } = new URL(recorded);
  if (!Object.values(PRODUCTS).some((product) => product.path === pathname)) return undefined;
  return (await testShops(current)).url + pathname;
}
