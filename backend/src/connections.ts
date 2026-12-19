/** What an account's connections are called. The same app connected twice gets a number, so the two can be told apart. */
export interface Named {
  id: string;
  clientName: string;
  createdAt: string;
}

/** Each connection's name: the app's own, and "App #2", "App #3" for later ones of the same app (counting revoked ones). */
export function nameConnections(grants: Named[]): Map<string, string> {
  const oldestFirst = [...grants].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const seen = new Map<string, number>();
  const names = new Map<string, string>();
  for (const grant of oldestFirst) {
    const base = grant.clientName.trim() || "Assistant";
    const nth = (seen.get(base) ?? 0) + 1;
    seen.set(base, nth);
    names.set(grant.id, nth === 1 ? base : `${base} #${nth}`);
  }
  return names;
}
