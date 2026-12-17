/** The MCP server: what a connected assistant talks to. */
import { mcpEndpoint } from "@arche/backend/mcp/http";
import { deployment, registry, store } from "@/server/context";
import { assistantKey, oauthStore, publicUrl } from "@/server/oauth";
import { testShops } from "@/server/shops";

export const dynamic = "force-dynamic";

async function handle(request: Request): Promise<Response> {
  const current = deployment();
  const agent = assistantKey();
  if (!current || !agent) return Response.json({ error: "Arche is not set up yet" }, { status: 503 });

  return mcpEndpoint({
    publicUrl: publicUrl(),
    oauth: oauthStore(),
    context: (clientName) => ({
      deployment: current,
      store: store(),
      agent,
      clientName,
      registry: registry(),
      shopsUrl: async () => (await testShops(current)).url,
      appUrl: publicUrl(),
    }),
  })(request);
}

export { handle as DELETE, handle as GET, handle as POST };
