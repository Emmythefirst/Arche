/** Runs the test shops on this machine. */
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { FacilitatorClient } from "@x402/core/server";
import { createMerchant } from "./merchant.ts";
import { shopRoutes } from "./shops.ts";
import type { Shop } from "./shops.ts";

export async function startShops(addresses: Record<Shop["id"], string>, facilitator: FacilitatorClient) {
  const server = createMerchant(addresses.chainlens, facilitator, shopRoutes(addresses)).listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () => void server.close(),
  };
}
