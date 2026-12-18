/** What the consent screen shows, and what the owner decided. */
import { mcpResource } from "@arche/backend/mcp/http";
import { AuthError, grant, readAuthorization, redirectWith } from "@arche/backend/oauth/server";
import { deployment } from "@/server/context";
import { passkeysAvailable } from "@/server/accounts";
import { consenter, demoAllowed, passkeyAccount } from "@/server/owner";
import { refuseForeignRequest } from "@/server/guard";
import { assistantKey, oauthStore, publicUrl } from "@/server/oauth";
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
  if (!current || !assistantKey(current.contracts.account.id)) return fail("Run `pnpm setup:testnet` and `pnpm deploy:testnet` first", 409);
  const query = new URL(request.url).searchParams.toString();
  try {
    const asked = read(query);
    const account = consenter(current, request);
    const person = passkeyAccount(request);
    const consent: Consent = {
      clientName: asked.clientName,
      returnsTo: new URL(asked.redirectUri).host,
      owner: current.contracts.account.owner,
      demo: demoAllowed(current, request),
      // Signed in as someone who can say yes: a person with a passkey account, or the app's owner.
      signedIn: account !== undefined,
      accountKind: person ? "passkey" : account ? "app" : null,
      account: account ?? null,
      passkeys: passkeysAvailable(current),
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

    // A person signed in with their passkey connects an assistant to their own account; the app's
    // owner (demo mode on this machine, or a wallet sign-in) connects one to the app's.
    const account = consenter(current, request);
    if (!account) return fail("Sign in to the account you are connecting first", 403);

    const code = grant(oauthStore(), asked, account, Date.now());
    return Response.json({ redirect: redirectWith(asked, publicUrl(), { code }) });
  } catch (error) {
    if (error instanceof AuthError || error instanceof SyntaxError) return fail(error.message);
    throw error;
  }
}
