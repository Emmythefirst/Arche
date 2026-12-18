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
import { demoAllowed, ownerAuthorized } from "@/server/owner";
import { refuseForeignRequest } from "@/server/guard";

interface Pending extends Action {
  transaction: Transaction;
  expires: number;
}

const shared = globalThis as unknown as { archePending?: Map<string, Pending> };
const pending = (shared.archePending ??= new Map());

const fail = (error: string, status = 400) => Response.json({ error }, { status });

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
    if (typeof body.id === "string") return await continueAction(body.id, body.signedXdr);

    const params = (body.params ?? {}) as Record<string, unknown>;
    const unsigned = unsignedAction(body.type, params, current);
    if (unsigned) {
      if (!ownerAuthorized(current, request)) return fail("Sign in with the owner's wallet to do this", 401);
      return Response.json({ done: true, ...unsigned() });
    }
    const demo = body.signer === "demo";
    if (demo && !demoAllowed(current, request)) return fail("Demo mode is not available here", 403);
    const owner = current.contracts.account.owner;
    if (!demo && body.signer !== owner) return fail("This wallet does not own the account", 403);

    action = prepareAction(body.type, params, current, owner);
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
