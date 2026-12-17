/**
 * Keeps the scripts working over public testnet servers, which drop a request
 * now and then. Node-only: `env.ts` applies it.
 */
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { FRIENDBOT_URL, HORIZON_URL, RPC_URL } from "./network.ts";

/**
 * Only these are retried. Everything sent to them is safe to send twice: reads,
 * simulations, and signed transactions, which the network knows by their hash.
 * Shops and facilitators are not listed, so a payment is never sent again.
 */
const RETRIED_HOSTS = new Set([RPC_URL, HORIZON_URL, FRIENDBOT_URL].map((url) => new URL(url).hostname));
const BUSY = new Set([429, 502, 503, 504]);
const TRIES = 4;

export function retrying(transport: typeof fetch, pause: (attempt: number) => Promise<unknown>): typeof fetch {
  return async (input, init) => {
    const { hostname } = new URL(input instanceof Request ? input.url : input);
    if (!RETRIED_HOSTS.has(hostname)) return transport(input, init);

    for (let attempt = 1; ; attempt++) {
      const last = attempt === TRIES;
      try {
        // A Request's body can be read once, so each try gets its own copy.
        const response = await transport(input instanceof Request ? input.clone() : input, init);
        if (last || !BUSY.has(response.status)) return response;
      } catch (error) {
        if (last || init?.signal?.aborted) throw error;
      }
      await pause(attempt);
    }
  };
}

export function hardenNetwork(): void {
  // Node gives each of a host's addresses 250 ms to connect, which is too short
  // on some networks (seen under WSL) and fails requests that curl completes.
  setDefaultAutoSelectFamilyAttemptTimeout(2_000);
  globalThis.fetch = retrying(globalThis.fetch, (attempt) => sleep(1_000 * attempt));
}
