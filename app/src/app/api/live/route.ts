/** Starts, pauses and resets the live demo agent. */
import { deployment } from "@/server/context";
import { refuseForeignRequest } from "@/server/guard";
import { ownerAuthorized } from "@/server/owner";
import { liveInfo, resetLive, startLive, stopLive } from "@/server/live";

export async function POST(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return Response.json({ error: foreign }, { status: 403 });
  const current = deployment();
  if (!current) return Response.json({ error: "No account is deployed yet" }, { status: 409 });

  if (!ownerAuthorized(current, request)) {
    return Response.json({ error: "Sign in with the owner's wallet to run the demo" }, { status: 401 });
  }

  const { command } = (await request.json()) as { command?: string };
  if (command === "start") startLive(current);
  else if (command === "stop") stopLive();
  else if (command === "reset") resetLive();
  else return Response.json({ error: "Unknown command" }, { status: 400 });
  return Response.json(liveInfo());
}
