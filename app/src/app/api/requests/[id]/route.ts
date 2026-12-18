/** One approval request, for the page its one-time link opens. */
import { deployment } from "@/server/context";
import { passkeysAvailable } from "@/server/accounts";
import { deploymentFor, passkeyAccount } from "@/server/owner";
import { snapshot } from "@/server/snapshot";

export const dynamic = "force-dynamic";

export async function GET(incoming: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const current = deployment();
  if (!current) return Response.json({ error: "No account is deployed yet" }, { status: 409 });
  const { id } = await params;
  try {
    const { requests, demo, owner, accountKind } = await snapshot(deploymentFor(current, incoming), incoming);
    const request = requests.find((candidate) => candidate.id === id);
    if (!request) {
      // A request belongs to one account. Someone who is not signed in may only need to be: say so.
      return Response.json(
        { error: "No such request", passkeys: passkeysAvailable(current), signedIn: passkeyAccount(incoming) !== undefined },
        { status: 404 },
      );
    }
    return Response.json({ request, demo, owner, accountKind });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not reach testnet. Trying again…" }, { status: 502 });
  }
}
