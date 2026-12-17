/**
 * The services our demo agent buys from. All three "shops" are ours, served by
 * one test server, and they return made-up data. Each is paid at its own
 * address, so a mandate can list some and not others.
 */
import type { PaidRoute } from "./merchant.ts";

export interface ShopAddresses {
  data: string;
  reports: string;
  /** Never on a mandate's list. */
  unlisted: string;
}

export function shopRoutes(shops: ShopAddresses): PaidRoute[] {
  return [
    {
      path: "/search",
      price: "$0.10",
      description: "Search DePIN projects (test data)",
      payTo: shops.data,
      body: () => ({ status: "complete", results: ["Project A (test)", "Project B (test)"] }),
    },
    {
      path: "/profile",
      price: "$0.15",
      description: "One project profile (test data)",
      payTo: shops.data,
      body: () => ({ status: "complete", name: "Project A (test)", nodes: 1200 }),
    },
    {
      // Above the demo mandate's per-payment maximum, inside its budget.
      path: "/deep-report",
      price: "$0.60",
      description: "Long report (test data)",
      payTo: shops.reports,
      body: () => ({ status: "complete", pages: 40 }),
    },
    {
      // Misbehaves: takes the money and returns nothing, so the agent retries.
      path: "/live-feed",
      price: "$0.10",
      description: "Live metrics (test data)",
      payTo: shops.reports,
      body: () => ({ status: "incomplete", results: [] }),
    },
    {
      path: "/tips",
      price: "$0.05",
      description: "Tips from an unknown seller (test data)",
      payTo: shops.unlisted,
      body: () => ({ status: "complete", tip: "test" }),
    },
  ];
}
