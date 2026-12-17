import "server-only";
import {
  createApprovalFlow,
  createMandateFlow,
  endMandateFlow,
  freezeFlow,
  isAddress,
  keyFromEnv,
  pauseFlow,
  publicKeyBytes,
  toStroops,
} from "@arche/core";
import type { Deployment, OwnerFlow } from "@arche/core";
import { purchase } from "@arche/backend/purchase";
import { requestState } from "@arche/backend/requests";
import { addressFromEnv, store } from "./context";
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

function createMandate(params: Record<string, unknown>, deployment: Deployment, owner: string): Action {
  const task = text(params.task, "Task", 200);
  const name = params.name ? text(params.name, "Name", 20) : ruleName(task);
  const agent = address(params.agent, "Agent", "account");
  const budget = amount(params.budget, "Budget");
  const maxPayment = amount(params.maxPayment, "Most per payment");
  if (maxPayment > budget) throw new BadRequest("Most per payment cannot be more than the budget");
  const durationLedgers = Number(params.durationLedgers);
  if (!DURATIONS.has(durationLedgers)) throw new BadRequest("Choose how long the mandate lasts");
  const listed = Array.isArray(params.recipients) ? params.recipients : [];
  const recipients = [...new Set(listed.map((entry) => address(entry, "Recipient")))];
  if (recipients.length === 0) throw new BadRequest("Pick at least one service");
  if (recipients.length > 20) throw new BadRequest("A mandate can list at most 20 services");

  return {
    flow: createMandateFlow(
      deployment,
      { name, agentPublicKey: publicKeyBytes(agent), budget, maxPayment, recipients, durationLedgers },
      owner,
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
        terms: { agent, budget: String(budget), maxPayment: String(maxPayment), recipients, validUntil },
      });
    },
  };
}

/** Allows one refused payment, then has our agent make it. */
function approveRequest(params: Record<string, unknown>, deployment: Deployment, owner: string): Action {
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
      if (agent !== addressFromEnv("AGENT_SECRET")) return;
      const url = await ourUrl(deployment, request.url);
      if (!url) return;
      const paid = await purchase({
        deployment,
        store: store(),
        agent: keyFromEnv("AGENT_SECRET"),
        url,
        ruleId,
        approved: true,
      });
      if (paid.status === "paid") store().setRequestOutcome(request.id, null, paid.transaction);
    },
  };
}

/** Saying no needs no signature: nothing on-chain has to change. */
export function rejectRequest(params: Record<string, unknown>, deployment: Deployment): void {
  const request = store().request(String(params.id));
  if (!request || request.account !== deployment.contracts.account.id) throw new BadRequest("Unknown request");
  if (!store().moveRequest(request.id, "pending", "rejected", now())) {
    throw new BadRequest("This request has already been decided");
  }
}

export function prepareAction(
  type: unknown,
  params: Record<string, unknown>,
  deployment: Deployment,
  owner: string,
): Action {
  switch (type) {
    case "create-mandate":
      return createMandate(params, deployment, owner);
    case "approve-request":
      return approveRequest(params, deployment, owner);
    case "end-mandate": {
      const ruleId = Number(params.ruleId);
      // Rule 0 is the owner's own; ending it would lock the account.
      if (!Number.isInteger(ruleId) || ruleId <= 0) throw new BadRequest("Unknown mandate");
      // Done and ended early are the same on-chain: the rule is removed.
      const as = params.as === "done" ? "done" : "ended";
      return {
        flow: endMandateFlow(deployment, ruleId, owner),
        done: () => store().close(deployment.contracts.account.id, ruleId, as),
      };
    }
    case "pause":
      return { flow: pauseFlow(deployment, params.paused === true, owner), done: () => {} };
    case "freeze": {
      const agent = publicKeyBytes(address(params.agent, "Agent", "account"));
      return { flow: freezeFlow(deployment, agent, params.frozen === true, owner), done: () => {} };
    }
    default:
      throw new BadRequest("Unknown action");
  }
}
