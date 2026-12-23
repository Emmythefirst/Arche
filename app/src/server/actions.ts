import "server-only";
import {
  addBackupFlow,
  addWalletBackupFlow,
  createApprovalFlow,
  createMandateFlow,
  DAY_LEDGERS,
  endMandateFlow,
  freezeFlow,
  isAddress,
  keyFromEnv,
  pauseFlow,
  publicKeyBytes,
  removeOwnerFlow,
  toStroops,
  withdrawFlow,
} from "@arche/core";
import type { Deployment, OwnerAuthority, OwnerFlow } from "@arche/core";
import { purchase } from "@arche/backend/purchase";
import { requestState } from "@arche/backend/requests";
import { sponsorKey } from "./accounts";
import { demoAgent, isOwnAccount, store } from "./context";
import { mcpResource } from "@arche/backend/mcp/http";
import { issueAccessToken } from "@arche/backend/oauth/server";
import { connectionMembers, oauthStore, publicUrl } from "./oauth";
import { ourUrl } from "./shops";

/** An owner action: the transactions to sign, and what happens around them. */
export interface Action {
  flow: OwnerFlow<unknown>;
  done: (result: unknown) => void | Promise<void>;
  /** Called if the action is given up or fails. */
  abandon?: () => void;
}

/** A request the person can fix; its message is shown to them. */
export class BadRequest extends Error {}

/** 1 hour, 6 hours, 24 hours and 7 days, in ledgers. */
const DURATIONS = new Set([720, 4_320, 17_280, 120_960]);
const APPROVAL_LEDGERS = 180; // About fifteen minutes.
/** A budget that renews every day lasts 7 or 30 days. */
const RENEWING_DURATIONS = new Set([120_960, 518_400]);

const now = () => new Date().toISOString();

function text(value: unknown, field: string, maxBytes: number): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) throw new BadRequest(`${field} is required`);
  if (Buffer.byteLength(trimmed) > maxBytes) throw new BadRequest(`${field} is too long`);
  return trimmed;
}

/** The rule's name on-chain holds 20 bytes. */
function ruleName(task: string): string {
  let name = "";
  for (const character of task.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")) {
    if (Buffer.byteLength(name + character) > 20) break;
    name += character;
  }
  return name.replace(/^-|-$/g, "") || "task";
}

function amount(value: unknown, field: string): bigint {
  let units: bigint;
  try {
    units = toStroops(String(value).trim());
  } catch {
    throw new BadRequest(`${field} must be a number, for example 1.50`);
  }
  if (units <= 0n) throw new BadRequest(`${field} must be more than zero`);
  return units;
}

function address(value: unknown, field: string, kind: "any" | "account" = "any"): string {
  const candidate = typeof value === "string" ? value.trim() : "";
  if (!isAddress(candidate) || (kind === "account" && !candidate.startsWith("G"))) {
    throw new BadRequest(`${field} is not a Stellar address`);
  }
  return candidate;
}

interface Terms {
  task: string;
  name: string;
  agent: string;
  budget: bigint;
  maxPayment: bigint;
  durationLedgers: number;
  recipients: string[];
  /** Set for a budget that renews. */
  periodLedgers?: number;
}

/** Adds a mandate to the account and records what it is for. */
function addMandate(terms: Terms, deployment: Deployment, owner: string, authorizer?: OwnerAuthority): Action {
  const { task, name, agent, budget, maxPayment, durationLedgers, recipients, periodLedgers } = terms;
  return {
    flow: createMandateFlow(
      deployment,
      { name, agentPublicKey: publicKeyBytes(agent), budget, maxPayment, recipients, durationLedgers, periodLedgers },
      owner,
      authorizer,
    ),
    done: (result) => {
      const { ruleId, validUntil, tx } = result as { ruleId: number; validUntil: number; tx: string };
      store().recordRule({
        account: deployment.contracts.account.id,
        ruleId,
        kind: "mandate",
        name,
        task,
        parentRuleId: null,
        createdTx: tx,
        createdAt: now(),
        terms: {
          agent,
          budget: String(budget),
          maxPayment: String(maxPayment),
          recipients,
          validUntil,
          ...(periodLedgers ? { periodLedgers, durationLedgers } : {}),
        },
      });
    },
  };
}

