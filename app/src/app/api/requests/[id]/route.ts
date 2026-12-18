/** One approval request, for the page its one-time link opens. */
import { deployment } from "@/server/context";
import { deploymentFor } from "@/server/owner";
import { snapshot } from "@/server/snapshot";

export const dynamic = "force-dynamic";

export async function GET(incoming: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const current = deployment();
  if (!current) return Response.json({ error: "No account is deployed yet" }, { status: 409 });
  const { id } = await params;
  try {
    const { requests, demo, owner } = await snapshot(deploymentFor(current, incoming), incoming);
    const request = requests.find((candidate) => candidate.id === id);
    if (!request) return Response.json({ error: "No such request" }, { status: 404 });
    return Response.json({ request, demo, owner });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not reach testnet. Trying again…" }, { status: 502 });
  }
}
