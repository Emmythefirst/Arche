/**
 * OAuth records, in the same SQLite file as everything else. Codes and tokens
 * are stored only as hashes, so the database alone cannot be used to connect.
 */
import { DatabaseSync } from "node:sqlite";

export interface Client {
  id: string;
  name: string;
  redirectUris: string[];
  createdAt: string;
}

/** One assistant the owner let in. Revoking it ends every token it has. */
export interface Grant {
  id: string;
  clientId: string;
  clientName: string;
  /** The account it lets an assistant work on. Empty only for connections made before accounts were separate. */
  account: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface Code {
  hash: string;
  grantId: string;
  clientId: string;
  redirectUri: string;
  challenge: string;
  resource: string;
  expiresAt: number;
  used: boolean;
}

export interface Token {
  hash: string;
  kind: "access" | "refresh";
  grantId: string;
  resource: string;
  expiresAt: number;
  used: boolean;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS oauth_clients (id TEXT PRIMARY KEY, name TEXT NOT NULL, redirectUris TEXT NOT NULL, createdAt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS oauth_grants (id TEXT PRIMARY KEY, clientId TEXT NOT NULL, clientName TEXT NOT NULL,
    createdAt TEXT NOT NULL, lastUsedAt TEXT, revokedAt TEXT, account TEXT);
  CREATE TABLE IF NOT EXISTS oauth_codes (hash TEXT PRIMARY KEY, grantId TEXT NOT NULL, clientId TEXT NOT NULL,
    redirectUri TEXT NOT NULL, challenge TEXT NOT NULL, resource TEXT NOT NULL, expiresAt INTEGER NOT NULL, used INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS oauth_tokens (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, grantId TEXT NOT NULL,
    resource TEXT NOT NULL, expiresAt INTEGER NOT NULL, used INTEGER NOT NULL);
`;

type Row = Record<string, unknown>;

export class OAuthStore {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    this.#db = new DatabaseSync(path);
    // The app, the scripts and the MCP server share one file: wait for each other instead of failing.
    this.#db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
    this.#db.exec(SCHEMA);
    // Databases made before grants named an account lack the column.
    const columns = this.#db.prepare("PRAGMA table_info(oauth_grants)").all() as { name: string }[];
    if (!columns.some((column) => column.name === "account")) this.#db.exec("ALTER TABLE oauth_grants ADD COLUMN account TEXT");
  }

  /** Gives connections that name no account to `account`: the app's own, which they were made for. */
  adoptUnowned(account: string): void {
    this.#db.prepare("UPDATE oauth_grants SET account = ? WHERE account IS NULL").run(account);
  }

  addClient(client: Client): void {
    this.#db
      .prepare("INSERT INTO oauth_clients VALUES (?, ?, ?, ?)")
      .run(client.id, client.name, JSON.stringify(client.redirectUris), client.createdAt);
  }

  client(id: string): Client | undefined {
    const row = this.#one("SELECT * FROM oauth_clients WHERE id = ?", id);
    return row ? ({ ...row, redirectUris: JSON.parse(row.redirectUris as string) } as Client) : undefined;
  }

  clientCount(): number {
    return (this.#db.prepare("SELECT COUNT(*) AS n FROM oauth_clients").get() as { n: number }).n;
  }

  /**
   * Forgets clients that registered before `before` and never got a connection. Registration needs no
   * sign-in, so without this a stray script, or many reconnects, would fill the table for good.
   */
  pruneClients(before: string): number {
    const result = this.#db
      .prepare("DELETE FROM oauth_clients WHERE createdAt < ? AND id NOT IN (SELECT clientId FROM oauth_grants)")
      .run(before);
    return Number(result.changes);
  }

  addGrant(grant: Grant): void {
    this.#db
      .prepare("INSERT INTO oauth_grants (id, clientId, clientName, createdAt, lastUsedAt, revokedAt, account) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(grant.id, grant.clientId, grant.clientName, grant.createdAt, grant.lastUsedAt, grant.revokedAt, grant.account);
  }

  grant(id: string): Grant | undefined {
    return this.#one("SELECT * FROM oauth_grants WHERE id = ?", id) as Grant | undefined;
  }

  /**
   * The connections to an account whose app came back for its token. The owner's yes records a connection
   * before that, and if the app never returns (a failed sign-in) it is not one worth showing.
   */
  finished(account: string): Set<string> {
    const rows = this.#db
      .prepare("SELECT DISTINCT t.grantId AS id FROM oauth_tokens t JOIN oauth_grants g ON g.id = t.grantId WHERE g.account = ?")
      .all(account) as { id: string }[];
    return new Set(rows.map((row) => row.id));
  }

  /** The oldest finished connection to an account, revoked or not: the one that keeps the account's own key. */
  firstGrantId(account: string): string | undefined {
    const row = this.#db
      .prepare(
        "SELECT id FROM oauth_grants g WHERE account = ? AND EXISTS (SELECT 1 FROM oauth_tokens t WHERE t.grantId = g.id) ORDER BY createdAt ASC, id ASC LIMIT 1",
      )
      .get(account) as
      | { id: string }
      | undefined;
    return row?.id;
  }

  /** The connections to one account, newest first. */
  grants(account: string): Grant[] {
    return this.#db
      .prepare("SELECT * FROM oauth_grants WHERE account = ? ORDER BY createdAt DESC")
      .all(account)
      .map((row) => ({ ...row }) as unknown as Grant);
  }

  touchGrant(id: string, at: string): void {
    this.#db.prepare("UPDATE oauth_grants SET lastUsedAt = ? WHERE id = ?").run(at, id);
  }

  revokeGrant(id: string, at: string): void {
    this.#db.prepare("UPDATE oauth_grants SET revokedAt = COALESCE(revokedAt, ?) WHERE id = ?").run(at, id);
  }

  addCode(code: Code): void {
    this.#db
      .prepare("INSERT INTO oauth_codes VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(code.hash, code.grantId, code.clientId, code.redirectUri, code.challenge, code.resource, code.expiresAt, 0);
  }

  code(hash: string): Code | undefined {
    const row = this.#one("SELECT * FROM oauth_codes WHERE hash = ?", hash);
    return row ? ({ ...row, used: row.used === 1 } as unknown as Code) : undefined;
  }

  /** True only for the first caller, so a code or refresh token works once. */
  spend(table: "oauth_codes" | "oauth_tokens", hash: string): boolean {
    return this.#db.prepare(`UPDATE ${table} SET used = 1 WHERE hash = ? AND used = 0`).run(hash).changes === 1;
  }

  addToken(token: Token): void {
    this.#db
      .prepare("INSERT INTO oauth_tokens VALUES (?, ?, ?, ?, ?, ?)")
      .run(token.hash, token.kind, token.grantId, token.resource, token.expiresAt, 0);
  }

  token(hash: string): Token | undefined {
    const row = this.#one("SELECT * FROM oauth_tokens WHERE hash = ?", hash);
    return row ? ({ ...row, used: row.used === 1 } as unknown as Token) : undefined;
  }

  /** Removes every connection to an account, with the codes and tokens that belong to them. */
  removeAccount(account: string): void {
    const own = "(SELECT id FROM oauth_grants WHERE account = ?)";
    this.#db.prepare(`DELETE FROM oauth_tokens WHERE grantId IN ${own}`).run(account);
    this.#db.prepare(`DELETE FROM oauth_codes WHERE grantId IN ${own}`).run(account);
    this.#db.prepare("DELETE FROM oauth_grants WHERE account = ?").run(account);
  }

  #one(sql: string, value: string): Row | undefined {
    const row = this.#db.prepare(sql).get(value);
    return row ? { ...row } : undefined;
  }
}
