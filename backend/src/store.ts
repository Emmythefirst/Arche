/**
 * What Arche remembers off-chain, in SQLite: the rules the owner created, the
 * agent's reports of what it tried, and the payments the chain confirms.
 * Amounts are stored as text because they are 128-bit on-chain.
 */
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

export interface RuleRecord {
  account: string;
  ruleId: number;
  kind: "mandate" | "approval";
  name: string;
  /** What the owner asked for, in their words. */
  task: string | null;
  /** For an approval, the mandate that refused the payment. */
  parentRuleId: number | null;
  createdTx: string;
}

export interface AttemptRecord {
  account: string;
  ruleId: number;
  status: "paid" | "blocked" | "failed";
  url: string;
  recipient: string | null;
  amount: bigint | null;
  /** The seller's own words. Untrusted. */
  description: string | null;
  reason: string | null;
  txHash: string | null;
  requestHash: string;
  responseHash: string | null;
  at: string;
}

export interface PaymentRecord {
  account: string;
  txHash: string;
  /** Null when the transaction carries no rule, which a mandate payment always does. */
  ruleId: number | null;
  recipient: string;
  amount: bigint;
  ledger: number;
  at: string;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS rules (
    account TEXT NOT NULL, ruleId INTEGER NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL,
    task TEXT, parentRuleId INTEGER, createdTx TEXT NOT NULL,
    PRIMARY KEY (account, ruleId));
  CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY, account TEXT NOT NULL, ruleId INTEGER NOT NULL, status TEXT NOT NULL,
    url TEXT NOT NULL, recipient TEXT, amount TEXT, description TEXT, reason TEXT, txHash TEXT,
    requestHash TEXT NOT NULL, responseHash TEXT, at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS payments (
    account TEXT NOT NULL, txHash TEXT NOT NULL, ruleId INTEGER, recipient TEXT NOT NULL,
    amount TEXT NOT NULL, ledger INTEGER NOT NULL, at TEXT NOT NULL,
    PRIMARY KEY (account, txHash));
  CREATE TABLE IF NOT EXISTS cursors (account TEXT PRIMARY KEY, ledger INTEGER NOT NULL);
`;

type Row = Record<string, unknown>;

/** The database the scripts share. Ignored by git. */
export function openStore(): Store {
  const directory = new URL("../../data/", import.meta.url);
  mkdirSync(directory, { recursive: true });
  return new Store(fileURLToPath(new URL("arche.db", directory)));
}
const amountOf = (value: unknown) => (value === null ? null : BigInt(value as string));

export class Store {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    this.#db = new DatabaseSync(path);
    this.#db.exec(SCHEMA);
  }

  recordRule(rule: RuleRecord): void {
    this.#db
      .prepare("INSERT OR REPLACE INTO rules VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(rule.account, rule.ruleId, rule.kind, rule.name, rule.task, rule.parentRuleId, rule.createdTx);
  }

  recordAttempt(attempt: AttemptRecord): void {
    this.#db
      .prepare(
        `INSERT INTO attempts (account, ruleId, status, url, recipient, amount, description, reason,
         txHash, requestHash, responseHash, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        attempt.account,
        attempt.ruleId,
        attempt.status,
        attempt.url,
        attempt.recipient,
        attempt.amount?.toString() ?? null,
        attempt.description,
        attempt.reason,
        attempt.txHash,
        attempt.requestHash,
        attempt.responseHash,
        attempt.at,
      );
  }

  /** Recording the same transaction again changes nothing. */
  recordPayment(payment: PaymentRecord): void {
    this.#db
      .prepare("INSERT OR IGNORE INTO payments VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(
        payment.account,
        payment.txHash,
        payment.ruleId,
        payment.recipient,
        payment.amount.toString(),
        payment.ledger,
        payment.at,
      );
  }

  rules(account: string): RuleRecord[] {
    return this.#all("SELECT * FROM rules WHERE account = ?", account) as unknown as RuleRecord[];
  }

  attempts(account: string): AttemptRecord[] {
    return this.#all("SELECT * FROM attempts WHERE account = ? ORDER BY id", account).map(
      ({ id: _id, ...row }) => ({ ...row, amount: amountOf(row.amount) }) as unknown as AttemptRecord,
    );
  }

  payments(account: string): PaymentRecord[] {
    return this.#all("SELECT * FROM payments WHERE account = ? ORDER BY ledger", account).map(
      (row) => ({ ...row, amount: amountOf(row.amount) }) as unknown as PaymentRecord,
    );
  }

  /** The last ledger whose payments have been read. */
  cursor(account: string): number | undefined {
    const [row] = this.#all("SELECT ledger FROM cursors WHERE account = ?", account);
    return row?.ledger as number | undefined;
  }

  setCursor(account: string, ledger: number): void {
    this.#db.prepare("INSERT OR REPLACE INTO cursors VALUES (?, ?)").run(account, ledger);
  }

  close(): void {
    this.#db.close();
  }

  #all(sql: string, account: string): Row[] {
    // node:sqlite returns rows without a prototype; copy them into plain objects.
    return this.#db.prepare(sql).all(account).map((row) => ({ ...row }));
  }
}
