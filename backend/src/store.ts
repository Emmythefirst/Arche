/**
 * What Arche remembers off-chain, in SQLite: the rules the owner created, the
 * agent's reports of what it tried, and the payments the chain confirms.
 * Amounts are stored as text because they are 128-bit on-chain.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { SessionEntry } from "./oauth/signin.ts";
import { dataDir } from "@arche/core";

export type Closing = "done" | "ended";

export interface Terms {
  agent: string;
  /** Token units, as text. For an approval both are the approved amount. */
  budget: string;
  maxPayment: string;
  recipients: string[];
  validUntil: number;
  /** Set only for a budget that renews: the window it applies to, and how long the mandate was made to last. */
  periodLedgers?: number;
  durationLedgers?: number;
}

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
  createdAt: string;
  /** What was granted, kept so that an ended mandate can still be shown. */
  terms: Terms | null;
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
  code: number | null;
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
    task TEXT, parentRuleId INTEGER, createdTx TEXT NOT NULL, createdAt TEXT NOT NULL, terms TEXT, closedAs TEXT,
    PRIMARY KEY (account, ruleId));
  CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY, account TEXT NOT NULL, ruleId INTEGER NOT NULL, status TEXT NOT NULL,
    url TEXT NOT NULL, recipient TEXT, amount TEXT, description TEXT, code INTEGER, reason TEXT, txHash TEXT,
    requestHash TEXT NOT NULL, responseHash TEXT, at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS payments (
    account TEXT NOT NULL, txHash TEXT NOT NULL, ruleId INTEGER, recipient TEXT NOT NULL,
    amount TEXT NOT NULL, ledger INTEGER NOT NULL, at TEXT NOT NULL,
    PRIMARY KEY (account, txHash));
  CREATE TABLE IF NOT EXISTS cursors (account TEXT PRIMARY KEY, ledger INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY, credentialId TEXT NOT NULL UNIQUE, publicKey TEXT NOT NULL,
    ledger INTEGER NOT NULL, createdAt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS account_signers (
    credentialId TEXT PRIMARY KEY, account TEXT NOT NULL, publicKey TEXT NOT NULL,
    ruleId INTEGER NOT NULL, label TEXT NOT NULL, createdAt TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'passkey');
  CREATE TABLE IF NOT EXISTS withdrawals (
    txHash TEXT PRIMARY KEY, account TEXT NOT NULL, recipient TEXT NOT NULL, amount TEXT NOT NULL, at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (
    hash TEXT PRIMARY KEY, account TEXT, credential TEXT, expiresAt INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS gifts (
    id INTEGER PRIMARY KEY AUTOINCREMENT, account TEXT NOT NULL, amount TEXT NOT NULL, at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY, account TEXT NOT NULL, agent TEXT NOT NULL, proposedBy TEXT NOT NULL, task TEXT NOT NULL,
    budget TEXT NOT NULL, maxPayment TEXT NOT NULL, durationLedgers INTEGER NOT NULL, recipients TEXT NOT NULL,
    status TEXT NOT NULL, createdAt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS requests (
    id TEXT PRIMARY KEY, account TEXT NOT NULL, ruleId INTEGER NOT NULL, recipient TEXT NOT NULL,
    amount TEXT NOT NULL, url TEXT NOT NULL, description TEXT, code INTEGER NOT NULL, status TEXT NOT NULL,
    createdAt TEXT NOT NULL, expiresAt TEXT NOT NULL, decidedAt TEXT, approvalRuleId INTEGER, txHash TEXT);
`;

export type RequestStatus = "pending" | "approving" | "approved" | "rejected";

/** A refused payment the owner may allow once. */
export interface ApprovalRequest {
  /** Unguessable: it is the one-time link. */
  id: string;
  account: string;
  /** The mandate that refused. */
  ruleId: number;
  recipient: string;
  amount: bigint;
  url: string;
  description: string | null;
  code: number;
  status: RequestStatus;
  createdAt: string;
  expiresAt: string;
  decidedAt: string | null;
  approvalRuleId: number | null;
  /** The approved payment, once the agent has made it. */
  txHash: string | null;
}

/** An account made for someone who signed up with a passkey. */
export interface AccountRecord {
  /** The smart account, `C...`. */
  id: string;
  /** The passkey's id, base64url. */
  credentialId: string;
  /** The passkey's public key, 65 bytes as hex. */
  publicKey: string;
  /** A ledger from just before it was created, where reading its payments can start. */
  ledger: number;
  createdAt: string;
}

/** Money the owner sent out of an account. Not an agent's payment, so it is kept out of receipts. */
export interface Withdrawal {
  txHash: string;
  account: string;
  recipient: string;
  amount: bigint;
  at: string;
}

/** An owner of an account besides the first: a passkey or a Stellar wallet, and the owner rule it holds. */
export interface SignerRecord {
  /** A passkey's id, or `wallet:` and the wallet's address. */
  credentialId: string;
  account: string;
  kind: "passkey" | "wallet";
  /** A passkey's public key (65 bytes as hex), or a wallet's address. */
  publicKey: string;
  ruleId: number;
  label: string;
  createdAt: string;
}

export type ProposalStatus = "pending" | "approving" | "approved" | "rejected";

/** A mandate an assistant suggests. It does nothing until the owner approves it. */
export interface Proposal {
  id: string;
  account: string;
  agent: string;
  proposedBy: string;
  task: string;
  budget: bigint;
  maxPayment: bigint;
  durationLedgers: number;
  /** Set when the assistant asks for a budget that renews. */
  periodLedgers?: number | null;
  recipients: string[];
  status: ProposalStatus;
  createdAt: string;
}

type Row = Record<string, unknown>;
const toProposal = (row: Row) =>
  ({
    ...row,
    budget: BigInt(row.budget as string),
    maxPayment: BigInt(row.maxPayment as string),
    recipients: JSON.parse(row.recipients as string) as string[],
  }) as unknown as Proposal;
const toRequest = (row: Row) => ({ ...row, amount: BigInt(row.amount as string) }) as unknown as ApprovalRequest;

/** The database the scripts share. Ignored by git. */
export function openStore(): Store {
  mkdirSync(dataDir(), { recursive: true });
  return new Store(join(dataDir(), "arche.db"));
}
const amountOf = (value: unknown) => (value === null ? null : BigInt(value as string));

export class Store {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    this.#db = new DatabaseSync(path);
    // The app, the scripts and the MCP server share one file: wait for each other instead of failing.
    this.#db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
    this.#db.exec(SCHEMA);
    // Databases made before wallets could be owners lack the column.
    const signerColumns = this.#db.prepare("PRAGMA table_info(account_signers)").all() as { name: string }[];
    if (!signerColumns.some((column) => column.name === "kind")) {
      this.#db.exec("ALTER TABLE account_signers ADD COLUMN kind TEXT NOT NULL DEFAULT 'passkey'");
    }
    const proposalColumns = this.#db.prepare("PRAGMA table_info(proposals)").all() as { name: string }[];
    if (!proposalColumns.some((column) => column.name === "periodLedgers")) {
      this.#db.exec("ALTER TABLE proposals ADD COLUMN periodLedgers INTEGER");
    }
    // An account's first passkey is its owner rule 0. Accounts made before backups existed have no row for it.
    this.#db.exec(`INSERT OR IGNORE INTO account_signers (credentialId, account, publicKey, ruleId, label, createdAt)
      SELECT credentialId, id, publicKey, 0, 'First passkey', createdAt FROM accounts`);
  }

  recordRule(rule: RuleRecord): void {
    this.#db
      .prepare(
        `INSERT OR REPLACE INTO rules (account, ruleId, kind, name, task, parentRuleId, createdTx, createdAt, terms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        rule.account,
        rule.ruleId,
        rule.kind,
        rule.name,
        rule.task,
        rule.parentRuleId,
        rule.createdTx,
        rule.createdAt,
        rule.terms ? JSON.stringify(rule.terms) : null,
      );
  }

  /**
   * Notes that a rule is no longer on-chain: done, ended early, or just found
   * missing. The first note is kept. Rule ids are never reused.
   */
  close(account: string, ruleId: number, as: Closing): void {
    this.#db
      .prepare("UPDATE rules SET closedAs = ? WHERE account = ? AND ruleId = ? AND closedAs IS NULL")
      .run(as, account, ruleId);
  }

  recordAttempt(attempt: AttemptRecord): void {
    this.#db
      .prepare(
        `INSERT INTO attempts (account, ruleId, status, url, recipient, amount, description, code, reason,
         txHash, requestHash, responseHash, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        attempt.account,
        attempt.ruleId,
        attempt.status,
        attempt.url,
        attempt.recipient,
        attempt.amount?.toString() ?? null,
        attempt.description,
        attempt.code,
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

  rules(account: string): (RuleRecord & { closedAs: Closing | null })[] {
    return this.#all("SELECT * FROM rules WHERE account = ? ORDER BY ruleId", account).map(
      (row) =>
        ({
          ...row,
          terms: row.terms === null ? null : (JSON.parse(row.terms as string) as Terms),
        }) as RuleRecord & { closedAs: Closing | null },
    );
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

  addRequest(request: ApprovalRequest): void {
    this.#db
      .prepare(
        `INSERT INTO requests (id, account, ruleId, recipient, amount, url, description, code, status,
         createdAt, expiresAt, decidedAt, approvalRuleId, txHash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        request.id,
        request.account,
        request.ruleId,
        request.recipient,
        request.amount.toString(),
        request.url,
        request.description,
        request.code,
        request.status,
        request.createdAt,
        request.expiresAt,
        request.decidedAt,
        request.approvalRuleId,
        request.txHash,
      );
  }

  requests(account: string): ApprovalRequest[] {
    return this.#all("SELECT * FROM requests WHERE account = ? ORDER BY createdAt DESC", account).map(toRequest);
  }

  request(id: string): ApprovalRequest | undefined {
    const [row] = this.#all("SELECT * FROM requests WHERE id = ?", id);
    return row ? toRequest(row) : undefined;
  }

  /**
   * Moves a request from one state to another only if it is still in the first.
   * False means someone else got there, which is how a link is used only once.
   */
  moveRequest(id: string, from: RequestStatus, to: RequestStatus, at: string): boolean {
    const result = this.#db
      .prepare("UPDATE requests SET status = ?, decidedAt = ? WHERE id = ? AND status = ?")
      .run(to, at, id, from);
    return result.changes === 1;
  }

  setRequestOutcome(id: string, approvalRuleId: number | null, txHash: string | null): void {
    this.#db
      .prepare("UPDATE requests SET approvalRuleId = COALESCE(?, approvalRuleId), txHash = COALESCE(?, txHash) WHERE id = ?")
      .run(approvalRuleId, txHash, id);
  }

  addAccount(account: AccountRecord): void {
    this.#db
      .prepare("INSERT INTO accounts VALUES (?, ?, ?, ?, ?)")
      .run(account.id, account.credentialId, account.publicKey, account.ledger, account.createdAt);
    // Its first passkey is its owner rule 0.
    this.#db
      .prepare("INSERT OR IGNORE INTO account_signers (credentialId, account, publicKey, ruleId, label, createdAt) VALUES (?, ?, ?, 0, 'First passkey', ?)")
      .run(account.credentialId, account.id, account.publicKey, account.createdAt);
  }

  account(id: string): AccountRecord | undefined {
    return this.#all("SELECT * FROM accounts WHERE id = ?", id)[0] as unknown as AccountRecord | undefined;
  }

  accountByCredential(credentialId: string): AccountRecord | undefined {
    return this.#all("SELECT * FROM accounts WHERE credentialId = ?", credentialId)[0] as unknown as AccountRecord | undefined;
  }

  addWithdrawal(withdrawal: Withdrawal): void {
    this.#db
      .prepare("INSERT OR IGNORE INTO withdrawals VALUES (?, ?, ?, ?, ?)")
      .run(withdrawal.txHash, withdrawal.account, withdrawal.recipient, withdrawal.amount.toString(), withdrawal.at);
  }

  /** The newest first. */
  withdrawals(account: string): Withdrawal[] {
    return this.#all("SELECT * FROM withdrawals WHERE account = ? ORDER BY at DESC", account).map(
      (row) => ({ ...row, amount: BigInt(row.amount as string) }) as unknown as Withdrawal,
    );
  }

  /** Notes that test money is about to go to an account, before it is sent, so two at once cannot overspend. */
  reserveGift(account: string, amount: bigint, at: string): number {
    const result = this.#db.prepare("INSERT INTO gifts (account, amount, at) VALUES (?, ?, ?)").run(account, amount.toString(), at);
    return Number(result.lastInsertRowid);
  }

  /** Takes a reservation back, when the money could not be sent. */
  releaseGift(id: number): void {
    this.#db.prepare("DELETE FROM gifts WHERE id = ?").run(id);
  }

  /** Test money given (or reserved) since a time, as an ISO string. */
  giftedSince(since: string): bigint {
    return this.#all("SELECT amount FROM gifts WHERE at >= ?", since).reduce((sum, row) => sum + BigInt(row.amount as string), 0n);
  }

  /**
   * Forgets an account: its passkeys, rules, payments, drafts, requests and withdrawals as this app
   * keeps them. The account itself stays on Stellar, and the record of test money given stays too,
   * so the daily budget still counts it. Returns how many rows went.
   */
  deleteAccount(account: string): number {
    let removed = 0;
    for (const table of ["rules", "attempts", "payments", "cursors", "accounts", "account_signers", "withdrawals", "proposals", "requests", "sessions"]) {
      // `accounts` names its key `id`; every other table has an `account` column.
      const column = table === "accounts" ? "id" : "account";
      removed += Number(this.#db.prepare(`DELETE FROM ${table} WHERE ${column} = ?`).run(account).changes);
    }
    return removed;
  }

  addSigner(signer: SignerRecord): void {
    this.#db
      .prepare("INSERT INTO account_signers (credentialId, account, publicKey, ruleId, label, createdAt, kind) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(signer.credentialId, signer.account, signer.publicKey, signer.ruleId, signer.label, signer.createdAt, signer.kind);
  }

  signerByCredential(credentialId: string): SignerRecord | undefined {
    return this.#all("SELECT * FROM account_signers WHERE credentialId = ?", credentialId)[0] as unknown as SignerRecord | undefined;
  }

  /** An account's passkeys, oldest first. */
  signersOf(account: string): SignerRecord[] {
    return this.#all("SELECT * FROM account_signers WHERE account = ? ORDER BY createdAt, ruleId", account) as unknown as SignerRecord[];
  }

  /** Takes an owner off the books, and signs out wherever it was signed in. */
  removeSigner(credentialId: string): void {
    this.#db.prepare("DELETE FROM account_signers WHERE credentialId = ?").run(credentialId);
    this.#db.prepare("DELETE FROM sessions WHERE credential = ?").run(credentialId);
  }

  saveSession(hash: string, entry: SessionEntry): void {
    this.#db
      .prepare("INSERT OR REPLACE INTO sessions (hash, account, credential, expiresAt) VALUES (?, ?, ?, ?)")
      .run(hash, entry.account ?? null, entry.credential ?? null, entry.expiresAt);
  }

  session(hash: string): SessionEntry | undefined {
    const row = this.#db.prepare("SELECT account, credential, expiresAt FROM sessions WHERE hash = ?").get(hash) as
      | { account: string | null; credential: string | null; expiresAt: number }
      | undefined;
    if (!row) return undefined;
    return {
      expiresAt: row.expiresAt,
      ...(row.account ? { account: row.account } : {}),
      ...(row.credential ? { credential: row.credential } : {}),
    };
  }

  dropSession(hash: string): void {
    this.#db.prepare("DELETE FROM sessions WHERE hash = ?").run(hash);
  }

  dropExpiredSessions(now: number): void {
    this.#db.prepare("DELETE FROM sessions WHERE expiresAt <= ?").run(now);
  }

  accountCount(): number {
    return (this.#db.prepare("SELECT COUNT(*) AS n FROM accounts").get() as { n: number }).n;
  }

  addProposal(proposal: Proposal): void {
    this.#db
      .prepare(
        `INSERT INTO proposals (id, account, agent, proposedBy, task, budget, maxPayment, durationLedgers, recipients, status,
         createdAt, periodLedgers) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        proposal.id,
        proposal.account,
        proposal.agent,
        proposal.proposedBy,
        proposal.task,
        proposal.budget.toString(),
        proposal.maxPayment.toString(),
        proposal.durationLedgers,
        JSON.stringify(proposal.recipients),
        proposal.status,
        proposal.createdAt,
        proposal.periodLedgers ?? null,
      );
  }

  proposals(account: string): Proposal[] {
    return this.#all("SELECT * FROM proposals WHERE account = ? ORDER BY createdAt DESC", account).map(toProposal);
  }

  /** Only one caller can move a proposal on, so it is approved at most once. */
  moveProposal(id: string, from: ProposalStatus, to: ProposalStatus): boolean {
    return this.#db.prepare("UPDATE proposals SET status = ? WHERE id = ? AND status = ?").run(to, id, from).changes === 1;
  }

  /** The last ledger whose payments have been read. */
  cursor(account: string): number | undefined {
    const [row] = this.#all("SELECT ledger FROM cursors WHERE account = ?", account);
    return row?.ledger as number | undefined;
  }

  setCursor(account: string, ledger: number): void {
    this.#db.prepare("INSERT OR REPLACE INTO cursors VALUES (?, ?)").run(account, ledger);
  }

  disconnect(): void {
    this.#db.close();
  }

  #all(sql: string, account: string): Row[] {
    // node:sqlite returns rows without a prototype; copy them into plain objects.
    return this.#db.prepare(sql).all(account).map((row) => ({ ...row }));
  }
}
