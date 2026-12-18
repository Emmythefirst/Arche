/** Who is asking, answered at once: no chain reads, so a page can decide what to show before the account loads. */
import { deployment } from "@/server/context";
import { passkeysAvailable } from "@/server/accounts";
import { demoAllowed, hasSession, passkeyAccount } from "@/server/owner";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const current = deployment();
  if (!current) return Response.json({ error: "No account is deployed yet" }, { status: 409 });
  const person = passkeyAccount(request);
  return Response.json({
    passkeys: passkeysAvailable(current),
    accountKind: person ? "passkey" : "app",
    signedIn: hasSession(request),
    demo: person ? false : demoAllowed(current, request),
  });
}
