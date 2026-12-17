/** What one agent has done, from its receipts. No scores. */
import type { Receipt } from "./receipts.ts";

export interface AgentStats {
  payments: number;
  refused: number;
  average: bigint;
  /** Share of payments that went to a recognized service; null before any. */
  recognized: number | null;
}

export function agentStats(receipts: Receipt[]): AgentStats {
  const paid = receipts.filter((r) => r.status === "paid");
  const total = paid.reduce((sum, r) => sum + (r.amount ?? 0n), 0n);
  const known = paid.filter((r) => r.merchant.trust !== "unknown").length;
  return {
    payments: paid.length,
    refused: receipts.filter((r) => r.status === "blocked").length,
    average: paid.length ? total / BigInt(paid.length) : 0n,
    recognized: paid.length ? Math.round((100 * known) / paid.length) : null,
  };
}
