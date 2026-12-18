/** Signing in with a Stellar wallet: as the app's own owner, or as a wallet that owns a passkey account. */
import { SESSION_MAX_AGE } from "@arche/backend/oauth/signin";
import { isAddress } from "@arche/core";
import { deployment, store } from "@/server/context";
import { refuseForeignRequest } from "@/server/guard";
import { hasSession, sessionCookie, sessionSecret, sessions } from "@/server/owner";
import { publicUrl, signIn } from "@/server/oauth";

export const dynamic = "force-dynamic";

const REQUEST = "owner session";
const fail = (error: string, status = 400) => Response.json({ error }, { status });
const wallet = (value: unknown): string | undefined => (typeof value === "string" && value.startsWith("G") && isAddress(value) ? value : undefined);

export async function GET(request: Request): Promise<Response> {
  const current = deployment();
  if (!current) return fail("No account is deployed yet", 409);
  if (hasSession(request)) return Response.json({ signedIn: true });
  // Which wallet is signing in; the app's own owner if the caller does not say.
  const address = wallet(new URL(request.url).searchParams.get("address")) ?? current.contracts.account.owner;
  const host = request.headers.get("host") ?? new URL(publicUrl()).host;
  return Response.json({ signedIn: false, challenge: signIn().challenge(address, REQUEST, host, Date.now()) });
}

export async function POST(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return fail(foreign, 403);
  const current = deployment();
  if (!current) return fail("No account is deployed yet", 409);

  const body = (await request.json().catch(() => ({}))) as { signedXdr?: unknown; address?: unknown };
  const address = wallet(body.address) ?? current.contracts.account.owner;
  if (typeof body.signedXdr !== "string" || !signIn().verify(body.signedXdr, address, REQUEST, Date.now())) {
    return fail("That signature is not this wallet's", 403);
  }

  // The app's own owner signs in to the app's own account.
  if (address === current.contracts.account.owner) {
    return Response.json({ signedIn: true }, { headers: { "set-cookie": sessionCookie(sessions().open(Date.now()), SESSION_MAX_AGE) } });
  }
  // A wallet that was added as an owner of someone's account signs in to that account.
  const owner = store().signerByCredential(`wallet:${address}`);
  if (!owner) return fail("This wallet does not own an Arche account", 403);
  return Response.json(
    { signedIn: true, account: owner.account },
    { headers: { "set-cookie": sessionCookie(sessions().open(Date.now(), owner.account, owner.credentialId), SESSION_MAX_AGE) } },
  );
}

export async function DELETE(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return fail(foreign, 403);
  sessions().close(sessionSecret(request));
  return Response.json({ signedIn: false }, { headers: { "set-cookie": sessionCookie("", 0) } });
}
