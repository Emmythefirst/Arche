/**
 * The MCP endpoint over HTTP: an OAuth protected resource (RFC 9728). Every
 * request must carry a live token for this exact resource; a revoked
 * connection is refused on its next call.
 */
import {
  OAuthError,
  OAuthErrorCode,
  createMcpHandler,
  hostHeaderValidationResponse,
  originValidationResponse,
  requireBearerAuth,
} from "@modelcontextprotocol/server";
import { AuthError, SCOPE, verifyAccess } from "../oauth/server.ts";
import type { OAuthStore } from "../oauth/store.ts";
import type { AssistantContext } from "./assistant.ts";
import { createArcheServer } from "./server.ts";

const LOCAL = ["localhost", "127.0.0.1", "[::1]"];

/** Where the app is reached, and what follows from it. */
export const mcpResource = (publicUrl: string) => `${publicUrl}/mcp`;
const metadataUrl = (publicUrl: string) => `${publicUrl}/.well-known/oauth-protected-resource/mcp`;

export function resourceMetadata(publicUrl: string) {
  return {
    resource: mcpResource(publicUrl),
    authorization_servers: [publicUrl],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "Arche",
  };
}

export interface Endpoint {
  publicUrl: string;
  oauth: OAuthStore;
  /** What the holder of a good token works with: the account their connection is for. */
  context: (who: { clientName: string; account: string; grantId: string }) => AssistantContext | Promise<AssistantContext>;
}

export function mcpEndpoint({ publicUrl, oauth, context }: Endpoint): (request: Request) => Promise<Response> {
  const resource = mcpResource(publicUrl);
  const hostnames = [new URL(publicUrl).hostname, ...LOCAL];

  const authenticate = requireBearerAuth({
    requiredScopes: [SCOPE],
    expectedResource: new URL(resource),
    resourceMetadataUrl: metadataUrl(publicUrl),
    verifier: {
      async verifyAccessToken(token) {
        try {
          const access = verifyAccess(oauth, token, resource, Date.now());
          // A connection that names no account cannot be told which one to work on.
          if (!access.account) throw new AuthError("invalid_token", "This connection is not tied to an account. Connect again");
          return {
            token,
            clientId: access.clientId,
            scopes: [SCOPE],
            expiresAt: access.expiresAt,
            resource: new URL(resource),
            extra: { clientName: access.clientName, account: access.account, grantId: access.grantId },
          };
        } catch (error) {
          if (error instanceof AuthError) throw new OAuthError(OAuthErrorCode.InvalidToken, error.message);
          throw error;
        }
      },
    },
  });

  return async (request) => {
    // Another website must not be able to reach this through the user's browser.
    const foreign = hostHeaderValidationResponse(request, hostnames) ?? originValidationResponse(request, hostnames);
    if (foreign) return foreign;

    const authInfo = await authenticate(request);
    if (authInfo instanceof Response) return authInfo;

    const assistant = await context({
      clientName: authInfo.extra!.clientName as string,
      account: authInfo.extra!.account as string,
      grantId: authInfo.extra!.grantId as string,
    });
    return createMcpHandler(() => createArcheServer(assistant)).fetch(request, { authInfo });
  };
}
