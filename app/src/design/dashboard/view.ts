/**
 * What the screens show, worked out from the dashboard's state. The names are
 * the ones the design's markup reads; the logic follows the design's, with the
 * account's own data in place of its samples.
 */
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { dryRun } from "@arche/backend/dry-run";
import type { ReceiptInfo, Snapshot, Trust } from "@/lib/snapshot";
import { CURRENCIES, currencyOf, writeMoney } from "@/lib/currencies";
import { CURRENCY, DURATIONS, HIDE, THEME, emptyForm } from "./dashboard";
import type Dashboard from "./dashboard";
import type { Screen, State } from "./dashboard";

export type View = ReturnType<typeof buildView>;

const TRUST: Record<Trust, [string, string]> = {
  verified: ["badge b-ok", "Verified"],
  new: ["badge b-info", "New"],
  unknown: ["badge b-n", "Unrecognized"],
};
const RULE_LABELS = [
  "Checking that spending is switched on",
  "Checking that the mandate is active",
  "Checking the list of services",
  "Checking the per-payment max",
  "Checking the budget",
];
const SCREENS: Record<Screen, string> = {
  overview: "Overview",
  mandates: "Mandates",
  activity: "Activity",
  approvals: "Approvals",
  agents: "Agents",
  dryrun: "Dry run",
  money: "Money",
  settings: "Settings",
  security: "Security",
};
const EXPLORER = "https://stellar.expert/explorer/testnet";
const APPROVAL_SECONDS = 15 * 60;

/** Shown while the first snapshot is on its way. */
const NOTHING: Snapshot = {
  now: 0,
  owner: "",
  ownerName: "",
  account: "",
  demo: false,
  signedIn: false,
  accountKind: "app" as const,
  signers: [],
  withdrawals: [],
  testMoney: false,
  signingWith: null,
  passkeys: false,
  balance: 0,
  paused: false,
  unrecorded: 0,
  rates: {},
  agents: [],
  services: [],
  mandates: [],
  receipts: [],
  warnings: [],
  requests: [],
  assistants: [],
  connectUrl: null,
  proposals: [],
  earlierDrafts: [],
  live: { running: false, step: 0, total: 0, message: "", agent: null, cost: 0, setup: null },
};

const pad = (n: number) => String(n).padStart(2, "0");
const short = (value: string, head = 4, tail = 4) => (value ? `${value.slice(0, head)}…${value.slice(-tail)}` : "");
const clock = (at: string) => {
  const date = new Date(at);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "14:02" today, "Yesterday", or the date. */
function when(at: string, now: number): string {
  const day = (time: number) => new Date(time).toDateString();
  if (day(Date.parse(at)) === day(now)) return clock(at);
  if (day(Date.parse(at)) === day(now - 86_400_000)) return "Yesterday";
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** "18h 24m left", "5d 22h left" or "Ended". */
function left(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return "Ended";
  const hours = seconds / 3600;
  // Rounded to whole hours before splitting, so it never reads "29d 24h".
  if (hours >= 48) return `${Math.floor(Math.round(hours) / 24)}d ${Math.round(hours) % 24}h left`;
  const whole = Math.floor(hours);
  return `${whole}h ${Math.round((hours - whole) * 60)}m left`;
}

const durationText = (hours: number) =>
  hours >= 48 ? `${Math.round(hours / 24)} days` : `${hours} ${hours === 1 ? "hour" : "hours"}`;

const AMOUNT = /(?:\$|₦)\s?\d[\d,]*(?:\.\d+)?/g;
/** What stays readable when amounts are hidden: the words of a send the person is about to confirm. */
const KEEP = new Set(["confirmSendText", "sendProblem"]);

/** Every amount in the words on screen, hidden: "$2.40" becomes "••••". */
function maskAmounts<T>(value: T, key = ""): T {
  if (typeof value === "string") return (KEEP.has(key) ? value : value.replace(AMOUNT, "••••")) as T;
  if (Array.isArray(value)) return value.map((item) => maskAmounts(item, key)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, maskAmounts(item, name)])) as T;
  }
  return value;
}

