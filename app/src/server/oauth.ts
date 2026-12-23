import "server-only";
import { dataDir, keyFromEnv } from "@arche/core";
import { join } from "node:path";
import { assistantKeyFor, connectionKeyFor } from "@arche/backend/assistant-key";
import { groupByApp, nameConnections } from "@arche/backend/connections";
import { AuthError } from "@arche/backend/oauth/server";
import { publicUrlFrom } from "@arche/backend/owner-auth";
import { SignIn } from "@arche/backend/oauth/signin";
import { OAuthStore } from "@arche/backend/oauth/store";
import { deployment, store } from "./context";

/** Where this app is reached. Tokens are issued for, and accepted only at, this address. */
export const publicUrl = (): string => publicUrlFrom(process.env);

const shared = globalThis as unknown as { archeOAuth?: OAuthStore; archeSignIn?: SignIn };

export function oauthStore(): OAuthStore {
  if (!shared.archeOAuth) {
    store(); // Opens the database, creating its folder.
    shared.archeOAuth = new OAuthStore(join(dataDir(), "arche.db"));
    // Connections made before accounts were separate were for the app's own.
    const own = deployment()?.contracts.account.id;
    if (own) shared.archeOAuth.adoptUnowned(own);
  }
  return shared.archeOAuth;
}

export const signIn = (): SignIn => (shared.archeSignIn ??= new SignIn());

/** The master key the assistants' keys come from. */
function masterKey() {
  try {
    return keyFromEnv("ASSISTANT_SECRET");
  } catch {
    return undefined;
  }
}

/**
 * The key an assistant spends with for `account`: its own for every account, and
 * for the app's own account the master key itself (see `assistantKeyFor`).
 */
export function assistantKey(account: string) {
  const master = masterKey();
  const own = deployment()?.contracts.account.id;
  return master && own ? assistantKeyFor(master, own, account) : undefined;
}

/** The apps connected to an account, each with its connections. `also` is one that is just finishing. */
function appsOf(account: string, also?: string) {
  const finished = new Set(oauthStore().finished(account));
  if (also) finished.add(also);
  const grants = oauthStore()
    .grants(account)
    .filter((grant) => finished.has(grant.id));
  return groupByApp(grants, (clientId) => oauthStore().client(clientId)?.redirectUris ?? []);
}

/**
 * The key one connection to `account` spends with. An app has one agent on an account: every connection it makes
 * uses the key of its oldest, so connecting again keeps its mandates. See `connectionKeyFor`.
 */
export function connectionKey(account: string, grantId: string) {
  const master = masterKey();
  const own = deployment()?.contracts.account.id;
  if (!master || !own) return undefined;
  const anchor = appsOf(account, grantId).find((group) => group.members.some((member) => member.id === grantId))?.first.id ?? grantId;
  return connectionKeyFor(master, own, account, anchor, oauthStore().firstGrantId(account) ?? anchor);
}

/** Every connection the same app has made to the account: ending one ends them all. */
export function connectionMembers(account: string, grantId: string): string[] {
  return appsOf(account, grantId).find((group) => group.members.some((member) => member.id === grantId))?.members.map((member) => member.id) ?? [grantId];
}

/** One app connected to an account, and the agent it makes. */
export interface Connection {
  /** The app's first connection: revoking it revokes them all. */
  id: string;
  address: string;
  name: string;
  kind: "signed-in" | "token";
  connectedAt: string;
  lastUsedAt: string | null;
  /** Only when every connection the app has made is revoked. */
  revoked: boolean;
}

/** Every app connected to an account, newest first, each with its own agent address and name. */
export function connectionsOf(account: string): Connection[] {
  const apps = appsOf(account);
  const names = nameConnections(apps.map((group) => group.first));
  return apps
    .map((group): Connection | undefined => {
      const key = connectionKey(account, group.first.id);
      if (!key) return undefined;
      const used = group.members.flatMap((member) => (member.lastUsedAt ? [member.lastUsedAt] : [])).sort();
      return {
        id: group.first.id,
        address: key.publicKey(),
        name: names.get(group.first.id) ?? group.first.clientName,
        kind: group.first.clientId === "access-token" ? "token" : "signed-in",
        connectedAt: group.first.createdAt,
        lastUsedAt: used.at(-1) ?? null,
        revoked: group.members.every((member) => member.revokedAt !== null),
      };
    })
    .filter((connection): connection is Connection => connection !== undefined)
    .reverse();
}

const known = new Map<string, { at: number; names: Map<string, string> }>();

/** What each connection's agent is called, by address. Names never change, so a short memory is enough. */
export function connectionNames(account: string): Map<string, string> {
  const found = known.get(account);
  if (found && Date.now() - found.at < 2_000) return found.names;
  const names = new Map(connectionsOf(account).map((connection) => [connection.address, connection.name]));
  known.set(account, { at: Date.now(), names });
  return names;
}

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