/** The terms in a form: checked the same way whether the owner made them or changed an assistant's. */
function termsFrom(params: Record<string, unknown>): Terms {
  const task = text(params.task, "Task", 200);
  const name = params.name ? text(params.name, "Name", 20) : ruleName(task);
  const agent = address(params.agent, "Agent", "account");
  const budget = amount(params.budget, "Budget");
  const maxPayment = amount(params.maxPayment, "Most per payment");
  if (maxPayment > budget) throw new BadRequest("Most per payment cannot be more than the budget");
  const durationLedgers = Number(params.durationLedgers);
  const renews = params.renews === true;
  if (!(renews ? RENEWING_DURATIONS : DURATIONS).has(durationLedgers)) throw new BadRequest("Choose how long the mandate lasts");
  const listed = Array.isArray(params.recipients) ? params.recipients : [];
  const recipients = [...new Set(listed.map((entry) => address(entry, "Recipient")))];
  if (recipients.length === 0) throw new BadRequest("Pick at least one service");
  if (recipients.length > 20) throw new BadRequest("A mandate can list at most 20 services");
  return { task, name, agent, budget, maxPayment, durationLedgers, recipients, periodLedgers: renews ? DAY_LEDGERS : undefined };
}

function createMandate(
  params: Record<string, unknown>,
  deployment: Deployment,
  owner: string,
  authorizer?: OwnerAuthority,
): Action {
  return addMandate(termsFrom(params), deployment, owner, authorizer);
}

/** The owner's yes to what an assistant proposed, on exactly the terms shown. */
function approveProposal(
  params: Record<string, unknown>,
  deployment: Deployment,
  owner: string,
  authorizer?: OwnerAuthority,
): Action {
  const account = deployment.contracts.account.id;
  const proposal = store()
    .proposals(account)
    .find((candidate) => candidate.id === String(params.id));
  if (!proposal) throw new BadRequest("Unknown draft");
  // With changes from the owner: checked like a new mandate, and always for the agent that proposed it.
  // This happens before the draft is touched, so a refused change leaves it waiting.
  const changes = params.terms;
  const terms =
    changes && typeof changes === "object"
      ? termsFrom({ ...(changes as Record<string, unknown>), agent: proposal.agent })
      : { ...proposal, name: ruleName(proposal.task), periodLedgers: proposal.periodLedgers ?? undefined };
  if (!store().moveProposal(proposal.id, "pending", "approving")) {
    throw new BadRequest("This draft has already been decided");
  }
  const action = addMandate(terms, deployment, owner, authorizer);
  return {
    flow: action.flow,
    abandon: () => void store().moveProposal(proposal.id, "approving", "pending"),
    done: async (result) => {
      await action.done(result);
      store().moveProposal(proposal.id, "approving", "approved");
    },
  };
}

/** Allows one refused payment, then has our agent make it. */
function approveRequest(
  params: Record<string, unknown>,
  deployment: Deployment,
  owner: string,
  authorizer?: OwnerAuthority,
): Action {
  const account = deployment.contracts.account.id;
  const request = store().request(String(params.id));
  if (!request || request.account !== account) throw new BadRequest("Unknown request");
  const agent = store().rules(account).find((rule) => rule.ruleId === request.ruleId)?.terms?.agent;
  if (!agent) throw new BadRequest("The mandate behind this request is not known here");
  if (requestState(request, Date.now()) !== "pending" || !store().moveRequest(request.id, "pending", "approving", now())) {
    throw new BadRequest("This request has already been decided or has expired");
  }

  return {
    flow: createApprovalFlow(
      deployment,
      {
        agentPublicKey: publicKeyBytes(agent),
        recipient: request.recipient,
        amount: request.amount,
        durationLedgers: APPROVAL_LEDGERS,
      },
      owner,
      authorizer,
    ),
    abandon: () => void store().moveRequest(request.id, "approving", "pending", now()),
    done: async (result) => {
      const { ruleId, validUntil, tx } = result as { ruleId: number; validUntil: number; tx: string };
      store().recordRule({
        account,
        ruleId,
        kind: "approval",
        name: "approval",
        task: null,
        parentRuleId: request.ruleId,
        createdTx: tx,
        createdAt: now(),
        terms: {
          agent,
          budget: String(request.amount),
          maxPayment: String(request.amount),
          recipients: [request.recipient],
          validUntil,
        },
      });
      store().setRequestOutcome(request.id, ruleId, null);
      store().moveRequest(request.id, "approving", "approved", now());

      // Our own agent buys at once. Another agent would collect the approval itself.
      const ours = demoAgent(account);
      if (!ours || agent !== ours.publicKey()) return;
      const url = await ourUrl(deployment, request.url);
      if (!url) return;
      const paid = await purchase({
        deployment,
        store: store(),
        agent: ours,
        feeSource: isOwnAccount(account) ? undefined : sponsorKey(),
        url,
        ruleId,
        approved: true,
      });
      if (paid.status === "paid") store().setRequestOutcome(request.id, null, paid.transaction);
    },
  };
}

