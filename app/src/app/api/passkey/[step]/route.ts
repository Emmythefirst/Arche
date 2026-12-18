/** Creating an account with a passkey, and signing in with one. */
import { randomBytes } from "node:crypto";
import { SESSION_MAX_AGE } from "@arche/backend/oauth/signin";
import { PasskeyError, verifyAssertion, verifyRegistration } from "@arche/backend/passkey/verify";
import { deployment, store } from "@/server/context";
import { challenges, createAccount, mayCreateAccount, origins, passkeysAvailable, rpId } from "@/server/accounts";
import { refuseForeignRequest } from "@/server/guard";
import { bytes, challengeOf } from "@/server/passkey-input";
import { passkeyAccount, sessionCookie, sessions } from "@/server/owner";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
/** Who is asking, as far as limits go: the address behind any proxy, or this machine. */
const who = (request: Request) => request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

const signedIn = (account: string, credential: string, extra: Record<string, unknown> = {}) =>
  Response.json({ account, ...extra }, { headers: { "set-cookie": sessionCookie(sessions().open(Date.now(), account, credential), SESSION_MAX_AGE) } });

export async function POST(request: Request, { params }: { params: Promise<{ step: string }> }): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return fail(foreign, 403);
  const current = deployment();
  if (!current || !passkeysAvailable(current)) return fail("Passkeys are not set up on this server yet", 503);
  const { step } = await params;

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    if (step === "register-options") {
      return Response.json({
        challenge: challenges().issue("register", Date.now()),
        rpId: rpId(),
        userId: randomBytes(16).toString("base64url"),
      });
    }

    if (step === "backup-options") {
      // Only someone signed in can add a passkey, and the ones the account already has are not offered again.
      const person = passkeyAccount(request);
      if (!person) return fail("Sign in first", 401);
      return Response.json({
        challenge: challenges().issue("backup", Date.now()),
        rpId: rpId(),
        userId: randomBytes(16).toString("base64url"),
        exclude: store().signersOf(person.id).map((signer) => signer.credentialId),
      });
    }

    if (step === "login-options") return Response.json({ challenge: challenges().issue("login", Date.now()), rpId: rpId() });

    if (step === "register") {
      const input = {
        credentialId: bytes(body.credentialId),
        spki: bytes(body.spki),
        authenticatorData: bytes(body.authenticatorData),
        clientDataJSON: bytes(body.clientDataJSON),
      };
      const challenge = challengeOf(input.clientDataJSON);
      if (!challenges().consume(challenge, "register", Date.now())) return fail("That sign-up expired. Try again.");
      const publicKey = verifyRegistration(input, { rpId: rpId(), origins: origins(), challenge });

      const credentialId = Buffer.from(input.credentialId).toString("base64url");
      const existing = store().accountByCredential(credentialId);
      if (existing) return signedIn(existing.id, credentialId, { existing: true });
      // Creating an account costs the sponsor money, so only so many an hour.
      if (!mayCreateAccount(who(request))) return fail("Too many new accounts from here. Try again in an hour.", 429);

      const created = await createAccount(current, input.credentialId, publicKey);
      store().addAccount({
        id: created.id,
        credentialId,
        publicKey: Buffer.from(publicKey).toString("hex"),
        ledger: created.ledger,
        createdAt: new Date().toISOString(),
      });
      return signedIn(created.id, credentialId, { funded: created.funded });
    }

    if (step === "login") {
      const input = {
        authenticatorData: bytes(body.authenticatorData),
        clientDataJSON: bytes(body.clientDataJSON),
        signature: bytes(body.signature),
      };
      const challenge = challengeOf(input.clientDataJSON);
      if (!challenges().consume(challenge, "login", Date.now())) return fail("That sign-in expired. Try again.");
      // Any passkey on an account signs in: the first, or a backup.
      const credentialId = Buffer.from(bytes(body.credentialId)).toString("base64url");
      const signer = store().signerByCredential(credentialId);
      if (!signer || signer.kind !== "passkey") return fail("No Arche account uses this passkey", 404);
      verifyAssertion(input, new Uint8Array(Buffer.from(signer.publicKey, "hex")), { rpId: rpId(), origins: origins(), challenge });
      return signedIn(signer.account, credentialId);
    }

    return fail("Unknown step", 404);
  } catch (error) {
    if (error instanceof PasskeyError) return fail(error.message);
    console.error(error);
    return fail("Something went wrong. Try again.", 502);
  }
}
