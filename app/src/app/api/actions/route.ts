/**
 * Owner actions. Two ways to sign:
 *
 * - wallet: the reply carries a transaction for the owner's wallet to sign;
 *   posting it back submits it and replies with the next one, until done.
 * - demo: this server signs with the testnet owner key.
 */
import { randomUUID } from "node:crypto";
import { Transaction, TransactionBuilder } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, Rejected, describeRefusal, keyFromEnv, runFlow, send } from "@arche/core";
import { BadRequest, prepareAction, unsignedAction } from "@/server/actions";
import type { Action } from "@/server/actions";
import { deployment } from "@/server/context";
import { passkeySigner } from "@arche/core";
import { passkeysAvailable, rpId, sponsorKey } from "@/server/accounts";
import { demoAllowed, deploymentFor, ownerAuthorized, passkeyAccount } from "@/server/owner";
import { PasskeyRun, findRun } from "@/server/passkey-run";
import type { Step } from "@/server/passkey-run";
import { refuseForeignRequest } from "@/server/guard";

interface Pending extends Action {
  transaction: Transaction;
  expires: number;
}

const shared = globalThis as unknown as { archePending?: Map<string, Pending> };
const pending = (shared.archePending ??= new Map());

const fail = (error: string, status = 400) => Response.json({ error }, { status });

/** Everything an assistant can do goes through the app's own account until each person has theirs. */
const ASSISTANT_ACTIONS = new Set(["revoke-assistant", "revoke-connection", "create-access-token"]);

const bytes = (value: unknown): Uint8Array => new Uint8Array(Buffer.from(typeof value === "string" ? value : "", "base64url"));

/** What a passkey run tells the browser next. */
function reply(step: Step): Response {
  if ("error" in step) return fail(step.error, step.status);
  return step.done ? Response.json({ done: true }) : Response.json({ ...step, rpId: rpId() });
}

/** Gives up on actions whose owner never came back. */
function sweep() {
  for (const [id, entry] of pending) {
    if (entry.expires >= Date.now()) continue;
    pending.delete(id);
    entry.abandon?.();
  }
}

async function advance(action: Action, step: IteratorResult<Transaction, unknown>): Promise<Response> {
  if (step.done) {
    await action.done(step.value);
    return Response.json({ done: true });
  }
  const id = randomUUID();
  pending.set(id, { ...action, transaction: step.value, expires: Date.now() + 5 * 60_000 });
  return Response.json({ done: false, id, xdr: step.value.toXdr() });
}

/** The signed transaction must be exactly the one we built. */
async function continueAction(id: string, signedXdr: unknown): Promise<Response> {
  const entry = pending.get(id);
  if (!entry || entry.expires < Date.now()) return fail("That request expired. Start again.");
  pending.delete(id);
  // The wallet declined, or could not sign.
  if (signedXdr === null) {
    entry.abandon?.();
    return Response.json({ done: true });
  }

  try {
    const signed = TransactionBuilder.fromXdr(String(signedXdr), NETWORK_PASSPHRASE);
    if (!(signed instanceof Transaction) || !signed.hash().every((byte, i) => byte === entry.transaction.hash()[i])) {
      entry.abandon?.();
      return fail("The wallet returned a different transaction");
    }
    const sent = await send(signed);
    if (!sent.success) {
      entry.abandon?.();
      return fail("The network did not accept it. Nothing changed.", 409);
    }
    return await advance(entry, await entry.flow.next(sent));
  } catch (error) {
    entry.abandon?.();
    throw error;
  }
}

export async function POST(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return fail(foreign, 403);
  const current = deployment();
  if (!current) return fail("No account is deployed yet", 409);
  sweep();

  let action: Action | undefined;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    // Someone signed in with a passkey acts on their own account, never the app's.
    const person = passkeyAccount(request);
    const scoped = deploymentFor(current, request);

    if (typeof body.id === "string") {
      const run = findRun(body.id);
      if (run) {
        // The browser's answer to a passkey prompt: only from the session it was asked of.
        if (!person || person.id !== run.account) return fail("That approval is not yours", 403);
        const answer = (body.assertion ?? {}) as Record<string, unknown>;
        run.provide({
          authenticatorData: bytes(answer.authenticatorData),
          clientDataJSON: bytes(answer.clientDataJSON),
          signature: bytes(answer.signature),
        });
        return reply(await run.next());
      }
      return await continueAction(body.id, body.signedXdr);
    }

    const params = (body.params ?? {}) as Record<string, unknown>;
    const unsigned = unsignedAction(body.type, params, scoped);
    if (unsigned) {
      if (person) {
        if (ASSISTANT_ACTIONS.has(String(body.type))) return fail("Assistants are not available for passkey accounts yet", 403);
      } else if (!ownerAuthorized(current, request)) return fail("Sign in with the owner's wallet to do this", 401);
      return Response.json({ done: true, ...unsigned() });
    }

    if (body.signer === "passkey") {
      const sponsor = sponsorKey();
      if (!person || !sponsor || !passkeysAvailable(current)) return fail("Sign in with your passkey to do this", 401);
      const run = new PasskeyRun(
        passkeySigner(current.contracts.webauthnVerifier!.id, new Uint8Array(Buffer.from(person.publicKey, "hex"))),
        person.credentialId,
        person.id,
      );
      action = prepareAction(body.type, params, scoped, sponsor.publicKey(), run.authorizer);
      run.start(action, sponsor);
      // The action is the run's now; its own failures are reported through it.
      action = undefined;
      return reply(await run.next());
    }
    // A passkey account has no wallet and no demo key.
    if (person) return fail("This account is approved with its passkey", 403);

    const demo = body.signer === "demo";
    if (demo && !demoAllowed(current, request)) return fail("Demo mode is not available here", 403);
    const owner = scoped.contracts.account.owner;
    if (!demo && body.signer !== owner) return fail("This wallet does not own the account", 403);

    action = prepareAction(body.type, params, scoped, owner);
    if (!demo) return await advance(action, await action.flow.next());

    await action.done(await runFlow(action.flow, keyFromEnv("OWNER_SECRET")));
    return Response.json({ done: true });
  } catch (error) {
    action?.abandon?.();
    if (error instanceof BadRequest) return fail(error.message);
    if (error instanceof Rejected) return fail(`Refused: ${describeRefusal(error.code)}.`, 409);
    console.error(error);
    return fail("Something went wrong talking to testnet. Try again.", 502);
  }
}
