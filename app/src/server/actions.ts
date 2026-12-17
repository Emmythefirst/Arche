import "server-only";
import {
  createMandateFlow,
  endMandateFlow,
  freezeFlow,
  isAddress,
  pauseFlow,
  publicKeyBytes,
  toStroops,
} from "@arche/core";
import type { Deployment, OwnerFlow } from "@arche/core";
import type { Store } from "@arche/backend/store";

/** An owner action: the transactions to sign, and what to remember once done. */
export interface Action {
  flow: OwnerFlow<unknown>;
  done: (result: unknown) => void;
}

/** A request the person can fix; its message is shown to them. */
export class BadRequest extends Error {}

const DURATIONS = new Set([720, 17_280, 120_960]);

function text(value: unknown, field: string, maxBytes: number): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) throw new BadRequest(`${field} is required`);
  if (Buffer.byteLength(trimmed) > maxBytes) throw new BadRequest(`${field} is too long`);
  return trimmed;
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

function createMandate(params: Record<string, unknown>, deployment: Deployment, store: Store, owner: string): Action {
  const name = text(params.name, "Name", 20);
  const task = text(params.task, "Task", 200);
  const agent = address(params.agent, "Agent", "account");
  const budget = amount(params.budget, "Budget");
  const maxPayment = amount(params.maxPayment, "Most per payment");
  if (maxPayment > budget) throw new BadRequest("Most per payment cannot be more than the budget");
  const durationLedgers = Number(params.durationLedgers);
  if (!DURATIONS.has(durationLedgers)) throw new BadRequest("Choose how long the mandate lasts");
  const listed = Array.isArray(params.recipients) ? params.recipients : [];
  const recipients = [...new Set(listed.map((entry) => address(entry, "Recipient")))];
  if (recipients.length === 0) throw new BadRequest("Choose who the agent may pay");
  if (recipients.length > 20) throw new BadRequest("A mandate can list at most 20 recipients");

  const flow = createMandateFlow(
    deployment,
    { name, agentPublicKey: publicKeyBytes(agent), budget, maxPayment, recipients, durationLedgers },
    owner,
  );
  return {
    flow,
    done: (result) => {
      const { ruleId, validUntil, tx } = result as { ruleId: number; validUntil: number; tx: string };
      store.recordRule({
        account: deployment.contracts.account.id,
        ruleId,
        kind: "mandate",
        name,
        task,
        parentRuleId: null,
        createdTx: tx,
        terms: { agent, budget: String(budget), maxPayment: String(maxPayment), recipients, validUntil },
      });
    },
  };
}

export function prepareAction(
  type: unknown,
  params: Record<string, unknown>,
  deployment: Deployment,
  store: Store,
  owner: string,
): Action {
  switch (type) {
    case "create-mandate":
      return createMandate(params, deployment, store, owner);
    case "end-mandate": {
      const ruleId = Number(params.ruleId);
      // Rule 0 is the owner's own; ending it would lock the account.
      if (!Number.isInteger(ruleId) || ruleId <= 0) throw new BadRequest("Unknown mandate");
      // Done and ended early are the same on-chain: the rule is removed.
      const as = params.as === "done" ? "done" : "ended";
      return {
        flow: endMandateFlow(deployment, ruleId, owner),
        done: () => store.close(deployment.contracts.account.id, ruleId, as),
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
