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
}

/** One way into Arche that the owner allowed: an assistant that signed in, or an access token. */
export interface ConnectionInfo {
  id: string;
  name: string;
  kind: "signed-in" | "token";
  connectedAt: string;
  lastUsedAt: string | null;
  revoked: boolean;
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

/** An assistant connected through MCP, and the key it spends with. */
export interface AssistantInfo {
  address: string;
  name: string;
  /** Where an assistant connects. */
  url: string;
  connectedAt: string | null;
  lastUsedAt: string | null;
  connected: boolean;
  /** It was connected once, and every connection has since been revoked. */
  revoked: boolean;
  /** Everything connected, newest first. All of it spends with the one key. */
  connections: ConnectionInfo[];
}

/** A mandate an assistant suggests, waiting for the owner. */
export interface ProposalInfo {
  id: string;
  task: string;
  proposedBy: string;
  budget: number;
  max: number;
  hours: number;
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
  assistant: AssistantInfo | null;
  proposals: ProposalInfo[];
  /** The owners of a passkey account (passkeys and wallets); empty for any other account. */
  signers: SignerInfo[];
  /** Money the owner sent out, newest first. */
  withdrawals: { txHash: string; to: string; amount: number; at: string }[];
  /** The sponsor can give this account more test money (testnet). */
  testMoney: boolean;
  /** What signs for this browser's session on a person's account. */
  signingWith: "passkey" | "wallet" | null;
}
