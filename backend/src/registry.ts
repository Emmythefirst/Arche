/**
 * Who the addresses belong to. We maintain this list ourselves; it is not a
 * reputation service. An address that is not on it is "unrecognized".
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

export type Trust = "verified" | "new" | "unknown";

export interface Merchant {
  address: string;
  name: string;
  trust: Exclude<Trust, "unknown">;
}

export type Registry = ReadonlyMap<string, Merchant>;

const PATH = new URL("../../deployments/merchants.json", import.meta.url);

export function toRegistry(merchants: Merchant[]): Registry {
  return new Map(merchants.map((merchant) => [merchant.address, merchant]));
}

export function loadRegistry(): Registry {
  return toRegistry(existsSync(PATH) ? (JSON.parse(readFileSync(PATH, "utf8")) as Merchant[]) : []);
}

export function saveRegistry(merchants: Merchant[]): void {
  writeFileSync(PATH, JSON.stringify(merchants, null, 2) + "\n");
}