const MAX_PASSKEYS = 5;

/** Adds a second passkey as an owner. The registration was checked before this was called. */
function addBackup(params: Record<string, unknown>, deployment: Deployment, owner: string, authorizer?: OwnerAuthority): Action {
  if (!authorizer) throw new BadRequest("Backup owners are for accounts made with a passkey");
  const account = deployment.contracts.account.id;
  const credentialId = String(params.credentialId ?? "");
  const publicKey = String(params.publicKey ?? "");
  const label = typeof params.label === "string" && params.label.trim() ? params.label.trim().slice(0, 30) : "Backup passkey";
  if (store().signersOf(account).length >= MAX_PASSKEYS) throw new BadRequest(`An account can have at most ${MAX_PASSKEYS} passkeys`);
  if (store().signerByCredential(credentialId)) throw new BadRequest("That passkey is already on an account");
  return {
    flow: addBackupFlow(deployment, "backup", new Uint8Array(Buffer.from(publicKey, "hex")), owner, authorizer),
    done: (result) => {
      const { ruleId } = result as { ruleId: number };
      store().addSigner({ credentialId, account, kind: "passkey", publicKey, ruleId, label, createdAt: now() });
    },
  };
}

/** Sends money out of the account to any address. Only an owner can; an agent's mandates cannot. */
function withdraw(params: Record<string, unknown>, deployment: Deployment, owner: string, authorizer?: OwnerAuthority): Action {
  const account = deployment.contracts.account.id;
  const to = address(params.to, "Address");
  if (to === account) throw new BadRequest("That is this account's own address");
  const sent = amount(params.amount, "Amount");
  return {
    flow: withdrawFlow(deployment, to, sent, owner, authorizer),
    done: (result) => store().addWithdrawal({ txHash: (result as { hash: string }).hash, account, recipient: to, amount: sent, at: now() }),
  };
}

/** Adds a Stellar wallet as another owner. It signs its own transactions, so it pays its own fees. */
function addWalletBackup(params: Record<string, unknown>, deployment: Deployment, owner: string, authorizer?: OwnerAuthority): Action {
  if (!authorizer) throw new BadRequest("Backup owners are for accounts made with a passkey");
  const account = deployment.contracts.account.id;
  const wallet = address(params.address, "Wallet", "account");
  const label = typeof params.label === "string" && params.label.trim() ? params.label.trim().slice(0, 30) : "Stellar wallet";
  if (store().signersOf(account).length >= MAX_PASSKEYS) throw new BadRequest(`An account can have at most ${MAX_PASSKEYS} owners`);
  if (store().signerByCredential(`wallet:${wallet}`)) throw new BadRequest("That wallet already owns an account");
  return {
    flow: addWalletBackupFlow(deployment, "wallet", wallet, owner, authorizer),
    done: (result) => {
      const { ruleId } = result as { ruleId: number };
      store().addSigner({ credentialId: `wallet:${wallet}`, account, kind: "wallet", publicKey: wallet, ruleId, label, createdAt: now() });
    },
  };
}

/** Removes one of an account's owners, as long as another remains. */
function removeSigner(params: Record<string, unknown>, deployment: Deployment, owner: string, authorizer?: OwnerAuthority): Action {
  if (!authorizer) throw new BadRequest("Owners can only be removed from accounts made with a passkey");
  const account = deployment.contracts.account.id;
  const signers = store().signersOf(account);
  const target = signers.find((signer) => signer.credentialId === String(params.credentialId));
  if (!target) throw new BadRequest("Unknown owner");
  if (signers.length < 2) throw new BadRequest("Add another owner first: an account must keep one");
  return {
    flow: removeOwnerFlow(deployment, target.ruleId, owner, authorizer),
    done: () => store().removeSigner(target.credentialId),
  };
}

