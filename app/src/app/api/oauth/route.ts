/** What the consent screen shows, and what the owner decided. */
import { mcpResource } from "@arche/backend/mcp/http";
import { AuthError, grant, readAuthorization, redirectWith } from "@arche/backend/oauth/server";
import { demoModeAvailable, deployment } from "@/server/context";
import { refuseForeignRequest } from "@/server/guard";
import { assistantKey, oauthStore, publicUrl, signIn } from "@/server/oauth";
import type { Consent } from "@/lib/snapshot";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

/** The connection being asked for, checked again from its parameters. */
function read(query: string) {
  const { request, error } = readAuthorization(oauthStore(), new URLSearchParams(query), mcpResource(publicUrl()));
  if (error) throw error;
  return request;
}

export async function GET(request: Request): Promise<Response> {
  const current = deployment();
  if (!current || !assistantKey()) return fail("Run `pnpm setup:testnet` and `pnpm deploy:testnet` first", 409);
  const query = new URL(request.url).searchParams.toString();
  try {
    const asked = read(query);
    const owner = current.contracts.account.owner;
    const consent: Consent = {
      clientName: asked.clientName,
      returnsTo: new URL(asked.redirectUri).host,
      owner,
      demo: demoModeAvailable(current),
      challenge: signIn().challenge(owner, query, new URL(publicUrl()).host, Date.now()),
    };
    return Response.json(consent);
  } catch (error) {
    if (error instanceof AuthError) return fail(error.message);
    throw error;
  }
}

export async function POST(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return fail(foreign, 403);
  const current = deployment();
  if (!current) return fail("No account is deployed yet", 409);

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const query = new URLSearchParams(String(body.query ?? "")).toString();
    const asked = read(query);
    if (body.decision !== "allow") {
      return Response.json({ redirect: redirectWith(asked, publicUrl(), { error: "access_denied" }) });
    }

    const demo = body.signer === "demo" && demoModeAvailable(current);
    const signed =
      typeof body.signedXdr === "string" &&
      signIn().verify(body.signedXdr, current.contracts.account.owner, query, Date.now());
    if (!demo && !signed) return fail("Only the owner of this account can connect an assistant", 403);

    const code = grant(oauthStore(), asked, Date.now());
    return Response.json({ redirect: redirectWith(asked, publicUrl(), { code }) });
  } catch (error) {
    if (error instanceof AuthError || error instanceof SyntaxError) return fail(error.message);
    throw error;
  }
}
