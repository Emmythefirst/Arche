import "server-only";
import { fromRoot, keyFromEnv } from "@arche/core";
import { AuthError } from "@arche/backend/oauth/server";
import { publicUrlFrom } from "@arche/backend/owner-auth";
import { SignIn } from "@arche/backend/oauth/signin";
import { OAuthStore } from "@arche/backend/oauth/store";
import { store } from "./context";

/** Where this app is reached. Tokens are issued for, and accepted only at, this address. */
export const publicUrl = (): string => publicUrlFrom(process.env);

const shared = globalThis as unknown as { archeOAuth?: OAuthStore; archeSignIn?: SignIn };

export function oauthStore(): OAuthStore {
  if (!shared.archeOAuth) {
    store(); // Opens the database, creating its folder.
    shared.archeOAuth = new OAuthStore(fromRoot("data", "arche.db"));
  }
  return shared.archeOAuth;
}

export const signIn = (): SignIn => (shared.archeSignIn ??= new SignIn());

/** The only key a connected assistant spends with, when one is configured. */
export function assistantKey() {
  try {
    return keyFromEnv("ASSISTANT_SECRET");
  } catch {
    return undefined;
  }
}

/** The name of the client that connected last. */
export const assistantName = (): string => oauthStore().grants()[0]?.clientName ?? "Claude";

const MAX_BODY = 10_000;

/** A request body small enough to be a registration or a token request. */
export async function smallBody(request: Request): Promise<string> {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new AuthError("invalid_request", "The request is too large");
  return text;
}

/** An OAuth error in the shape of RFC 6749. */
export function authError(error: unknown): Response {
  if (error instanceof AuthError) {
    return Response.json({ error: error.code, error_description: error.message }, { status: 400 });
  }
  if (error instanceof SyntaxError) return Response.json({ error: "invalid_request" }, { status: 400 });
  console.error(error);
  return Response.json({ error: "server_error" }, { status: 500 });
}
