import "server-only";

/**
 * Who is asking, as far as rate limits go. Railway sets `X-Real-IP` itself; behind any other
 * proxy the address it adds is the LAST `X-Forwarded-For` entry. The first entry is whatever
 * the client chose to send, so it is never used. With no proxy there is only this machine.
 */
export function clientAddress(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",");
  return forwarded?.at(-1)?.trim() || "local";
}
