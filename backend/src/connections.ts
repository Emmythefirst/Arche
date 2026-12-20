/** What an account's connections are called. The same app connected twice gets a number, so the two can be told apart. */
export interface Named {
  id: string;
  clientName: string;
  createdAt: string;
}

/**
 * What each app is called: its own name, and "App #2", "App #3" when different apps give themselves the same name
 * (counting revoked ones). Give it each app's first connection.
 */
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

export interface GrantInfo extends Named {
  clientId: string;
}

/**
 * Which app a connection is. An app names itself, and anyone can pick any name, so the name is not trusted.
 * A website that signs in for a person (claude.ai, chatgpt.com) is: an app that is not that website cannot make
 * its codes and tokens arrive there. An app on the person's own computer has no website, so it goes by its
 * name. An access token is its own app, however it is named.
 */
export function appOf(grant: GrantInfo, redirectUris: string[]): string {
  if (grant.clientId === "access-token") return `token:${grant.id}`;
  for (const uri of redirectUris) {
    try {
      const site = new URL(uri);
      if (site.protocol === "https:") return `site:${site.hostname.toLowerCase()}`;
    } catch {
      // Not an address: the next one, or the name.
    }
  }
  return `local:${grant.clientName.trim().toLowerCase()}`;
}

/** An app, and every connection it has made to the account, oldest first. */
export interface AppGroup<T extends GrantInfo> {
  app: string;
  /** The oldest connection: the one whose key the app keeps spending with, however many times it connects again. */
  first: T;
  members: T[];
}

/** Connections grouped by app, the app that came first first. */
export function groupByApp<T extends GrantInfo>(grants: T[], redirectUrisOf: (clientId: string) => string[]): AppGroup<T>[] {
  const oldestFirst = [...grants].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const groups = new Map<string, AppGroup<T>>();
  for (const grant of oldestFirst) {
    const app = appOf(grant, redirectUrisOf(grant.clientId));
    const group = groups.get(app);
    if (group) group.members.push(grant);
    else groups.set(app, { app, first: grant, members: [grant] });
  }
  return [...groups.values()];
}
