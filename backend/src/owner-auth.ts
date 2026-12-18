/** Small checks behind "is this the owner?", kept apart from the web framework so they can be tested. */

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** True if a Host header names this machine itself. */
export function isLocalHost(host: string | null): boolean {
  try {
    return LOCAL.has(new URL(`http://${host ?? ""}`).hostname);
  } catch {
    return false;
  }
}

/** The value of one cookie in a Cookie header. */
export function cookieValue(header: string | null, name: string): string | undefined {
  for (const part of (header ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=") || undefined;
  }
  return undefined;
}

/**
 * The address the app is reached at, which assistants' tokens are issued for.
 * `ARCHE_PUBLIC_URL` if set; otherwise the domain Railway gives a service, so a
 * Railway deployment needs no setting; otherwise this machine.
 */
export function publicUrlFrom(env: Record<string, string | undefined>): string {
  const set = env.ARCHE_PUBLIC_URL?.trim();
  if (set) return set.replace(/\/+$/, "");
  const railway = env.RAILWAY_PUBLIC_DOMAIN?.trim();
  return railway ? `https://${railway}` : "http://localhost:3000";
}