export function buildView(app: Dashboard) {
  const S: State = app.state;
  const set = <K extends keyof State>(change: Pick<State, K>) => app.setState(change);
  const data = S.data ?? NOTHING;
  const now = data.now || Date.now();
  const rate = data.rates[S.cur];

  /** An amount in dollars, shown in the chosen currency. */
  const money = (value: number) => writeMoney(value, S.cur, rate);
  const dollars = (value: number) => `$${value.toFixed(2)}`;
  const drawn = (key: string) => S.disp[key] ?? 0;

  const passkeyAccount = data.accountKind === "passkey";
  const agentOf = (address: string) => data.agents.find((agent) => agent.address === address);
  const agentName = (address: string) => agentOf(address)?.name ?? short(address);
  const serviceOf = (address: string) => data.services.find((service) => service.address === address);
  const serviceName = (address: string) => serviceOf(address)?.name ?? short(address);
  const mandateById = (id: number | null) => data.mandates.find((mandate) => mandate.id === id);
  type Mandate = Snapshot["mandates"][number];

  const badge = (mandate: Mandate): [string, string] => {
    if (mandate.status === "done") return ["badge b-n", "Done"];
    if (mandate.status === "used") return ["badge b-n", "Used"];
    if (mandate.status === "expired") return ["badge b-n", "Expired"];
    if (mandate.status === "ended") return ["badge b-n", "Ended"];
    if (data.paused) return ["badge b-warn", "Paused"];
    if (agentOf(mandate.agent)?.frozen) return ["badge b-warn", "Frozen"];
    return ["badge b-ok", "Active"];
  };
  const percent = (mandate: Mandate) => (mandate.budget ? Math.min(100, (drawn(`m${mandate.id}`) / mandate.budget) * 100) : 0);

  const active = data.mandates.filter((mandate) => mandate.status === "active");
  const ended = data.mandates.filter((mandate) => mandate.status !== "active");
  const pending = data.requests.filter((request) => request.state === "pending");

  const receiptView = (receipt: ReceiptInfo) => {
    const blocked = receipt.status === "blocked";
    const [trustCls, trust] = TRUST[receipt.trust];
    const open = S.openR === receipt.id;
    return {
      id: receipt.id,
      title: receipt.service,
      short: receipt.text,
      text: receipt.text,
      rule: receipt.reason,
      t: when(receipt.at, now),
      isPaid: !blocked,
      isBlk: blocked,
      icBg: blocked ? "#FFE8E6" : "var(--s100)",
      amtT: money(receipt.amount),
      amtColor: blocked ? "var(--sub)" : "var(--ink2)",
      badge: blocked ? "Blocked" : "Paid",
      badgeCls: blocked ? "badge b-bad" : "badge b-ok",
      verb: blocked ? "Blocked" : "Paid",
      mand: receipt.mandateName,
      trust,
      trustCls,
      tx: receipt.txHash ? short(receipt.txHash) : "",
      txUrl: receipt.txHash ? `${EXPLORER}/tx/${receipt.txHash}` : "",
      hasTx: receipt.txHash !== null,
      asked: receipt.asked,
      cls: S.flashId === receipt.id ? (S.flashKind === "blk" ? "shakerow" : "newrow") : "",
      rows: open ? "1fr" : "0fr",
      op: open ? 1 : 0,
      rot: open ? 90 : 0,
      open: false,
      toggle: () => set({ openR: open ? null : receipt.id }),
    };
  };

  // Overview.
  const passes = active.map((mandate) => {
    const [badgeCls, label] = badge(mandate);
    return {
      id: mandate.id,
      name: mandate.name,
      agent: agentName(mandate.agent),
      spentT: money(drawn(`m${mandate.id}`)),
      budgetT: money(mandate.budget),
      perT: mandate.upTo !== null ? " in 24 hours" : "",
      pct: percent(mandate),
      maxT: money(mandate.max),
      nMerch: plural(mandate.services.length, "service"),
      left: left(mandate.secondsLeft),
      badge: label,
      badgeCls,
      aria: `Open ${mandate.name}`,
      cls: S.flashM === mandate.id ? "pcard newrow" : "pcard",
      open: () => set({ screen: "mandates", tab: "active", sel: mandate.id, passOpen: true, confirmEnd: null, disp: {} }),
    };
  });

  const warnings = data.warnings.filter((warning) => !S.dismissed.includes(warning.id));
  const warningView = (warning: (typeof warnings)[number]) => ({
    ...warning,
    aria: `Dismiss warning: ${warning.kind}`,
    dismiss: () => app.dismiss(warning.id),
  });

  // The last fourteen attempts on running mandates, oldest first.
  const runningIds = new Set(active.map((mandate) => mandate.id));
  const attempts = data.receipts
    .filter((r) => runningIds.has(r.mandateId!))
    .slice(0, 14)
    .reverse();
  const largest = Math.max(1, ...attempts.map((r) => r.amount));
  const bars = attempts.map((r) => ({
    id: r.id,
    h: Math.max(8, (r.amount / largest) * 100),
    bg: r.status === "paid" ? "var(--s500)" : "#F8D1CD",
    bt: r.status === "paid" ? "0" : "2px solid #B42318",
    title: `${r.status === "paid" ? "Paid" : "Blocked"} ${dollars(r.amount)}`,
  }));

  const waiting = pending[0];
  const hour = new Date(now).getHours();
  const greeting = `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}${data.ownerName ? `, ${data.ownerName}` : ""}`;

  // Mandates.
  const listed = S.tab === "active" ? active : ended;
  const selected = listed.find((mandate) => mandate.id === S.sel) ?? listed[0];
  const endings = { done: "Marked done", ended: "Ended early", expired: "Deadline passed", used: "Used once" } as const;
  const listRows = listed.map((mandate) => {
    const [badgeCls, label] = badge(mandate);
    const on = selected?.id === mandate.id;
    return {
      id: mandate.id,
      name: mandate.name,
      agent: agentName(mandate.agent),
      spentT: money(drawn(`m${mandate.id}`)),
      budgetT: money(mandate.budget),
      pct: percent(mandate),
      left: left(mandate.secondsLeft),
      badge: label,
      badgeCls,
      on,
      // What the pass shows: what is left, when it ends, and where it can pay.
      budgetLabel: mandate.upTo !== null ? "Every 24h" : "Budget",
      ofT: mandate.upTo !== null ? `${money(mandate.budget)} a day` : money(mandate.budget),
      fresh: S.flashM === mandate.id,
      maxT: money(mandate.max),
      leftT: money(Math.max(0, mandate.budget - drawn(`m${mandate.id}`))),
      remainPct: 100 - percent(mandate),
      endsT: mandate.status === "active" ? left(mandate.secondsLeft).replace(" left", "") : endings[mandate.status],
      where: `${mandate.services.slice(0, 2).map(serviceName).join(", ")}${mandate.services.length > 2 ? ` and ${mandate.services.length - 2} more` : ""}`,
      // Brings this pass to the front of the fan without opening it.
      show: () => set({ sel: mandate.id, confirmEnd: null }),
      pick: () => set({ sel: mandate.id, passOpen: true, confirmEnd: null, disp: {} }),
    };
  });
  const sel = selected
    ? {
        name: selected.name,
        agent: `${agentName(selected.agent)}${agentName(selected.agent) === "Atlas" ? " · research agent" : ""}`,
        badge: badge(selected)[1],
        badgeCls: badge(selected)[0],
        left: left(selected.secondsLeft),
        spentT: money(drawn(`m${selected.id}`)),
        budgetT: money(selected.budget),
        remainT: money(Math.max(0, selected.budget - drawn(`m${selected.id}`))),
        budgetLine:
          selected.upTo === null
            ? selected.status === "active"
              ? `of ${money(selected.budget)}, ${money(drawn(`m${selected.id}`))} spent`
              : `of a ${money(selected.budget)} budget`
            : selected.status === "active"
              ? `of ${money(selected.budget)} in any 24 hours, ${money(drawn(`m${selected.id}`))} used`
              : `in all, from ${money(selected.budget)} a day`,
        renews: selected.upTo !== null,
        upToT: money(selected.upTo ?? 0),
        paidT: money(selected.paid),
        pct: percent(selected),
        maxT: money(selected.max),
        endsText:
          selected.status === "active"
            ? `In ${left(selected.secondsLeft).replace(" left", "")}, or when you say done`
            : endings[selected.status],
        canAct: selected.status === "active",
      }
    : {
        name: "",
        agent: "",
        badge: "",
        badgeCls: "",
        left: "",
        spentT: "",
        budgetT: "",
        remainT: "",
        budgetLine: "",
        renews: false,
        upToT: "",
        paidT: "",
        pct: 0,
        maxT: "",
        endsText: "",
        canAct: false,
      };
  const selRcpts = selected
    ? data.receipts
        .filter((r) => r.mandateId === selected.id)
        .slice(0, 4)
        .map(receiptView)
    : [];
  const selMerch = (selected?.services ?? []).map((address) => {
    const service = serviceOf(address);
    const [cls, trust] = TRUST[service?.trust ?? "unknown"];
    return { id: address, n: serviceName(address), d: service?.sells ?? "Not on our list", trust, cls };
  });
  const confirming = !!(S.confirmEnd && selected && S.confirmEnd.id === selected.id);

  // Activity.
  const byMandate = S.mfilter === "all" ? data.receipts : data.receipts.filter((r) => String(r.mandateId) === S.mfilter);
  const shown = S.filter === "all" ? byMandate : byMandate.filter((r) => r.status === S.filter);
  const rows = shown.slice(0, 100).map((receipt) => ({ ...receiptView(receipt), open: S.openR === receipt.id }));

  // Approvals: the one just decided, else one waiting, else the last one decided.
  const request = data.requests.find((r) => r.id === S.focus) ?? pending[0] ?? data.requests[0];
  const state = S.signingA ? "approving" : (request?.state ?? "expired");
  const secondsToAnswer = request ? Math.max(0, Math.round((Date.parse(request.expiresAt) - Date.now()) / 1000)) : 0;
  const maxSlide = 260;
  const approve = () => request && void app.approve(request.id);
  const path = request ? `/approve/${request.id}` : "/approve";
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const apr = {
    title: request ? `${request.agentName} wants to pay ${request.service}` : "",
    amountT: money(request?.amount ?? 0),
    asked: request ? `Asked at ${clock(request.createdAt)} while working on ${request.mandateName}.` : "",
    service: request?.service ?? "",
    trust: TRUST[request?.trust ?? "unknown"][1],
    trustCls: TRUST[request?.trust ?? "unknown"][0],
    buying: request?.buying ?? "",
    reason: request?.reason ?? "",
    budgetLeft: money(request?.budgetLeft ?? 0),
    ifApproved: request
      ? `Arche adds a one-off rule: ${request.service} only, exactly ${money(request.amount)}, once, for 15 minutes. Then the request link is used up. Your original mandate is unchanged.`
      : "",
    slideHelp: S.wallet
      ? "Slide to approve, then confirm in your wallet, or press Enter on the handle."
      : "Slide to approve, or press Enter on the handle.",
    slideLabel: request ? `Approve payment of ${money(request.amount)} to ${request.service}. Slide right or press Enter.` : "",
    signing: S.wallet ? "Waiting for your signature and adding the one-off rule…" : "Signing and adding the one-off rule…",
    done: request
      ? request.txHash
        ? `${request.agentName} paid ${request.service} ${money(request.amount)}. The link is now used and cannot be replayed.`
        : `You approved ${money(request.amount)} to ${request.service}, once. ${request.agentName} can now make that payment.`
      : "",
    txUrl: request?.txHash ? `${EXPLORER}/tx/${request.txHash}` : "",
    tx: request?.txHash ? short(request.txHash) : "",
    closed:
      state === "rejected"
        ? `${request?.agentName} was told no. Nothing was paid and the mandate is unchanged.`
        : "Nobody answered in time. Nothing was paid; the agent can ask again.",
    link: request ? `${origin.replace(/^https?:\/\//, "")}${path}` : "",
    path,
  };
  const badges = {
    pending: ["badge b-warn", "Needs approval"],
    approving: ["badge b-n", "Signing"],
    approved: ["badge b-ok", "Approved"],
    rejected: ["badge b-n", "Rejected"],
    expired: ["badge b-n", "Expired"],
  } as const;
  const draftBadges = { approved: ["badge b-ok", "Approved"], rejected: ["badge b-n", "Rejected"] } as const;
  const earlier = [
    ...data.requests
      .filter((other) => other.id !== request?.id && other.state !== "pending")
      .map((other) => ({
        at: Date.parse(other.decidedAt ?? other.createdAt),
        id: other.id,
        title: `${other.agentName} · ${other.service} ·`,
        amountT: money(other.amount),
        note:
          other.state === "expired"
            ? `Expired ${when(other.expiresAt, now)}. Nobody answered.`
            : `${badges[other.state][1]} ${when(other.decidedAt ?? other.createdAt, now)}.${other.state === "approved" ? " Used once." : ""}`,
        badge: badges[other.state][1],
        badgeCls: badges[other.state][0],
      })),
    // A proposed mandate the owner has decided is a decision too.
    ...data.earlierDrafts.map((draft) => ({
      at: Date.parse(draft.at),
      id: `draft-${draft.id}`,
      title: `${draft.proposedBy} · Mandate: ${draft.task} ·`,
      amountT: dollars(draft.budget),
      note: `${draftBadges[draft.status][1]}. Proposed ${when(draft.at, now)}.`,
      badge: draftBadges[draft.status][1],
      badgeCls: draftBadges[draft.status][0],
    })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 8)
    .map(({ at: _at, ...row }) => row);

  const slideDown = (event: PointerEvent<HTMLButtonElement>) => {
    const thumb = event.currentTarget;
    thumb.setPointerCapture?.(event.pointerId);
    const track = thumb.parentElement!.getBoundingClientRect();
    app.slideRange = track.width - thumb.offsetWidth - 8;
    app.slideStart = event.clientX - S.slidePx;
    set({ drag: true });
  };
  const slideMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!app.state.drag) return;
    set({ slidePx: Math.max(0, Math.min(app.slideRange, event.clientX - app.slideStart)) });
  };
  const slideUp = () => {
    if (!app.state.drag) return;
    if (app.state.slidePx >= (app.slideRange || maxSlide) * 0.9) {
      set({ drag: false, slidePx: app.slideRange });
      approve();
    } else set({ drag: false, slidePx: 0 });
  };

  // Agents. Every connected assistant is an agent of its own, with a tab; "Connect an app" is the last tab.
  const assistants = data.assistants;
  const assistantOf = (address: string) => assistants.find((connection) => connection.address === address);
  const onConnect = S.agentSel === "connect" || (S.agentSel === null && data.agents.length === 0);
  const agent = onConnect ? undefined : (agentOf(S.agentSel ?? "") ?? data.agents[0]);
  const connection = agent ? assistantOf(agent.address) : undefined;
  const agentTabs = [
    ...data.agents.map((a) => ({
      id: a.address,
      name: a.name,
      cls: !onConnect && a.address === agent?.address ? "on" : "",
      pick: () => set({ agentSel: a.address, disp: {} }),
    })),
    ...(data.connectUrl
      ? [{ id: "connect", name: "Connect an app", cls: onConnect ? "on" : "", pick: () => set({ agentSel: "connect", disp: {} }) }]
      : []),
  ];
  const frozen = !!agent?.frozen;
  const shownName = agent?.name ?? "Agent";
  const copy = (text: string, done: string) =>
    void navigator.clipboard.writeText(text).then(
      () => app.say(done),
      () => app.say("Could not copy. Select the text and copy it yourself."),
    );
  const detailOf = (c: (typeof assistants)[number]) =>
    c.revoked
      ? "Revoked"
      : `${c.kind === "token" ? "Access token" : "Signed in"} · connected ${when(c.connectedAt, data.now)} · ${
          c.lastUsedAt ? `last used ${when(c.lastUsedAt, data.now)}` : "not used yet"
        }`;
  const revokeOne = (c: (typeof assistants)[number]) => () =>
    void app.act("revoke-connection", { id: c.id }, `${c.name} was revoked. Its next call fails with “connection revoked”.`);
  // What the owner needs to add Arche to an assistant, and what is connected: shown on the "Connect an app" tab.
  const LOCAL = ["localhost", "127.0.0.1", "[::1]"];
  const connections = [...assistants.filter((c) => !c.revoked), ...assistants.filter((c) => c.revoked).slice(0, 3)].map((c) => ({
    id: c.id,
    name: c.name,
    revoked: c.revoked,
    detail: detailOf(c),
    revoke: revokeOne(c),
  }));
  const liveCount = assistants.filter((c) => !c.revoked).length;
  const choices = [
    { id: "claude", label: "Claude Code" },
    { id: "chatgpt", label: "ChatGPT" },
    { id: "other", label: "Other app" },
  ] as const;
  const url = data.connectUrl;
  const connect = url
    ? {
        url,
        command: `claude mcp add --transport http arche ${url}`,
        snippet: JSON.stringify({ mcpServers: { arche: { url } } }, null, 2),
        // ChatGPT's servers call Arche from the internet, which cannot reach this machine.
        local: LOCAL.includes(new URL(url).hostname),
        tab: S.connectTab,
        tabs: choices.map((choice) => ({
          id: choice.id,
          label: choice.label,
          cls: S.connectTab === choice.id ? "on" : "",
          pick: () => set({ connectTab: choice.id }),
        })),
        copyUrl: () => copy(url, "Server address copied."),
        copyCommand: () => copy(`claude mcp add --transport http arche ${url}`, "Command copied. Paste it in a terminal."),
        copySnippet: () => copy(JSON.stringify({ mcpServers: { arche: { url } } }, null, 2), "Config copied."),
        connections,
        noConnections: connections.length === 0,
        liveCount,
        // Each connection is an agent of its own, so there can be many.
        several: liveCount > 1,
        revokeAll: () => void app.act("revoke-assistant", {}, "Every connection was revoked."),
        // For apps that cannot sign in with OAuth, such as a bot or a script.
        tokenName: S.tokenName,
        setTokenName: (event: { target: { value: string } }) => set({ tokenName: event.target.value }),
        tokenDays: S.tokenDays,
        setTokenDays: (event: { target: { value: string } }) => set({ tokenDays: Number(event.target.value) }),
        makeToken: () => void app.makeToken(),
        newToken: S.newToken,
        copyToken: () => copy(S.newToken, "Token copied. It is not shown again."),
        hideToken: () => set({ newToken: "" }),
      }
    : null;
  // The same tools, for Settings: how many apps are connected, and the access tokens.
  const assistantTools = url
    ? {
        liveCount,
        tokenName: S.tokenName,
        setTokenName: (event: { target: { value: string } }) => set({ tokenName: event.target.value }),
        tokenDays: S.tokenDays,
        setTokenDays: (event: { target: { value: string } }) => set({ tokenDays: Number(event.target.value) }),
        makeToken: () => void app.makeToken(),
        newToken: S.newToken,
        copyToken: () => copy(S.newToken, "Token copied. It is not shown again."),
        hideToken: () => set({ newToken: "" }),
      }
    : null;
  const ag = {
    name: shownName,
    role: agent?.role ?? "",
    badge: frozen ? "Frozen" : connection?.revoked ? "Revoked" : "Active",
    badgeCls: frozen || connection?.revoked ? "badge b-warn" : "badge b-ok",
    pay: Math.round(drawn("agPay")),
    blk: Math.round(drawn("agBlk")),
    avgT: money(drawn("agAvg")),
    recog: agent?.recognized == null ? "–" : `${agent.recognized}%`,
    note:
      connection && !agent?.payments && !agent?.refused
        ? "Nothing yet: it has not tried to pay."
        : "From this account’s receipts on testnet.",
    freezeHelp: frozen
      ? "Frozen. Its mandates cannot pay until you unfreeze."
      : "Stops this agent now. Its mandates keep their budgets and deadlines.",
    freezeLabel: frozen ? `Unfreeze ${shownName}` : `Freeze ${shownName}`,
    freezeCls: frozen ? "btn btn-s" : "btn btn-do",
    key: agent ? short(agent.address) : "None yet",
    /** On the "Connect an app" tab. */
    isConnect: onConnect,
    /** This agent is a connected assistant, and this is its connection. */
    connection: connection
      ? {
          kind: connection.kind === "token" ? "Access token" : "Signed in",
          connectedT: when(connection.connectedAt, data.now),
          usedT: connection.lastUsedAt ? when(connection.lastUsedAt, data.now) : "Not used yet",
          revoked: connection.revoked,
          revoke: revokeOne(connection),
        }
      : null,
    goConnect: () => set({ agentSel: "connect", disp: {} }),
    connect,
    canConnect: !!connect,
    otherNote: `${shownName} signs with its own key. It is not an app connected through MCP.`,
  };
  const agentRules = new Set(data.mandates.filter((m) => m.agent === agent?.address).map((m) => m.id));
  const agWarns = warnings.filter((w) => agentRules.has(w.mandateId!)).map(warningView);

  // Dry run, against real mandates: an approval allows only its one payment.
  const mandatesOnly = data.mandates.filter((m) => m.kind === "mandate");
  const runningOnly = mandatesOnly.filter((m) => m.status === "active");
  const dryList = runningOnly.length ? runningOnly : mandatesOnly;
  const dryMandate = dryList.find((m) => m.id === S.dry.m) ?? dryList[0];
  const dryService = data.services.find((s) => s.address === S.dry.s) ?? data.services[0];
  const typed = Number.parseFloat(S.dry.amt);
  const amountOk = Number.isFinite(typed) && typed > 0;
  const units = (value: number) => BigInt(Math.round(value * 1e7));
  const check = dryRun({
    paused: data.paused,
    frozen: !!agentOf(dryMandate?.agent ?? "")?.frozen,
    agent: agentName(dryMandate?.agent ?? ""),
    active: dryMandate?.status === "active",
    timeLeft: left(dryMandate?.secondsLeft ?? null),
    listed: !!dryMandate?.services.includes(dryService?.address ?? ""),
    service: dryService?.name ?? "This service",
    amount: amountOk ? units(typed) : null,
    maxPayment: units(dryMandate?.max ?? 0),
    budget: units(dryMandate?.budget ?? 0),
    spent: units(dryMandate?.spent ?? 0),
    renews: (dryMandate?.upTo ?? null) !== null,
  });
  const dryDone = S.dryStep >= 5;
  const notes = {
    allowed: {
      verdict: "Allowed",
      cls: "badge b-ok",
      noteHead: "What the receipt will say",
      noteBg: "var(--s50)",
      noteInk: "var(--s800)",
      note: `${agentName(dryMandate?.agent ?? "")} paid ${dryService?.name} ${dollars(amountOk ? typed : 0)} for ${dryService?.sells.toLowerCase()}.`,
    },
    "no-amount": {
      verdict: "Enter an amount",
      cls: "badge b-n",
      noteHead: "Waiting for an amount",
      noteBg: "var(--surf2)",
      noteInk: "var(--ink2)",
      note: "Type how much the agent wants to pay.",
    },
    blocked: {
      verdict: "Blocked",
      cls: "badge b-bad",
      noteHead: "What would happen",
      noteBg: "#FFE8E6",
      noteInk: "#B42318",
      note: "A real attempt would be refused and saved as a blocked receipt. There would be nothing to approve.",
    },
    approval: {
      verdict: "Needs your approval",
      cls: "badge b-warn",
      noteHead: "What would happen",
      noteBg: "#FFF1D6",
      noteInk: "#8A4B00",
      note: "A real attempt would be refused, and Arche would file a request with a one-time link. Approving adds a one-off rule for exactly this payment.",
    },
  }[check.verdict];
  const dryRules = check.rules.map((rule, i) => {
    const step = S.dryStep > i ? "done" : S.dryStep === i ? "run" : "wait";
    const bad = !rule.ok && (amountOk || i < 2);
    return {
      id: i,
      markOn: step === "done",
      spin: step === "run",
      mark: bad ? "✕" : "✓",
      text:
        step === "done"
          ? bad
            ? rule.badText + (i === check.firstBad ? ". This rule decides." : "")
            : rule.okText
          : RULE_LABELS[i],
      color: step === "done" ? (bad ? "#B42318" : "var(--ink)") : "var(--sub)",
      weight: step === "done" && bad && i === check.firstBad ? 500 : 400,
      op: step === "wait" ? 0.45 : 1,
    };
  });
  const retry = (change: Partial<State["dry"]>) => () => {
    set({ dry: { ...S.dry, ...change } });
    app.runDry();
  };

  // New mandate.
  const cf = S.cf;
  const offered = data.services.filter((service) => service.trust !== "unknown");
  const chosen = cf.services ?? offered.slice(0, 2).map((service) => service.address);
  // A service an assistant asked for stays on screen even if it is not one we usually offer, so it can be taken off.
  const chips = data.services.filter((service) => service.trust !== "unknown" || chosen.includes(service.address));
  const cfAgent = cf.agent || data.agents[0]?.address || "";
  const cfMax = Math.min(cf.max, cf.budget);
  const cfProblem = !cf.name.trim()
    ? "Name the task so you can find it later."
    : chosen.length === 0
      ? "Pick at least one service."
      : "";
  const form = (change: Partial<State["cf"]>) => set({ cf: { ...cf, ...change } });
  // Sending money out: checked here so the person is told before anything is asked of their passkey.
  const sendAmountValue = Number.parseFloat(S.sendAmount);
  const sendAddressOk = /^[GC][A-Z2-7]{55}$/.test(S.sendTo.trim());
  const sendProblem = () => {
    if (S.sendTo.trim() && !sendAddressOk) return "That does not look like a Stellar address: 56 letters and digits starting with G or C.";
    if (S.sendTo.trim() === data.account) return "That is this account’s own address.";
    if (S.sendAmount.trim() && !(sendAmountValue > 0)) return "Enter an amount above zero, for example 1.50.";
    if (sendAmountValue > data.balance) return `Your account holds ${dollars(data.balance)}, which is less than that.`;
    return "";
  };
  const sendReady = () => sendAddressOk && sendAmountValue > 0 && !sendProblem();
  const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
  /** Opens the dialog with the selected mandate's terms, to replace it. */
  const startChange = () => {
    if (!selected) return;
    const hours = [1, 6, 24, 168].find((option) => option * 3600 >= (selected.secondsLeft ?? 0)) ?? 168;
    const listedNow = new Set(offered.map((service) => service.address));
    set({
      create: true,
      passOpen: false,
      changing: selected.id,
      cf: {
        name: selected.name,
        budget: clamp(Math.round(selected.budget * 2) / 2, 1, 20),
        max: clamp(Math.round(selected.max * 20) / 20, 0.1, 5),
        dur: selected.upTo !== null ? ((selected.secondsLeft ?? 0) > 7 * 86_400 ? 720 : 168) : hours,
        renews: selected.upTo !== null,
        agent: selected.agent,
        services: selected.services.filter((address) => listedNow.has(address)),
      },
    });
  };
  const openNew = () => {
    if (S.changing === null && S.editing === null) set({ create: true });
    else set({ create: true, changing: null, editing: null, cf: emptyForm() });
  };
  /** Opens the dialog with an assistant's proposal, to change before approving it. */
  const startEditDraft = (draft: (typeof data.proposals)[number]) =>
    set({
      create: true,
      changing: null,
      editing: draft.id,
      cf: { name: draft.task, budget: draft.budget, max: draft.max, dur: draft.hours, renews: draft.renews, agent: draft.agent, services: draft.services },
    });
  const editingDraft = S.editing === null ? undefined : data.proposals.find((draft) => draft.id === S.editing);
  const changing = S.changing !== null;
  const doCreate = () => {
    if (cfProblem || S.signingC) return;
    if (editingDraft) {
      void app.approveEdited(editingDraft.id, {
        task: cf.name.trim(),
        budget: cf.budget.toFixed(2),
        maxPayment: cfMax.toFixed(2),
        durationLedgers: DURATIONS[cf.dur as keyof typeof DURATIONS],
        renews: cf.renews,
        recipients: chosen,
      });
      return;
    }
    void app.createMandate({
      task: cf.name.trim(),
      agent: cfAgent,
      budget: cf.budget.toFixed(2),
      maxPayment: cfMax.toFixed(2),
      durationLedgers: DURATIONS[cf.dur as keyof typeof DURATIONS],
      renews: cf.renews,
      recipients: chosen,
    });
  };
  const durationClass = (hours: number) => (cf.dur === hours ? "on" : "");
  /** What the owner has changed from what the assistant proposed, one line each. */
  const changesToDraft = (draft: (typeof data.proposals)[number]): string[] => {
    const lines: string[] = [];
    if (cf.name.trim() !== draft.task) lines.push(`Task: “${draft.task}” to “${cf.name.trim()}”`);
    if (cf.renews !== draft.renews) lines.push(`Renews every day: ${draft.renews ? "yes" : "no"} to ${cf.renews ? "yes" : "no"}`);
    if (Math.abs(cf.budget - draft.budget) > 0.001) lines.push(`${cf.renews ? "Most in any 24 hours" : "Budget"}: ${dollars(draft.budget)} to ${dollars(cf.budget)}`);
    if (Math.abs(cfMax - draft.max) > 0.001) lines.push(`Most per payment: ${dollars(draft.max)} to ${dollars(cfMax)}`);
    if (cf.dur !== draft.hours) lines.push(`Lasts: ${durationText(draft.hours)} to ${durationText(cf.dur)}`);
    const removed = draft.services.filter((address) => !chosen.includes(address)).map(serviceName);
    const added = chosen.filter((address) => !draft.services.includes(address)).map(serviceName);
    if (removed.length) lines.push(`Services removed: ${removed.join(", ")}`);
    if (added.length) lines.push(`Services added: ${added.join(", ")}`);
    return lines;
  };
  const cfUpTo = dollars(cf.budget * (cf.dur / 24));
  const cfTerms = `${dollars(cfMax)} at a time, for ${durationText(cf.dur)}`;
  const cfWhere = `at ${chosen.length ? chosen.map(serviceName).join(", ") : "no services yet"}. Anything else needs your approval.`;
  const sentence = cf.renews
    ? `${agentName(cfAgent) || "The agent"} can spend up to ${dollars(cf.budget)} in any 24 hours on this task, ${cfTerms}, ${cfWhere} That is up to ${cfUpTo} in all.`
    : `${agentName(cfAgent) || "The agent"} can spend up to ${dollars(cf.budget)} on this task, ${cfTerms}, ${cfWhere}`;

  // The live demo.
  const { live } = data;
  const finished = live.total > 0 && live.step >= live.total;
  const liveName = "Atlas";
  const demoFrozen = !!data.agents.find((agent) => agent.address === live.agent)?.frozen;
  const liveBtnLabel = live.running
    ? "Pause the demo"
    : live.step === 0
      ? "Watch Atlas work live"
      : finished
        ? "Replay the demo"
        : "Resume the demo";
  const toggleLive = () => void app.live(live.running ? "stop" : "start");

  // Quick actions.
  const togglePause = () =>
    data.paused ? void app.act("pause", { paused: false }, "Spending resumed.") : set({ confirmPause: true });
  const commands = [
    ...(Object.keys(SCREENS) as Screen[]).map((screen) => ({
      label: `Go to ${SCREENS[screen]}`,
      hint: "Screen",
      run: () => app.go(screen),
    })),
    { label: "New mandate", hint: "Action", run: () => openNew() },
    {
      label: live.running ? "Pause the live demo" : "Watch Atlas work live",
      hint: "Action",
      run: () => {
        app.go("overview");
        toggleLive();
      },
    },
    { label: data.paused ? "Resume spending" : "Pause everything", hint: "Action", run: togglePause },
    {
      label: "Change the display currency",
      hint: "Settings",
      run: () => app.go("settings"),
    },
  ];
  const query = S.cmdQ.trim().toLowerCase();
  const found = commands.filter((command) => !query || command.label.toLowerCase().includes(query));
  const picked = Math.max(0, Math.min(S.cmdI, found.length - 1));
  const cmdKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      set({ cmdI: Math.min(found.length - 1, picked + 1) });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      set({ cmdI: Math.max(0, picked - 1) });
    } else if (event.key === "Enter" && found[picked]) {
      event.preventDefault();
      set({ cmd: false });
      found[picked]!.run();
    }
  };

  const on = (screen: Screen) => (S.screen === screen ? "on" : "");
  const current = (screen: Screen) => (S.screen === screen ? ("page" as const) : ("false" as const));
  const index = Object.keys(SCREENS).indexOf(S.screen);
  const runningAgents = new Set(active.map((m) => m.agent)).size;

  const view = {
    // Frame.
    onOv: on("overview"),
    onMan: on("mandates"),
    onAct: on("activity"),
    onApp: on("approvals"),
    onAg: on("agents"),
    onDry: on("dryrun"),
    onSec: on("security"),
    onMoney: on("money"),
    curOv: current("overview"),
    curMan: current("mandates"),
    curAct: current("activity"),
    curApp: current("approvals"),
    curAg: current("agents"),
    curDry: current("dryrun"),
    curSec: current("security"),
    curMoney: current("money"),
    goOv: () => app.go("overview"),
    goMan: () => app.go("mandates"),
    goAct: () => app.go("activity"),
    goApp: () => app.go("approvals"),
    goAg: () => app.go("agents"),
    goDry: () => app.go("dryrun"),
    goSec: () => app.go("security"),
    goMoney: () => app.go("money"),
    goSettings: () => app.go("settings"),
    backTo: S.from,
    assistantTools,
    receiveOpen: S.receive,
    openReceive: () => set({ receive: true }),
    closeReceive: () => set({ receive: false }),
    navY: index * 38,
    isOv: S.screen === "overview",
    isMan: S.screen === "mandates",
    isAct: S.screen === "activity",
    isApp: S.screen === "approvals",
    isAg: S.screen === "agents",
    isDry: S.screen === "dryrun",
    isSec: S.screen === "security",
    isMoney: S.screen === "money",
    isSettings: S.screen === "settings",
    screenTitle: SCREENS[S.screen],
    notice: S.error || (S.data ? "" : "Reading your account from testnet…"),
    rateNote:
      S.cur === "USD"
        ? ""
        : rate === undefined
          ? `The ${currencyOf(S.cur).name} rate is unavailable, so amounts stay in dollars.`
          : `${currencyOf(S.cur).name} at an indicative rate by ExchangeRate-API.`,

    // Who owns and who signs.
    accountTitle: data.ownerName && !passkeyAccount ? `${data.ownerName}’s account` : "Your account",
    accountKey: short(data.account),
    signerText: passkeyAccount && data.signingWith === "passkey"
      ? "Signed in with your passkey."
      : S.wallet
        ? S.wallet === data.owner || !data.owner
          ? `Signing with wallet ${short(S.wallet)}.`
          : `Wallet ${short(S.wallet)} does not own this account.`
        : data.demo
          ? "Demo mode signs for you."
          : "Connect your wallet to make changes.",
    signMethod:
      passkeyAccount && data.signingWith === "passkey"
        ? "Passkey"
        : S.wallet
          ? "Stellar wallet"
          : data.demo
            ? "Demo mode"
            : "Not signed in",
    signerActionLabel: passkeyAccount ? "Sign out" : S.wallet ? "Disconnect" : "Connect wallet",
    signerAction: passkeyAccount ? () => void app.signOutPasskey() : S.wallet ? app.disconnect : () => void app.connect(),
    signerProblem: S.signerProblem,
    // Passkeys are for anyone who is not already signed in some other way.
    passkeyStart: data.passkeys && !passkeyAccount && !S.wallet && !data.demo,
    passkeyBusy: S.passkeyBusy,
    createPasskeyAccount: () => void app.passkey("create"),
    signInPasskey: () => void app.passkey("signin"),

    nActive: active.length,
    nDrafts: data.proposals.length,
    nEnded: ended.length,
    nPending: pending.length,
    hasPending: pending.length > 0,
    // Everything waiting on the owner: payments to decide, and mandates an assistant proposed.
    nWaiting: pending.length + data.proposals.length,
    hasWaiting: pending.length + data.proposals.length > 0,
    hasDrafts: data.proposals.length > 0,
    draftNotes: data.proposals.map((draft) => ({
      id: draft.id,
      title: `${draft.proposedBy} proposed a mandate`,
      line: `${draft.task}. ${draft.renews ? `Up to ${dollars(draft.budget)} in any 24 hours.` : `Up to ${dollars(draft.budget)}.`}`,
    })),
    draftTitle: data.proposals.length === 1 ? `${data.proposals[0]!.proposedBy} proposed a mandate` : `${data.proposals.length} mandates are waiting for you`,
    draftLine: data.proposals.length === 1 ? data.proposals[0]!.task : "Review them and decide. A proposal does nothing until you approve it.",
    balanceT: money(drawn("bal")),
    paused: data.paused,
    currency: S.cur,
    currencies: CURRENCIES.map((currency) => ({ ...currency, available: currency.code === "USD" || data.rates[currency.code] !== undefined })),
    setCurrency: (code: string) => {
      localStorage.setItem(CURRENCY, code);
      set({ cur: code, disp: {} });
    },

    // Pause.
    confirmPause: S.confirmPause,
    askPause: togglePause,
    cancelPause: () => set({ confirmPause: false }),
    stop: (event: MouseEvent) => event.stopPropagation(),
    doPause: () => {
      set({ confirmPause: false });
      void app.act("pause", { paused: true }, "Everything is paused. No agent can pay.");
    },
    doResume: () => void app.act("pause", { paused: false }, "Spending resumed."),

    // Overview.
    greeting,
    ovLine: `${plural(active.length, "mandate")} ${active.length === 1 ? "is" : "are"} running${pending.length + data.proposals.length ? `. ${pending.length + data.proposals.length === 1 ? "One thing needs" : `${pending.length + data.proposals.length} things need`} you.` : ". Nothing needs you right now."}`,
    waitingTitle: waiting ? `${waiting.agentName} is waiting on you` : "",
    waitingLine: waiting ? `It asked to pay ${waiting.service} ${money(waiting.amount)}. ${waiting.reason}` : "",
    spentActiveT: money(active.reduce((sum, m) => sum + drawn(`m${m.id}`), 0)),
    budgetActiveT: money(active.reduce((sum, m) => sum + m.budget, 0)),
    nAgents: plural(runningAgents, "agent"),
    nBlockedT: Math.round(drawn("blk")),
    nPaidActive: attempts.filter((r) => r.status === "paid").length,
    bars,
    passes,
    noPasses: S.data !== null && passes.length === 0,
    warns: warnings.map(warningView),
    noWarns: warnings.length === 0,
    recent: data.receipts.slice(0, 5).map(receiptView),
    noRecent: S.data !== null && data.receipts.length === 0,

    // Money: adding to the account and sending out of it.
    moneyAddress: data.account,
    copyAddress: () => copy(data.account, "Address copied."),
    testMoney: data.testMoney,
    gettingMoney: S.gettingMoney,
    getTestMoney: () => void app.moreTestMoney(),
    sendTo: S.sendTo,
    setSendTo: (event: { target: { value: string } }) => set({ sendTo: event.target.value, confirmSend: false }),
    sendAmount: S.sendAmount,
    setSendAmount: (event: { target: { value: string } }) => set({ sendAmount: event.target.value, confirmSend: false }),
    sendAll: () => set({ sendAmount: (Math.floor(data.balance * 100) / 100).toFixed(2), confirmSend: false }),
    sendProblem: sendProblem(),
    canSend: sendReady(),
    confirmSend: S.confirmSend && sendReady(),
    confirmSendText: `Send ${dollars(Number.parseFloat(S.sendAmount) || 0)} to ${short(S.sendTo.trim())}? This cannot be undone.`,
    askSend: () => set({ confirmSend: true }),
    cancelSend: () => set({ confirmSend: false }),
    sendGo: () => void app.sendMoney(),
    sendingMoney: S.sendingMoney,
    sends: data.withdrawals.map((sent) => ({
      id: sent.txHash,
      to: short(sent.to),
      amountT: dollars(sent.amount),
      at: when(sent.at, data.now),
      link: `${EXPLORER}/tx/${sent.txHash}`,
    })),
    // Security: the passkeys that own the account.
    showSecurity: passkeyAccount,
    signers: data.signers.map((signer) => ({
      id: signer.credentialId,
      label: signer.label,
      kind: signer.kind === "wallet" ? `Stellar wallet ${short(signer.address)}` : "Passkey",
      added: when(signer.createdAt, data.now),
      current: signer.current,
      canRemove: data.signers.length > 1 && !signer.current,
      remove: () => void app.act("remove-signer", { credentialId: signer.credentialId }, `${signer.label} was removed. It can no longer act on the account.`),
    })),
    onlyOneKey: passkeyAccount && data.signers.length === 1,
    needsBackup: passkeyAccount && S.data !== null && data.signers.length === 1,
    backupLabel: S.backupLabel,
    setBackupLabel: (event: { target: { value: string } }) => set({ backupLabel: event.target.value }),
    addBackup: () => void app.addBackup(),
    addWallet: () => void app.addWallet(),
    startSecurity: () => app.go("security"),
    // Live demo: on the app's own account, and on a person's until they have connected an assistant of their own.
    showLive: !passkeyAccount || live.running || live.step > 0 || data.assistants.every((assistant) => assistant.revoked),
    // A new account with nothing running is told what to do first.
    getStarted: passkeyAccount && S.data !== null && data.mandates.every((m) => m.kind !== "mandate"),
    startBalance: money(data.balance),
    startEmpty: data.balance <= 0,
    startConnect: () => {
      set({ agentSel: "connect" });
      app.go("agents");
    },
    startMandate: () => set({ create: true }),
    liveDotCls: live.running ? "live-dot" : "live-dot idle",
    liveTitle: live.running ? `Live · ${liveName} is working` : `${liveName} · research agent`,
    liveMsg:
      live.message ||
      (live.step === 0
        ? live.setup
          ? "Watch our demo agent spend. You approve one mandate, then the contract decides each payment."
          : "Atlas is idle. Start the demo and watch the contract decide each payment."
        : finished
          ? "Demo finished."
          : "Paused."),
    liveSub: data.paused
      ? "Spending is paused, so any attempt is refused."
      : demoFrozen
        ? "Atlas is frozen, so any attempt is refused."
        : `Step ${Math.min(live.step + (live.running ? 1 : 0), live.total)} of ${live.total} · the rules run on-chain, not in this page`,
    liveBtnLabel,
    liveBtn: toggleLive,
    liveCanReset: live.step > 0 && !live.running,
    liveReset: () => void app.live("reset"),

    // Mandates.
    tabActiveCls: S.tab === "active" ? "on" : "",
    tabDraftCls: S.tab === "drafts" ? "on" : "",
    tabEndedCls: S.tab === "ended" ? "on" : "",
    tabActive: () => set({ tab: "active", passOpen: false, confirmEnd: null, disp: {} }),
    tabDraft: () => set({ tab: "drafts" }),
    tabEnded: () => set({ tab: "ended", passOpen: false, confirmEnd: null, disp: {} }),
    // Open only while the pass it was opened for is still in the list: ending it closes the window.
    passOpen: S.passOpen && !!selected && selected.id === S.sel,
    closePass: () => set({ passOpen: false, confirmEnd: null }),
    showDrafts: S.tab === "drafts",
    showList: S.tab !== "drafts",
    draftList: data.proposals.map((draft) => ({
      id: draft.id,
      name: draft.task,
      agent: draft.proposedBy,
      sentence: `${draft.proposedBy} can spend up to ${dollars(draft.budget)} ${draft.renews ? "in any 24 hours " : ""}on this task, ${dollars(draft.max)} at a time, for ${durationText(draft.hours)}, at ${draft.services.map(serviceName).join(", ")}. Anything else needs your approval.${draft.renews ? ` That is up to ${dollars(draft.budget * (draft.hours / 24))} in all.` : ""}`,
      approve: () => void app.approveProposal(draft.id),
      edit: () => startEditDraft(draft),
      reject: () => void app.act("reject-proposal", { id: draft.id }, "Draft rejected. Nothing was created."),
    })),
    noDrafts: data.proposals.length === 0,
    listRows,
    noList: listRows.length === 0,
    hasSel: !!selected,
    sel,
    selRcpts,
    noSelRcpts: selRcpts.length === 0,
    selMerch,
    confirming,
    notConfirming: !confirming,
    askDone: () => selected && set({ confirmEnd: { id: selected.id, kind: "done" } }),
    askEnd: () => selected && set({ confirmEnd: { id: selected.id, kind: "end" } }),
    confirmText:
      S.confirmEnd?.kind === "done"
        ? "Mark this task as done? Arche removes the rule from your account and nothing more can be paid."
        : "End this mandate now? The rule is removed and the unspent budget stays with you.",
    confirmLabel: S.confirmEnd?.kind === "done" ? "Mark as done" : "End mandate",
    confirmCancel: () => set({ confirmEnd: null }),
    confirmGo: () => {
      const choice = S.confirmEnd;
      if (!choice) return;
      set({ confirmEnd: null });
      void app.act(
        "end-mandate",
        { ruleId: choice.id, as: choice.kind === "done" ? "done" : "ended" },
        choice.kind === "done" ? "Marked done. The rule was removed." : "Mandate ended. Nothing more can be paid.",
      );
    },

    // Activity.
    fAllCls: S.filter === "all" ? "on" : "",
    fPaidCls: S.filter === "paid" ? "on" : "",
    fBlkCls: S.filter === "blocked" ? "on" : "",
    fAll: () => set({ filter: "all" }),
    fPaid: () => set({ filter: "paid" }),
    fBlk: () => set({ filter: "blocked" }),
    cAll: byMandate.length,
    cPaid: byMandate.filter((r) => r.status === "paid").length,
    cBlk: byMandate.filter((r) => r.status === "blocked").length,
    mfilter: S.mfilter,
    setMF: (event: { target: { value: string } }) => set({ mfilter: event.target.value }),
    mandateOpts: data.mandates.map((m) => ({ id: m.id, name: m.name })),
    rows,
    noRows: rows.length === 0,

    // Approvals.
    // With a mandate waiting, the page is not empty.
    aprNone: !request && data.proposals.length === 0,
    aprSome: !!request,
    apr,
    aprPending: state === "pending",
    aprSigning: state === "approving",
    aprApproved: state === "approved",
    aprRejected: state === "rejected" || state === "expired",
    aprBadge: badges[state][1],
    aprBadgeCls: badges[state][0],
    countdown:
      state !== "pending" ? "Request closed" : `Expires in ${Math.floor(secondsToAnswer / 60)}:${pad(secondsToAnswer % 60)}`,
    secsPct: state === "pending" ? Math.min(100, (secondsToAnswer / APPROVAL_SECONDS) * 100) : 0,
    slidePx: S.slidePx,
    slideFill: S.slidePx + 52,
    slideTr: S.drag ? "none" : "transform 260ms var(--ease), width 260ms var(--ease)",
    lblOpacity: Math.max(0, 1 - S.slidePx / 120),
    slideDown,
    slideMove,
    slideUp,
    slideKey: (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        approve();
      }
    },
    doReject: () => {
      if (!request) return;
      set({ focus: request.id });
      void app.act("reject-request", { id: request.id }, `Rejected. ${request.agentName} was told no.`);
    },
    copyLink: () => {
      void navigator.clipboard.writeText(`${origin}${path}`).then(() => app.say("Link copied. It works once."));
    },
    earlier,
    noEarlier: earlier.length === 0,

    // Agents.
    agentTabs,
    ag,
    agWarns,
    noAgWarns: agWarns.length === 0,
    toggleFreeze: () => {
      if (!agent) return app.say("No assistant key is set up yet.");
      const freeze = !agent.frozen;
      void app.act(
        "freeze",
        { agent: agent.address, frozen: freeze },
        freeze ? `${agent.name} is frozen. Its next payment will be refused.` : `${agent.name} is unfrozen.`,
      );
    },
    // Dry run.
    dryM: dryMandate?.id ?? "",
    dryS: dryService?.address ?? "",
    dryAmt: S.dry.amt,
    dryMandates: dryList.map((m) => ({ id: m.id, name: m.name })),
    dryServices: data.services.map((s) => ({ id: s.address, name: s.name })),
    setDryM: (event: { target: { value: string } }) => retry({ m: Number(event.target.value) })(),
    setDryS: (event: { target: { value: string } }) => retry({ s: event.target.value })(),
    setDryAmt: (event: { target: { value: string } }) => retry({ amt: event.target.value })(),
    amt025: retry({ amt: "0.25" }),
    amt040: retry({ amt: "0.40" }),
    amt100: retry({ amt: "1.00" }),
    amt240: retry({ amt: "2.40" }),
    amt600: retry({ amt: "6.00" }),
    dryReplay: () => app.runDry(),
    dry: {
      who: agentName(dryMandate?.agent ?? "") || "The agent",
      svc: dryService?.name ?? "a service",
      amtT: dollars(amountOk ? typed : 0),
      verdict: dryDone ? notes.verdict : "Checking…",
      badgeCls: (dryDone ? notes.cls : "badge b-n") + (dryDone ? " stampin" : ""),
      rules: dryRules,
      note: notes.note,
      noteHead: notes.noteHead,
      noteBg: notes.noteBg,
      noteInk: notes.noteInk,
      noteOp: dryDone ? 1 : 0,
      noteY: dryDone ? 0 : 8,
    },

    // New mandate.
    create: S.create,
    openCreate: openNew,
    cfHeading: editingDraft ? "Review the proposal" : changing ? "Change mandate" : "New mandate",
    cfIntro: editingDraft
      ? `${editingDraft.proposedBy} proposed this. Change anything you like, then approve it. Nothing is created until you do.`
      : changing
        ? "A mandate cannot be edited, so this ends it and starts a new one with a fresh budget. What was spent stays spent."
        : "Authorize one task. Arche adds it as a rule on your account.",
    // Cancelling a change must not leave its values in the form for the next new mandate.
    closeCreate: () => (S.changing === null && S.editing === null ? set({ create: false }) : set({ create: false, changing: null, editing: null, cf: emptyForm() })),
    cfEditing: !!editingDraft,
    cfChanges: editingDraft ? changesToDraft(editingDraft) : [],
    signingC: S.signingC,
    cfName: cf.name,
    setCfName: (event: { target: { value: string } }) => form({ name: event.target.value }),
    cfAgent,
    setCfAgent: (event: { target: { value: string } }) => form({ agent: event.target.value }),
    cfAgents: data.agents
      .filter((a) => !editingDraft || a.address === editingDraft.agent)
      .map((a) => ({
      id: a.address,
      mark: assistantOf(a.address)
        ? {
            name: a.name,
            rest: ` · ${assistantOf(a.address)!.kind === "token" ? "access token" : "assistant"}${assistantOf(a.address)!.revoked ? " (revoked)" : ""}`,
          }
        : undefined,
      name: assistantOf(a.address)
        ? `${a.name} · ${assistantOf(a.address)!.kind === "token" ? "access token" : "assistant"}${assistantOf(a.address)!.revoked ? " (revoked)" : ""}`
        : a.name === "Atlas"
          ? "Atlas · research agent"
          : a.name,
      // A revoked connection cannot be given a new mandate: nothing would ever spend it.
      disabled: !!assistantOf(a.address)?.revoked,
      })),
    cfRenews: cf.renews,
    onceCls: cf.renews ? "" : "on",
    renewCls: cf.renews ? "on" : "",
    // Each kind has its own lengths, so switching moves to the nearest one the other offers.
    setOnce: () => form({ renews: false, dur: cf.dur === 720 ? 168 : cf.dur }),
    setRenews: () => form({ renews: true, dur: cf.dur === 720 ? 720 : 168 }),
    cfBudgetLabel: cf.renews ? "Most in any 24 hours" : "Budget for the whole task",
    cfPer: cf.renews ? " a day" : "",
    cfUpTo: cf.renews ? `Up to ${cfUpTo} in all over ${durationText(cf.dur)}.` : "",
    cfBudget: cf.budget,
    cfBudgetT: dollars(cf.budget),
    setCfBudget: (event: { target: { value: string } }) => form({ budget: Number.parseFloat(event.target.value) }),
    cfMax,
    cfMaxT: dollars(cfMax),
    setCfMax: (event: { target: { value: string } }) => form({ max: Number.parseFloat(event.target.value) }),
    d1Cls: durationClass(1),
    d6Cls: durationClass(6),
    d24Cls: durationClass(24),
    d168Cls: durationClass(168),
    d720Cls: durationClass(720),
    setD1: () => form({ dur: 1 }),
    setD6: () => form({ dur: 6 }),
    setD24: () => form({ dur: 24 }),
    setD168: () => form({ dur: 168 }),
    setD720: () => form({ dur: 720 }),
    cfMerch: chips.map((service) => {
      const picked = chosen.includes(service.address);
      return {
        id: service.address,
        n: service.name,
        on: picked,
        cls: picked ? "chip on" : "chip",
        toggle: () => form({ services: picked ? chosen.filter((a) => a !== service.address) : [...chosen, service.address] }),
      };
    }),
    cfTitle: cf.name.trim() ? cf.name : "Your task name",
    cfAgentName: agentName(cfAgent),
    cfZero: "$0.00",
    cfLeft: cf.dur >= 48 ? `${Math.round(cf.dur / 24)}d left` : `${cf.dur}h 00m left`,
    cfNMerch: chosen.length,
    cfSentence: sentence,
    cfError: !!cfProblem,
    cfErrorText: cfProblem,
    cfDisabled: !!cfProblem || S.signingC,
    cfBtn: S.signingC
      ? editingDraft
        ? "Approving it on testnet…"
        : changing
          ? "Changing it on testnet…"
          : "Adding the rule on testnet…"
      : editingDraft
        ? changesToDraft(editingDraft).length
          ? "Approve with my changes"
          : "Approve mandate"
        : changing
          ? "Replace mandate"
          : "Create mandate",
    doCreate,
    signHint: S.wallet
      ? `You confirm ${changing ? "three times" : "twice"} in your wallet. Testnet only.`
      : "Demo mode signs this for you. Testnet only.",
    askChange: startChange,

    // Quick actions and toast.
    cmd: S.cmd,
    cmdQ: S.cmdQ,
    setCmdQ: (event: { target: { value: string } }) => set({ cmdQ: event.target.value, cmdI: 0 }),
    cmdKey,
    cmdItems: found.map((command, n) => ({
      id: command.label,
      label: command.label,
      hint: command.hint,
      cls: n === picked ? "cmdi on" : "cmdi",
      pick: () => {
        set({ cmd: false });
        command.run();
      },
      hover: () => set({ cmdI: n }),
    })),
    cmdNone: found.length === 0,
    openCmd: () => {
      set({ cmd: true, cmdQ: "", cmdI: 0 });
      app.focusCommand();
    },
    closeCmd: () => set({ cmd: false }),
    toast: S.toast,
    hasToast: !!S.toast,
    // Settings: how the app looks, what is hidden, and whether the account can be deleted.
    theme: S.theme,
    dark: S.theme === "dark" || (S.theme === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches),
    setTheme: (theme: State["theme"]) => {
      localStorage.setItem(THEME, theme);
      set({ theme });
    },
    hideAmounts: S.hide,
    toggleHide: () => {
      localStorage.setItem(HIDE, S.hide ? "0" : "1");
      set({ hide: !S.hide });
    },
    balanceEmpty: data.balance <= 0,
    deleteAccount: (confirm: string) => void app.deleteMyAccount(confirm),
  };
  return S.hide ? maskAmounts(view) : view;
}
