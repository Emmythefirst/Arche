import "server-only";
import { cookieValue, isLocalHost } from "@arche/backend/owner-auth";
import { Sessions } from "@arche/backend/oauth/signin";
import type { Deployment } from "@arche/core";
import { demoModeAvailable } from "./context";

/**
 * Who counts as the owner for changes that need no transaction of their own,
 * such as turning down a request or letting an assistant in.
 *
 * - On this machine in demo mode: whoever reaches the page. The server holds the
 *   testnet owner key and says so on screen.
 * - Anywhere else: only a browser that signed in by signing a challenge with the
 *   owner's wallet. Demo mode is never honoured for a request that came from
 *   outside, so putting the app on a public address does not hand it over.
 */
export const SESSION_COOKIE = "arche_session";

const shared = globalThis as unknown as { archeSessions?: Sessions };
export const sessions = (): Sessions => (shared.archeSessions ??= new Sessions());

/** True if the request was addressed to this machine itself. */
export const isLocal = (request: Request): boolean => isLocalHost(request.headers.get("host"));

export const sessionSecret = (request: Request): string | undefined => cookieValue(request.headers.get("cookie"), SESSION_COOKIE);

export const hasSession = (request: Request): boolean => sessions().valid(sessionSecret(request), Date.now());

/** Demo mode, for a request that came to this machine. */
export const demoAllowed = (current: Deployment, request: Request): boolean =>
  demoModeAvailable(current) && isLocal(request);

export const ownerAuthorized = (current: Deployment, request: Request): boolean =>
  demoAllowed(current, request) || hasSession(request);
