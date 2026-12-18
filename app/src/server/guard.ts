import "server-only";
import { publicUrlFrom } from "@arche/backend/owner-auth";

const LOCAL = ["localhost", "127.0.0.1", "[::1]"];

/**
 * In demo mode this server holds the owner's key, so another web page must not
 * be able to make the browser ask it to act. Only our own pages, on a host we
 * expect, may post.
 */
export function refuseForeignRequest(request: Request): string | undefined {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return "Requests must come from the Arche app";

  const published = [new URL(publicUrlFrom(process.env)).hostname];
  const allowed = [...LOCAL, ...published, ...(process.env.ARCHE_ALLOWED_HOSTS?.split(",") ?? [])];
  const { hostname, host: originHost } = new URL(origin);
  // Checking the host as well defeats a domain re-pointed at this machine.
  if (originHost !== host || !allowed.includes(hostname)) return "Requests from this address are not accepted";
  return undefined;
}
