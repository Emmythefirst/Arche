/**
 * The services our demo agent buys from. All are ours, served by one test
 * server, and return made-up data; the names are those of the design. Each is
 * paid at its own address, so a mandate can list some and not others.
 */
import type { PaidRoute } from "./merchant.ts";

export interface Shop {
  id: "chainlens" | "signal" | "plainwire" | "mapfeed" | "quickstats";
  name: string;
  trust: "verified" | "new" | "unknown";
  /** What it sells, in a few words. */
  sells: string;
  /** The key in .env whose address it is paid at. */
  key:
    | "MERCHANT_SECRET"
    | "SIGNALBOARD_SECRET"
    | "PLAINWIRE_SECRET"
    | "MAPFEED_SECRET"
    | "UNLISTED_MERCHANT_SECRET";
}

export const SHOPS: Shop[] = [
  { id: "chainlens", name: "Chainlens", trust: "verified", sells: "Token emissions data", key: "MERCHANT_SECRET" },
  { id: "signal", name: "Signalboard API", trust: "verified", sells: "Uptime signals", key: "SIGNALBOARD_SECRET" },
  { id: "plainwire", name: "Plainwire News", trust: "verified", sells: "Headlines", key: "PLAINWIRE_SECRET" },
  { id: "mapfeed", name: "Mapfeed Geo", trust: "new", sells: "Node location data", key: "MAPFEED_SECRET" },
  {
    id: "quickstats",
    name: "quickstats.xyz",
    trust: "unknown",
    sells: "Unlisted stats service",
    key: "UNLISTED_MERCHANT_SECRET",
  },
];

interface Product {
  shop: Shop["id"];
  path: string;
  price: string;
  /** What is bought. It ends up in the receipt, after "for". */
  description: string;
}

export const PRODUCTS = {
  uptime: { shop: "signal", path: "/signal/uptime", price: "$0.25", description: "uptime signals on 4 DePIN projects" },
  headlines: {
    shop: "plainwire",
    path: "/plainwire/headlines",
    price: "$0.15",
    description: "headlines on 2 DePIN projects",
  },
  network: { shop: "quickstats", path: "/quickstats/network", price: "$0.90", description: "network stats" },
  emissions: {
    shop: "chainlens",
    path: "/chainlens/emissions",
    price: "$0.40",
    description: "token emissions data on 5 DePIN projects",
  },
  history: {
    shop: "chainlens",
    path: "/chainlens/history",
    price: "$2.40",
    description: "the full emissions history (2,100 rows)",
  },
  locations: { shop: "mapfeed", path: "/mapfeed/locations", price: "$0.30", description: "node location data" },
} satisfies Record<string, Product>;

/** `addresses` maps each shop to where it is paid. */
export function shopRoutes(addresses: Record<Shop["id"], string>): PaidRoute[] {
  return Object.values(PRODUCTS).map((product) => ({
    path: product.path,
    price: product.price,
    description: product.description,
    payTo: addresses[product.shop],
    body: () => ({ status: "complete", data: `test data: ${product.description}` }),
  }));
}
