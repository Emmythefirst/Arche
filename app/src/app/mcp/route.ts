/** The MCP server: what a connected assistant talks to. */
import { mcpEndpoint } from "@arche/backend/mcp/http";
import { sponsorKey } from "@/server/accounts";
import { deployment, registry, store } from "@/server/context";
import { assistantKey, oauthStore, publicUrl } from "@/server/oauth";
import { deploymentForAccount } from "@/server/owner";
import { testShops } from "@/server/shops";

export const dynamic = "force-dynamic";

async function handle(request: Request): Promise<Response> {
  const current = deployment();
  if (!current) return Response.json({ error: "Arche is not set up yet" }, { status: 503 });

  return mcpEndpoint({
    publicUrl: publicUrl(),
    oauth: oauthStore(),
    // Every connection is for one account. The assistant gets that account's own
    // key and sees and spends only what that account's mandates allow.
    context: ({ clientName, account }) => {
      const agent = assistantKey(account);
      if (!agent) throw new Error("No assistant key is set up");
      const record = account === current.contracts.account.id ? undefined : store().account(account);
      if (!record && account !== current.contracts.account.id) throw new Error("This connection's account no longer exists");
      return {
        deployment: record ? deploymentForAccount(current, record) : current,
        store: store(),
        agent,
        // An account's assistant key only signs; the sponsor's account is what payments are simulated from.
        feeSource: sponsorKey() ?? agent,
        clientName,
        registry: registry(),
        shopsUrl: async () => (await testShops(current)).url,
        appUrl: publicUrl(),
      };
    },
  })(request);
}

export { handle as DELETE, handle as GET, handle as POST };
