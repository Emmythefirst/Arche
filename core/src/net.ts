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
/** Statuses a `Response` may not carry a body with. */
const BODILESS = new Set([204, 205, 304]);
/** The RPC's JSON-RPC error "preflight queue full; retry later", sent with status 200. */
const RPC_QUEUE_FULL = -32004;
const TRIES = 6;
/** A request with no reply after this long is given up and sent again. */
const ATTEMPT_MS = 30_000;

/** Whether the reply is the RPC asking to be tried again later. Such replies are small. */
function queueFull(body: ArrayBuffer): boolean {
  if (body.byteLength > 1_000) return false;
  try {
    return (JSON.parse(new TextDecoder().decode(body)) as { error?: { code?: number } }).error?.code === RPC_QUEUE_FULL;
  } catch {
    return false;
  }
}

export function retrying(
  transport: typeof fetch,
  pause: (attempt: number) => Promise<unknown>,
  attemptMs = ATTEMPT_MS,
): typeof fetch {
  return async (input, init) => {
    const { hostname } = new URL(input instanceof Request ? input.url : input);
    if (!RETRIED_HOSTS.has(hostname)) return transport(input, init);

    const caller = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    for (let attempt = 1; ; attempt++) {
      const last = attempt === TRIES;
      const limit = AbortSignal.timeout(attemptMs);
      const signal = caller ? AbortSignal.any([caller, limit]) : limit;
      try {
        // A Request's body can be read once, so each try gets its own copy.
        const response = await transport(input instanceof Request ? input.clone() : input, { ...init, signal });
        // The whole reply is read here, so that one cut off halfway is retried.
        // The Stellar SDK swallows that error and then crashes on the gap.
        const body = await response.arrayBuffer();
        const unusable = BUSY.has(response.status) || (response.ok && (body.byteLength === 0 || queueFull(body)));
        if (last || !unusable) {
          const { status, statusText, headers } = response;
          return new Response(BODILESS.has(status) ? null : body, { status, statusText, headers });
        }
      } catch (error) {
        if (last || caller?.aborted) throw error;
      }
      await pause(attempt);
    }
  };
}

const hardened = globalThis as unknown as { archeHardened?: boolean };

export function hardenNetwork(): void {
  // A bundled server can load this module more than once; wrap fetch only once.
  if (hardened.archeHardened) return;
  hardened.archeHardened = true;
  // Node gives each of a host's addresses 250 ms to connect, which is too short
  // on some networks (seen under WSL) and fails requests that curl completes.
  setDefaultAutoSelectFamilyAttemptTimeout(2_000);
  globalThis.fetch = retrying(globalThis.fetch, (attempt) => sleep(1_000 * attempt));
}
