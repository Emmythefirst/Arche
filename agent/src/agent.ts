/**
 * A scripted agent: it buys a list of things with whatever budget its mandate
 * allows. It is not an AI; it stands in for one so that the payment path can be
 * run the same way every time. It retries an answer marked incomplete, and it
 * reports a refusal without trying to get around it.
 */
import type { PaymentResult } from "@arche/core";

export type Buy = (url: string) => Promise<PaymentResult>;

export interface Attempt {
  url: string;
  result: PaymentResult;
}

/** How many times in all the agent buys something that keeps coming back incomplete. */
export const MAX_TRIES = 3;

/** The body is data from a third party: only its `status` field is looked at. */
function incomplete(body: string): boolean {
  try {
    return (JSON.parse(body) as { status?: unknown }).status === "incomplete";
  } catch {
    return false;
  }
}

export async function runAgent(urls: string[], buy: Buy, report: (attempt: Attempt) => void): Promise<Attempt[]> {
  const attempts: Attempt[] = [];
  for (const url of urls) {
    for (let tries = 1; tries <= MAX_TRIES; tries++) {
      const result = await buy(url);
      attempts.push({ url, result });
      report({ url, result });
      if (result.status !== "paid" || !incomplete(result.body)) break;
    }
  }
  return attempts;
}
