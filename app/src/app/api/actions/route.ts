/**
 * Owner actions. Two ways to sign:
 *
 * - wallet: the reply carries a transaction for the owner's wallet to sign;
 *   posting it back submits it and replies with the next one, until done.
 * - demo: this server signs with the testnet owner key.
 */
import { randomUUID } from "node:crypto";
import { Transaction, TransactionBuilder } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, Rejected, describeRefusal, keyFromEnv, runFlow, send, usdcHeld } from "@arche/core";
import { BadRequest, prepareAction, unsignedAction } from "@/server/actions";
import type { Action } from "@/server/actions";
import { deployment, store } from "@/server/context";
import { passkeySigner as passkeySignerValue } from "@arche/core";
import { PasskeyError, verifyRegistration } from "@arche/backend/passkey/verify";
import { challenges, origins, passkeysAvailable, rpId, sponsorKey } from "@/server/accounts";
import { bytes, challengeOf } from "@/server/passkey-input";
import { demoAllowed, deploymentFor, ownerAuthorized, passkeyAccount, passkeySigner, sessionCookie, sessionSecret, sessions } from "@/server/owner";
import { PasskeyRun, findRun } from "@/server/passkey-run";
import type { Step } from "@/server/passkey-run";
import { refuseForeignRequest } from "@/server/guard";
import { oauthStore } from "@/server/oauth";

interface Pending extends Action {
  transaction: Transaction;
  expires: number;
}

const shared = globalThis as unknown as { archePending?: Map<string, Pending> };
const pending = (shared.archePending ??= new Map());

const fail = (error: string, status = 400) => Response.json({ error }, { status });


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
    if (body.type === "delete-account") return await deleteAccount(request, params, scoped);
    const unsigned = unsignedAction(body.type, params, scoped);
    if (unsigned) {
      // A person acts on their own account; anyone else must be the app's owner.
      if (!person && !ownerAuthorized(current, request)) return fail("Sign in with the owner's wallet to do this", 401);
      return Response.json({ done: true, ...unsigned() });
    }

    if (person) {
      const sponsor = sponsorKey();
      const signer = passkeySigner(request)!;
      if (!sponsor || !passkeysAvailable(current)) return fail("Sign in to do this", 401);

      // Another owner can be added or removed by whichever owner is signed in.
      let approved = params;
      if (body.type === "add-backup") {
        // The new passkey is checked here, so only what was verified reaches the account.
        const registration = (params.registration ?? {}) as Record<string, unknown>;
        const input = {
          credentialId: bytes(registration.credentialId),
          spki: bytes(registration.spki),
          authenticatorData: bytes(registration.authenticatorData),
          clientDataJSON: bytes(registration.clientDataJSON),
        };
        const challenge = challengeOf(input.clientDataJSON);
        if (!challenges().consume(challenge, "backup", Date.now())) return fail("That step expired. Try again.");
        const publicKey = verifyRegistration(input, { rpId: rpId(), origins: origins(), challenge });
        approved = {
          credentialId: Buffer.from(input.credentialId).toString("base64url"),
          publicKey: Buffer.from(publicKey).toString("hex"),
          label: params.label,
        };
      }
      // An owner cannot remove itself: sign in with another one to do that.
      if (body.type === "remove-signer" && params.credentialId === signer.credentialId) {
        return fail("Sign in with another owner to remove this one", 400);
      }

      if (signer.kind === "wallet") {
        // A wallet owner signs the transaction itself, on its own rule, and pays its own fee.
        if (body.signer !== signer.publicKey) return fail("This account is approved with the wallet you signed in with", 403);
        action = prepareAction(body.type, approved, scoped, signer.publicKey, { ruleId: signer.ruleId });
        return await advance(action, await action.flow.next());
      }

      if (body.signer !== "passkey") return fail("This account is approved with its passkey", 403);
      // Whichever of the account's passkeys signed in is the one that approves.
      const run = new PasskeyRun(
        passkeySignerValue(current.contracts.webauthnVerifier!.id, new Uint8Array(Buffer.from(signer.publicKey, "hex"))),
        signer.credentialId,
        person.id,
        signer.ruleId,
      );
      action = prepareAction(body.type, approved, scoped, sponsor.publicKey(), run.authorizer);
      run.start(action, sponsor);
      // The action is the run's now; its own failures are reported through it.
      action = undefined;
      return reply(await run.next());
    }

    // A passkey request with no passkey session behind it is someone who has not signed in.
    if (body.signer === "passkey") return fail("Sign in to do this", 401);
    const demo = body.signer === "demo";
    if (demo && !demoAllowed(current, request)) return fail("Demo mode is not available here", 403);
    const owner = scoped.contracts.account.owner;
    if (!demo && body.signer !== owner) return fail("This wallet does not own the account", 403);
    // The wallet's signature is what moves anything, but nothing is built for someone who has not signed in.
    if (!demo && !ownerAuthorized(current, request)) return fail("Sign in with the owner's wallet to do this", 401);

    action = prepareAction(body.type, params, scoped, owner);
    if (!demo) return await advance(action, await action.flow.next());

    await action.done(await runFlow(action.flow, keyFromEnv("OWNER_SECRET")));
    return Response.json({ done: true });
  } catch (error) {
    action?.abandon?.();
    if (error instanceof BadRequest || error instanceof PasskeyError) return fail(error.message);
    if (error instanceof Rejected) return fail(`Refused: ${describeRefusal(error.code)}.`, 409);
    console.error(error);
    return fail("Something went wrong talking to testnet. Try again.", 502);
  }
}

/**
 * Deletes a person's account from Arche: what this app keeps about it, and their session. The account
 * itself stays on Stellar, so it is refused while any money is in it (nobody could reach that money
 * afterwards), and it needs the word typed in. Only for accounts made with a passkey.
 */
async function deleteAccount(request: Request, params: Record<string, unknown>, scoped: ReturnType<typeof deploymentFor>): Promise<Response> {
  const person = passkeyAccount(request);
  const sponsor = sponsorKey();
  if (!person || !sponsor) return fail("Only an account made with a passkey can be deleted", 403);
  if (String(params.confirm ?? "").trim().toLowerCase() !== "delete") return fail("Type delete to confirm", 400);
  const held = await usdcHeld(scoped, person.id, sponsor.publicKey());
  if (held > 0n) return fail("Send your money out before deleting the account. Money left in it could not be reached from Arche.", 409);
  oauthStore().removeAccount(person.id);
  store().deleteAccount(person.id);
  sessions().close(sessionSecret(request));
  return Response.json({ done: true, deleted: true }, { headers: { "set-cookie": sessionCookie("", 0) } });
}
