/** Starts, pauses and resets the live demo agent, on the account the request is about. */
import { deployment } from "@/server/context";
import { refuseForeignRequest } from "@/server/guard";
import { deploymentFor, ownerAuthorized, passkeyAccount } from "@/server/owner";
import { CannotStart, liveInfo, resetLive, startLive, stopLive } from "@/server/live";

export async function POST(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return Response.json({ error: foreign }, { status: 403 });
  const current = deployment();
  if (!current) return Response.json({ error: "No account is deployed yet" }, { status: 409 });

  // Someone signed in with a passkey runs it on their own account; anyone else must be the app's owner.
  const person = passkeyAccount(request);
  const scoped = deploymentFor(current, request);
  const allowed = person ? scoped.contracts.account.id === person.id : ownerAuthorized(current, request);
  if (!allowed) return Response.json({ error: "Sign in to run the demo" }, { status: 401 });
  const account = scoped.contracts.account.id;

  const { command } = (await request.json()) as { command?: string };
  try {
    if (command === "start") await startLive(scoped);
    else if (command === "stop") stopLive(account);
    else if (command === "reset") resetLive(account);
    else return Response.json({ error: "Unknown command" }, { status: 400 });
  } catch (error) {
    if (error instanceof CannotStart) return Response.json({ error: error.message }, { status: 409 });
    console.error(error);
    return Response.json({ error: "Could not reach testnet. Try again." }, { status: 502 });
  }
  return Response.json(liveInfo(account));
}
