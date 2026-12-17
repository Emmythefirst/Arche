/**
 * One day's work for the demo agent, the story the design tells: it buys inside
 * its mandate, tries a service that is not listed, and asks for something above
 * the per-payment max. The command-line demo and the app's live demo both run
 * exactly this.
 */
import { PRODUCTS } from "./shops.ts";

export const DEMO_MANDATE = {
  task: "Research 20 DePIN projects",
  budget: "5",
  maxPayment: "1",
  durationLedgers: 17_280,
  shops: ["chainlens", "signal", "plainwire", "mapfeed"],
} as const;

export interface Step {
  path: string;
  /** Shown while the agent is at it. */
  ask: string;
  expect: "paid" | "blocked";
}

const step = (product: keyof typeof PRODUCTS, ask: string, expect: Step["expect"] = "paid"): Step => ({
  path: PRODUCTS[product].path,
  ask,
  expect,
});

export const STORY: Step[] = [
  step("uptime", "Atlas asks Signalboard API for uptime signals…"),
  step("headlines", "Atlas asks Plainwire News for headlines…"),
  step("network", "Atlas tries quickstats.xyz for network stats…", "blocked"),
  step("emissions", "Atlas asks Chainlens for token emissions…"),
  step("history", "Atlas asks Chainlens for the full emissions history…", "blocked"),
  step("locations", "Atlas asks Mapfeed Geo for node locations…"),
  step("emissions", "Atlas asks Chainlens for one more dataset…"),
  step("emissions", "Atlas asks Chainlens to check the dataset again…"),
];
