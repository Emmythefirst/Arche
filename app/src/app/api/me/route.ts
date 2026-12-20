/** Who is asking, answered at once: no chain reads, so a page can decide what to show before the account loads. */
import { SESSION_MAX_AGE } from "@arche/backend/oauth/signin";
import { deployment } from "@/server/context";
import { passkeysAvailable } from "@/server/accounts";
import { demoAllowed, hasSession, passkeyAccount, sessionCookie, sessionSecret, sessions } from "@/server/owner";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const current = deployment();
  if (!current) return Response.json({ error: "No account is deployed yet" }, { status: 409 });
  const person = passkeyAccount(request);
  const signedIn = hasSession(request);
  // Opening the app counts as using it: the days a sign-in lasts start again from now.
  const secret = sessionSecret(request);
  const renewed = signedIn && sessions().renew(secret, Date.now());
  return Response.json(
    {
      passkeys: passkeysAvailable(current),
      accountKind: person ? "passkey" : "app",
      signedIn,
      demo: person ? false : demoAllowed(current, request),
    },
    renewed ? { headers: { "set-cookie": sessionCookie(secret!, SESSION_MAX_AGE) } } : undefined,
  );
}