/**
 * Actions that change nothing on-chain need no signature of their own, but the
 * caller must still be the owner (see `owner.ts`). Returns undefined for any
 * other action.
 */
export function unsignedAction(
  type: unknown,
  params: Record<string, unknown>,
  deployment: Deployment,
): (() => Record<string, unknown> | void) | undefined {
  switch (type) {
    case "reject-request":
      return () => rejectRequest(params, deployment);
    case "reject-proposal":
      return () => {
        const mine = store()
          .proposals(deployment.contracts.account.id)
          .some((proposal) => proposal.id === String(params.id));
        if (!mine) throw new BadRequest("Unknown draft");
        if (!store().moveProposal(String(params.id), "pending", "rejected")) {
          throw new BadRequest("This draft has already been decided");
        }
      };
    case "create-access-token":
      // For clients that cannot sign in with OAuth. Shown to the owner once.
      return () => {
        const name = typeof params.name === "string" ? params.name : "";
        const days = Number(params.days);
        try {
          const account = deployment.contracts.account.id;
          return { token: issueAccessToken(oauthStore(), name, days, mcpResource(publicUrl()), account, Date.now()) };
        } catch (error) {
          throw new BadRequest((error as Error).message);
        }
      };
    case "revoke-connection":
      return () => {
        const grant = oauthStore().grant(String(params.id));
        // Only a connection to this account is this owner's to end.
        if (!grant || grant.account !== deployment.contracts.account.id) throw new BadRequest("Unknown connection");
        // An app is one agent: ending it ends every connection it has made.
        for (const member of connectionMembers(deployment.contracts.account.id, grant.id)) oauthStore().revokeGrant(member, now());
      };
    case "revoke-assistant":
      return () => {
        for (const grant of oauthStore().grants(deployment.contracts.account.id)) oauthStore().revokeGrant(grant.id, now());
      };
    default:
      return undefined;
  }
}

function rejectRequest(params: Record<string, unknown>, deployment: Deployment): void {
  const request = store().request(String(params.id));
  if (!request || request.account !== deployment.contracts.account.id) throw new BadRequest("Unknown request");
  if (!store().moveRequest(request.id, "pending", "rejected", now())) {
    throw new BadRequest("This request has already been decided");
  }
}

/**
 * `owner` is the transaction's source: the owner's own account, or whoever pays
 * the fee when an `authorizer` (a passkey) approves instead.
 */
export function prepareAction(
  type: unknown,
  params: Record<string, unknown>,
  deployment: Deployment,
  owner: string,
  authorizer?: OwnerAuthority,
): Action {
  switch (type) {
    case "create-mandate":
      return createMandate(params, deployment, owner, authorizer);
    case "approve-request":
      return approveRequest(params, deployment, owner, authorizer);
    case "approve-proposal":
      return approveProposal(params, deployment, owner, authorizer);
    case "add-backup":
      return addBackup(params, deployment, owner, authorizer);
    case "withdraw":
      return withdraw(params, deployment, owner, authorizer);
    case "add-wallet-backup":
      return addWalletBackup(params, deployment, owner, authorizer);
    case "remove-signer":
      return removeSigner(params, deployment, owner, authorizer);
    case "end-mandate": {
      const ruleId = Number(params.ruleId);
      // Rule 0 is the owner's own; ending it would lock the account.
      if (!Number.isInteger(ruleId) || ruleId <= 0) throw new BadRequest("Unknown mandate");
      // A passkey or wallet that owns the account holds a rule too: those go through remove-signer, which keeps one.
      if (store().signersOf(deployment.contracts.account.id).some((signer) => signer.ruleId === ruleId)) {
        throw new BadRequest("That is an owner, not a mandate");
      }
      // Done and ended early are the same on-chain: the rule is removed.
      const as = params.as === "done" ? "done" : "ended";
      return {
        flow: endMandateFlow(deployment, ruleId, owner, authorizer),
        done: () => store().close(deployment.contracts.account.id, ruleId, as),
      };
    }
    case "pause":
      return { flow: pauseFlow(deployment, params.paused === true, owner, authorizer), done: () => {} };
    case "freeze": {
      const agent = publicKeyBytes(address(params.agent, "Agent", "account"));
      return { flow: freezeFlow(deployment, agent, params.frozen === true, owner, authorizer), done: () => {} };
    }
    default:
      throw new BadRequest("Unknown action");
  }
}
