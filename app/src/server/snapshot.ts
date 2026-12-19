import "server-only";
/** Everything the screens show, read from the chain and the database. */
import { usdcHeld } from "@arche/core";
import type { Deployment } from "@arche/core";
import { exchangeRates } from "@arche/backend/fx";
import { CURRENCY_CODES } from "@/lib/currencies";
import { readOverview } from "@arche/backend/overview";
import type { MandateView } from "@arche/backend/overview";
import { buildReceipts } from "@arche/backend/receipts";
import type { Receipt } from "@arche/backend/receipts";
import { requestState } from "@arche/backend/requests";
import { agentStats } from "@arche/backend/stats";
import type { ApprovalRequest } from "@arche/backend/store";
import { findWarnings } from "@arche/backend/warnings";
import { mcpResource } from "@arche/backend/mcp/http";
import type { AssistantInfo, RequestInfo, Snapshot } from "@/lib/snapshot";
import { addressFromEnv, agentName, refreshPayments, registry, store } from "./context";
import { passkeysAvailable } from "./accounts";
import { demoAllowed, hasSession, passkeyAccount, passkeySigner } from "./owner";
import { assistantKey, assistantName, oauthStore, publicUrl } from "./oauth";
import { liveInfo } from "./live";

const dollars = (units: bigint) => Number(units) / 10_000_000;

function nameOfMandate(view: MandateView, known: MandateView[]): string {
  const { rule } = view;
  if (rule.kind === "mandate") return rule.task ?? rule.name;
  const merchant = registry().get(rule.terms?.recipients[0] ?? "")?.name ?? "one service";
  const parent = known.find((other) => other.rule.ruleId === rule.parentRuleId);
  return `One-off: ${merchant}${parent ? "" : " (approved)"}`;
}

function requestInfo(
  request: ApprovalRequest,
  mandates: MandateView[],
  receipts: Receipt[],
  now: number,
  nameOf: (key: string | null) => string,
): RequestInfo {
  const merchant = registry().get(request.recipient);
  const mandate = mandates.find((view) => view.rule.ruleId === request.ruleId);
  const terms = mandate?.rule.terms;
  const agent = nameOf(terms?.agent ?? null);
  const refusal = receipts.find(
    (receipt) =>
      receipt.status === "blocked" &&
      receipt.mandate.ruleId === request.ruleId &&
      receipt.merchant.address === request.recipient &&
      receipt.amount === request.amount,
  );
  const budget = BigInt(terms?.budget ?? 0);
  const spent = mandate?.spent ?? 0n;
  return {
    id: request.id,
    state: requestState(request, now),
    agentName: agent,
    service: merchant?.name ?? "an unrecognized seller",
    trust: merchant?.trust ?? "unknown",
    amount: dollars(request.amount),
    buying: request.description ?? "not described by the seller",
    reason: refusal?.reason ?? "A limit on the mandate refused it.",
    mandateName: mandate ? nameOfMandate(mandate, mandates) : `rule ${request.ruleId}`,
    maxPayment: dollars(BigInt(terms?.maxPayment ?? 0)),
    budgetLeft: dollars(budget > spent ? budget - spent : 0n),
    createdAt: request.createdAt,
    decidedAt: request.decidedAt,
    expiresAt: request.expiresAt,
    txHash: request.txHash,
  };
}

