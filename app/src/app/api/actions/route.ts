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
import { BadRequest, prepareAction } from "@/server/actions";
import type { Action } from "@/server/actions";
import { demoModeAvailable, deployment, store } from "@/server/context";
import { refuseForeignRequest } from "@/server/guard";

interface Pending extends Action {
  transaction: Transaction;
  expires: number;
}

const shared = globalThis as unknown as { archePending?: Map<string, Pending> };
const pending = (shared.archePending ??= new Map());

const fail = (error: string, status = 400) => Response.json({ error }, { status });

async function advance(action: Action, step: IteratorResult<Transaction, unknown>): Promise<Response> {
  if (step.done) {
    action.done(step.value);
    return Response.json({ done: true });
  }
  const id = randomUUID();
  for (const [key, entry] of pending) if (entry.expires < Date.now()) pending.delete(key);
  pending.set(id, { ...action, transaction: step.value, expires: Date.now() + 10 * 60_000 });
  return Response.json({ done: false, id, xdr: step.value.toXdr() });
}

/** The signed transaction must be exactly the one we built. */
async function continueAction(id: string, signedXdr: unknown): Promise<Response> {
  const entry = pending.get(id);
  if (!entry || entry.expires < Date.now()) return fail("That request expired. Start again.");
  pending.delete(id);

  const signed = TransactionBuilder.fromXdr(String(signedXdr), NETWORK_PASSPHRASE);
  if (!(signed instanceof Transaction) || !signed.hash().every((byte, i) => byte === entry.transaction.hash()[i])) {
    return fail("The wallet returned a different transaction");
  }
  const sent = await send(signed);
  if (!sent.success) return fail("The network did not accept it. Nothing changed.", 409);
  return advance(entry, await entry.flow.next(sent));
}

export async function POST(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return fail(foreign, 403);
  const current = deployment();
  if (!current) return fail("No account is deployed yet", 409);

  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (typeof body.id === "string") return await continueAction(body.id, body.signedXdr);

    const demo = body.signer === "demo";
    if (demo && !demoModeAvailable(current)) return fail("Demo mode is not available on this server", 403);
    const owner = current.contracts.account.owner;
    if (!demo && body.signer !== owner) return fail("This wallet does not own the account", 403);

    const action = prepareAction(body.type, (body.params ?? {}) as Record<string, unknown>, current, store(), owner);
    if (!demo) return await advance(action, await action.flow.next());

    action.done(await runFlow(action.flow, keyFromEnv("OWNER_SECRET")));
    return Response.json({ done: true });
  } catch (error) {
    if (error instanceof BadRequest) return fail(error.message);
    if (error instanceof Rejected) return fail(`Refused: ${describeRefusal(error.code)}.`, 409);
    console.error(error);
    return fail("Something went wrong talking to testnet. Try again.", 502);
  }
}
