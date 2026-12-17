/**
 * Who the addresses belong to. We maintain this list ourselves; it is not a
 * reputation service. An address that is not on it is "unrecognized".
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fromRoot } from "@arche/core";

/** "unknown": we know what it calls itself and nothing more. */
export type Trust = "verified" | "new" | "unknown";

export interface Merchant {
  address: string;
  name: string;
  trust: Trust;
  /** What it sells, in a few words. */
  sells: string;
}

export type Registry = ReadonlyMap<string, Merchant>;

const path = () => fromRoot("deployments", "merchants.json");

export function toRegistry(merchants: Merchant[]): Registry {
  return new Map(merchants.map((merchant) => [merchant.address, merchant]));
}

export function loadRegistry(): Registry {
  return toRegistry(existsSync(path()) ? (JSON.parse(readFileSync(path(), "utf8")) as Merchant[]) : []);
}

export function saveRegistry(merchants: Merchant[]): void {
  writeFileSync(path(), JSON.stringify(merchants, null, 2) + "\n");
}
