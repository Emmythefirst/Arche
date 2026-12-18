import { deployment } from "@/server/context";
import { deploymentFor } from "@/server/owner";
import { snapshot } from "@/server/snapshot";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const current = deployment();
  if (!current) {
    return Response.json({ error: "No account yet. Run `pnpm setup:testnet` and `pnpm deploy:testnet`." }, { status: 409 });
  }
  try {
    return Response.json(await snapshot(deploymentFor(current, request), request));
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not reach testnet. Your limits still hold on-chain." }, { status: 502 });
  }
}
