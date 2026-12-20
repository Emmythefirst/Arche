/** What the screens are told. Money is in dollars, for display only. */

export type MandateStatus = "active" | "expired" | "used" | "done" | "ended";
export type Trust = "verified" | "new" | "unknown";

export interface MandateInfo {
  id: number;
  /** An approval is a one-off rule for a single payment. */
  kind: "mandate" | "approval";
  name: string;
  agent: string;
  budget: number;
  spent: number;
  /** For a budget that renews every day, the most it can pay over its life. Null for one that does not. */
  upTo: number | null;
  /** Everything paid over its life. */
  paid: number;
  max: number;
  secondsLeft: number | null;
  status: MandateStatus;
  services: string[];
}

export interface ReceiptInfo {
  id: string;
  at: string;
  /** The mandate it counts under; for an approved payment, the one that refused it. */
  mandateId: number | null;
  mandateName: string;
  service: string;
  trust: Trust;
  amount: number;
  status: "paid" | "blocked";
  text: string;
  reason: string;
  txHash: string | null;
  /** True when a request for approval was filed for it. */
  asked: boolean;
}

export interface AgentInfo {
  address: string;
  name: string;
  role: string;
  frozen: boolean;
  payments: number;
  refused: number;
  average: number;
  recognized: number | null;
}

export interface ServiceInfo {
  address: string;
  name: string;
  trust: Trust;
  sells: string;
}

export interface WarningInfo {
  id: string;
  mandateId: number | null;
  kind: string;
  body: string;
  nums: string;
}

export interface RequestInfo {
  id: string;
  state: "pending" | "approving" | "approved" | "rejected" | "expired";
  agentName: string;
  service: string;
  trust: Trust;
  amount: number;
  buying: string;
  reason: string;
  mandateName: string;
  maxPayment: number;
  budgetLeft: number;
  createdAt: string;
  decidedAt: string | null;
  expiresAt: string;
  txHash: string | null;
}

export interface LiveInfo {
  running: boolean;
  step: number;
  total: number;
  message: string;
  /** The scripted agent's address on this account. */
  agent: string | null;
  /** What the demo pays, in dollars. */
  cost: number;
  /** On a person's account with no demo mandate running: the mandate they approve first. */
  setup: Record<string, unknown> | null;
}

/** A passkey that can act as the account's owner. */
export interface SignerInfo {
  credentialId: string;
  kind: "passkey" | "wallet";
  /** A wallet's address; empty for a passkey. */
  address: string;
  label: string;
  createdAt: string;
  /** The one this browser signed in with. */
  current: boolean;
}

/** One assistant connected through MCP (an app that signed in, or an access token), and the agent it is. */
export interface AssistantInfo {
  /** The connection's id. */
  id: string;
  /** The key this connection spends with. It is also its agent's address. */
  address: string;
  name: string;
  kind: "signed-in" | "token";
  connectedAt: string;
  lastUsedAt: string | null;
  revoked: boolean;
}

/** A draft the owner has decided. */
export interface DecidedDraft {
  id: string;
  task: string;
  proposedBy: string;
  status: "approved" | "rejected";
  budget: number;
  /** When it was proposed. */
  at: string;
}

/** A mandate an assistant suggests, waiting for the owner. */
export interface ProposalInfo {
  id: string;
  task: string;
  proposedBy: string;
  /** The agent it is for. */
  agent: string;
  budget: number;
  max: number;
  hours: number;
  renews: boolean;
  services: string[];
}

/** What the consent screen is told. */
export interface Consent {
  clientName: string;
  returnsTo: string;
  owner: string;
  demo: boolean;
  /** This browser is signed in as someone who can connect an assistant. */
  signedIn: boolean;
  /** Whose account the assistant would be connected to, if signed in. */
  accountKind: "passkey" | "app" | null;
  account: string | null;
  /** The server can make accounts and sign people in with passkeys. */
  passkeys: boolean;
}

export interface Snapshot {
  now: number;
  owner: string;
  ownerName: string;
  account: string;
  demo: boolean;
  /** This browser has signed in as the owner with a wallet. */
  signedIn: boolean;
  /** Whose account this is: a person's, made with their passkey, or the app's own. */
  accountKind: "passkey" | "app";
  /** The server can make accounts with passkeys. */
  passkeys: boolean;
  balance: number;
  paused: boolean;
  unrecorded: number;
  /** Units of each currency per dollar, for showing amounts in another currency. Empty if the rates are unavailable. */
  rates: Record<string, number>;
  agents: AgentInfo[];
  services: ServiceInfo[];
  mandates: MandateInfo[];
  receipts: ReceiptInfo[];
  warnings: WarningInfo[];
  requests: RequestInfo[];
  live: LiveInfo;
  /** Every connection, newest first. Each spends with a key of its own. */
  assistants: AssistantInfo[];
  /** Where an assistant connects, or null when no assistant key is set up. */
  connectUrl: string | null;
  proposals: ProposalInfo[];
  /** Drafts the owner has approved or rejected, newest first. */
  earlierDrafts: DecidedDraft[];
  /** The owners of a passkey account (passkeys and wallets); empty for any other account. */
  signers: SignerInfo[];
  /** Money the owner sent out, newest first. */
  withdrawals: { txHash: string; to: string; amount: number; at: string }[];
  /** The sponsor can give this account more test money (testnet). */
  testMoney: boolean;
  /** What signs for this browser's session on a person's account. */
  signingWith: "passkey" | "wallet" | null;
}
