/** Checks what a client asks for, then puts it to the owner. */
import { mcpResource } from "@arche/backend/mcp/http";
import { AuthError, readAuthorization, redirectWith } from "@arche/backend/oauth/server";
import { oauthStore, publicUrl } from "@/server/oauth";

export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  const params = new URL(request.url).searchParams;
  try {
    const { request: asked, error } = readAuthorization(oauthStore(), params, mcpResource(publicUrl()));
    const location = error
      ? redirectWith(asked, publicUrl(), { error: error.code, error_description: error.message })
      : `/connect?${params}`;
    return new Response(null, { status: 302, headers: { location } });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    // With no address we can trust, there is nowhere to send the browser.
    return new Response(`Arche cannot continue: ${error.message}.`, { status: 400 });
  }
}
