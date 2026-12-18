/** Signing in as the owner with a wallet, for changes that need no transaction. */
import { SESSION_MAX_AGE } from "@arche/backend/oauth/signin";
import { deployment } from "@/server/context";
import { refuseForeignRequest } from "@/server/guard";
import { SESSION_COOKIE, hasSession, sessionSecret, sessions } from "@/server/owner";
import { publicUrl, signIn } from "@/server/oauth";

export const dynamic = "force-dynamic";

const REQUEST = "owner session";
const fail = (error: string, status = 400) => Response.json({ error }, { status });
const cookie = (value: string, seconds: number) =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${publicUrl().startsWith("https:") ? "; Secure" : ""}`;

export async function GET(request: Request): Promise<Response> {
  const current = deployment();
  if (!current) return fail("No account is deployed yet", 409);
  if (hasSession(request)) return Response.json({ signedIn: true });
  const owner = current.contracts.account.owner;
  const host = request.headers.get("host") ?? new URL(publicUrl()).host;
  return Response.json({ signedIn: false, challenge: signIn().challenge(owner, REQUEST, host, Date.now()) });
}

export async function POST(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return fail(foreign, 403);
  const current = deployment();
  if (!current) return fail("No account is deployed yet", 409);

  const { signedXdr } = (await request.json().catch(() => ({}))) as { signedXdr?: unknown };
  if (typeof signedXdr !== "string" || !signIn().verify(signedXdr, current.contracts.account.owner, REQUEST, Date.now())) {
    return fail("That signature is not the owner's", 403);
  }
  return Response.json({ signedIn: true }, { headers: { "set-cookie": cookie(sessions().open(Date.now()), SESSION_MAX_AGE) } });
}

export async function DELETE(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return fail(foreign, 403);
  sessions().close(sessionSecret(request));
  return Response.json({ signedIn: false }, { headers: { "set-cookie": cookie("", 0) } });
}
