import "server-only";
import { randomUUID } from "node:crypto";
import { Rejected, assertionXdr, describeRefusal, runFlow } from "@arche/core";
import type { OwnerAuthorizer, PasskeyAssertion } from "@arche/core";
import type { Keypair, xdr } from "@stellar/stellar-sdk";
import type { Action } from "./actions";

/** What the browser is told next about an owner action a passkey is approving. */
export type Step =
  | { done: true }
  | { done: false; needs: "passkey"; id: string; digest: string; credentialId: string }
  | { error: string; status: number };

const WAIT_MS = 5 * 60_000;

const shared = globalThis as unknown as { archePasskeyRuns?: Map<string, PasskeyRun> };
const runs = (shared.archePasskeyRuns ??= new Map());

export const findRun = (id: string): PasskeyRun | undefined => runs.get(id);

/**
 * One owner action being approved by a passkey. The action runs on the server;
 * whenever the account asks for the owner's signature it waits for the browser,
 * which gets the digest, has the person touch their passkey, and sends back the
 * answer. The server pays the fee throughout.
 */
export class PasskeyRun {
  readonly id = randomUUID();
  /** The account whose owner this is approving for; only that person's session may answer. */
  readonly account: string;
  readonly authorizer: OwnerAuthorizer;
  readonly #credentialId: string;
  #signing?: { resolve: (signature: Uint8Array) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };
  readonly #steps: Step[] = [];
  #waiting?: (step: Step) => void;

  constructor(signer: xdr.ScVal, credentialId: string, account: string, ruleId: number) {
    this.#credentialId = credentialId;
    this.account = account;
    this.authorizer = {
      signer,
      ruleId,
      sign: (digest) =>
        new Promise<Uint8Array>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error("You did not approve in time")), WAIT_MS);
          this.#signing = { resolve, reject, timer };
          this.#emit({
            done: false,
            needs: "passkey",
            id: this.id,
            digest: Buffer.from(digest).toString("base64url"),
            credentialId: this.#credentialId,
          });
        }),
    };
  }

  /** Runs the action; its end, good or bad, is the last step. */
  start(action: Action, sponsor: Keypair): void {
    runs.set(this.id, this);
    void (async () => {
      try {
        await action.done(await runFlow(action.flow, sponsor));
        this.#emit({ done: true });
      } catch (error) {
        action.abandon?.();
        this.#emit(describe(error));
      } finally {
        runs.delete(this.id);
      }
    })();
  }

  /** The next thing to tell the browser. */
  next(): Promise<Step> {
    const ready = this.#steps.shift();
    return ready ? Promise.resolve(ready) : new Promise((resolve) => (this.#waiting = resolve));
  }

  /** The passkey's answer to the last request. */
  provide(assertion: PasskeyAssertion): void {
    const signing = this.#signing;
    this.#signing = undefined;
    if (!signing) return;
    clearTimeout(signing.timer);
    try {
      signing.resolve(assertionXdr(assertion));
    } catch (error) {
      signing.reject(error instanceof Error ? error : new Error("The passkey's answer was not usable"));
    }
  }

  #emit(step: Step): void {
    if (this.#waiting) {
      const waiting = this.#waiting;
      this.#waiting = undefined;
      waiting(step);
    } else this.#steps.push(step);
  }
}

function describe(error: unknown): Step {
  if (error instanceof Rejected) return { error: `Refused: ${describeRefusal(error.code)}.`, status: 409 };
  if (error instanceof Error && /did not approve|passkey's answer/.test(error.message)) return { error: error.message, status: 400 };
  console.error(error);
  return { error: "Something went wrong talking to testnet. Try again.", status: 502 };
}