export async function snapshot(current: Deployment, request: Request): Promise<Snapshot> {
  // Someone signed in with a passkey sees their own account, with none of the app's demo parts.
  const person = passkeyAccount(request);
  const { id: account, owner } = current.contracts.account;
  const now = Date.now();
  await refreshPayments(current);
  const [overview, held, rate] = await Promise.all([
    readOverview(current, store()),
    usdcHeld(current, account, owner),
    exchangeRates(),
  ]);
  const merchants = registry();
  // A payment the chain has not shown yet is usually just seconds old: it is left
  // out until it is confirmed rather than shown as though something went wrong.
  const nameOf = (key: string | null) => agentName(key, account);
  const receipts = buildReceipts(store(), merchants, account, nameOf).filter(
    (receipt) => receipt.status !== "unconfirmed" || now - Date.parse(receipt.at) > 2 * 60_000,
  );
  const requests = store().requests(account);
  const views = overview.mandates;
  const agentOf = (ruleId: number | null) => {
    const view = views.find((candidate) => candidate.rule.ruleId === ruleId);
    return nameOf(view?.rule.terms?.agent ?? null);
  };

  const mandates = views.map((view) => {
    const terms = view.rule.terms;
    const budget = dollars(BigInt(terms?.budget ?? 0));
    return {
      id: view.rule.ruleId,
      kind: view.rule.kind,
      name: nameOfMandate(view, views),
      agent: terms?.agent ?? "",
      budget,
      spent: dollars(view.spent),
      max: dollars(BigInt(terms?.maxPayment ?? 0)),
      secondsLeft: view.secondsLeft,
      status: view.status,
      services: terms?.recipients ?? [],
    };
  });

  // Our own agent and the assistant are always listed; others once they have a mandate.
  const assistant = assistantKey(account)?.publicKey();
  const addresses = new Set([
    person ? undefined : addressFromEnv("AGENT_SECRET"),
    ...overview.agents.map((agent) => agent.address),
    assistant,
  ]);
  const agents = [...addresses].flatMap((address) => {
    if (!address) return [];
    const ids = new Set(views.filter((view) => view.rule.terms?.agent === address).map((view) => view.rule.ruleId));
    const stats = agentStats(receipts.filter((receipt) => ids.has(receipt.mandate.ruleId!)));
    const name = nameOf(address);
    return [
      {
        address,
        name,
        role:
          address === assistant
            ? "Assistant connected through MCP"
            : name === "Atlas"
              ? "Research agent · our scripted demo agent"
              : "An agent you gave a mandate",
        frozen: overview.agents.find((agent) => agent.address === address)?.frozen ?? false,
        payments: stats.payments,
        refused: stats.refused,
        average: dollars(stats.average),
        recognized: stats.recognized,
      },
    ];
  });

  const watched = views
    .filter((view) => view.status === "active" && view.rule.kind === "mandate" && view.rule.terms)
    .map((view) => ({
      ruleId: view.rule.ruleId,
      task: view.rule.task ?? view.rule.name,
      agent: nameOf(view.rule.terms!.agent),
      budget: BigInt(view.rule.terms!.budget),
      spent: view.spent,
      createdAt: view.rule.createdAt,
      secondsLeft: view.secondsLeft,
    }));

  const asked = new Set(requests.map((request) => `${request.ruleId}|${request.recipient}|${request.amount}`));
  const shown = receipts.slice(-200).reverse();

  return {
    now,
    owner: person ? "" : owner,
    ownerName: person ? "" : (process.env.ARCHE_OWNER_NAME ?? ""),
    accountKind: person ? ("passkey" as const) : ("app" as const),
    passkeys: passkeysAvailable(current),
    account,
    demo: person ? false : demoAllowed(current, request),
    signedIn: hasSession(request),
    balance: dollars(held),
    paused: overview.paused,
    unrecorded: overview.unrecorded,
    rates: Object.fromEntries(CURRENCY_CODES.flatMap((code) => (rate[code] ? [[code, rate[code]]] : []))),
    agents,
    services: [...merchants.values()].map(({ address, name, trust, sells }) => ({ address, name, trust, sells })),
    mandates,
    receipts: shown.map((receipt, index) => ({
      id: receipt.txHash ?? `${receipt.at}-${index}`,
      at: receipt.at,
      mandateId: receipt.mandate.ruleId,
      mandateName: receipt.mandate.name ?? `rule ${receipt.mandate.ruleId}`,
      service: receipt.merchant.name === "unrecognized" ? "Unrecognized seller" : receipt.merchant.name,
      trust: receipt.merchant.trust,
      amount: dollars(receipt.amount ?? 0n),
      status: receipt.status === "paid" ? ("paid" as const) : ("blocked" as const),
      text: receipt.text,
      reason: receipt.reason ?? "",
      txHash: receipt.txHash,
      asked: receipt.status === "blocked" && asked.has(`${receipt.mandate.ruleId}|${receipt.merchant.address}|${receipt.amount}`),
    })),
    // Only about mandates still running: a finished one needs no heads-up.
    warnings: findWarnings(
      receipts.filter((receipt) => mandates.some((m) => m.status === "active" && m.id === receipt.mandate.ruleId)),
      watched,
      agentOf,
      now,
    ).map(({ ruleId, ...warning }) => ({
      ...warning,
      mandateId: ruleId,
    })),
    requests: requests.slice(0, 20).map((request) => requestInfo(request, views, receipts, now, nameOf)),
    live: person ? { running: false, step: 0, total: 0, message: "" } : liveInfo(),
    signers: person
      ? store()
          .signersOf(account)
          .map((signer) => ({
            credentialId: signer.credentialId,
            kind: signer.kind,
            address: signer.kind === "wallet" ? signer.publicKey : "",
            label: signer.label,
            createdAt: signer.createdAt,
            current: signer.credentialId === passkeySigner(request)?.credentialId,
          }))
      : [],
    withdrawals: store()
      .withdrawals(account)
      .slice(0, 20)
      .map((sent) => ({ txHash: sent.txHash, to: sent.recipient, amount: dollars(sent.amount), at: sent.at })),
    testMoney: person !== undefined && passkeysAvailable(current),
    signingWith: person ? (passkeySigner(request)?.kind ?? null) : null,
    assistant: assistant ? assistantInfo(assistant, account) : null,
    proposals: store()
      .proposals(account)
      .filter((proposal) => proposal.status === "pending")
      .map((proposal) => ({
        id: proposal.id,
        task: proposal.task,
        proposedBy: proposal.proposedBy,
        budget: dollars(proposal.budget),
        max: dollars(proposal.maxPayment),
        hours: proposal.durationLedgers / 720,
        services: proposal.recipients,
      })),
  };
}

function assistantInfo(address: string, account: string): AssistantInfo {
  const grants = oauthStore().grants(account);
  const live = grants.filter((grant) => !grant.revokedAt);
  const latest = live[0] ?? grants[0];
  const used = grants.flatMap((grant) => grant.lastUsedAt ?? []).sort();
  return {
    address,
    name: assistantName(account),
    url: mcpResource(publicUrl()),
    connectedAt: latest?.createdAt ?? null,
    lastUsedAt: used.at(-1) ?? null,
    connected: live.length > 0,
    revoked: grants.length > 0 && live.length === 0,
    connections: grants.map((grant) => ({
      id: grant.id,
      name: grant.clientName,
      kind: grant.clientId === "access-token" ? ("token" as const) : ("signed-in" as const),
      connectedAt: grant.createdAt,
      lastUsedAt: grant.lastUsedAt,
      revoked: grant.revokedAt !== null,
    })),
  };
}

