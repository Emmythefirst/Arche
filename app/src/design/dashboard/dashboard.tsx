"use client";

/**
 * The owner's app, as designed. This file holds its state and what its buttons
 * do; `view.ts` turns that into what the screens show; `markup/` is the design.
 */
import { Component } from "react";
import { connectWallet, forgetWallet, ownerAction, walletRemembered } from "@/lib/wallet";
import type { Snapshot } from "@/lib/snapshot";
import { Shell } from "./markup/shell";
import { SCREEN_PATHS, screenAt } from "./screens";
import type { Screen } from "./screens";
import { css } from "./styles";
import { buildView } from "./view";

export type { Screen } from "./screens";

export interface State {
  data: Snapshot | null;
  error: string;
  screen: Screen;
  cur: "usd" | "ngn";
  wallet: string | null;
  signerProblem: string;
  confirmPause: boolean;
  sel: number | null;
  tab: "active" | "drafts" | "ended";
  confirmEnd: { id: number; kind: "done" | "end" } | null;
  filter: "all" | "paid" | "blocked";
  mfilter: string;
  openR: string | null;
  create: boolean;
  signingC: boolean;
  cf: { name: string; budget: number; max: number; dur: number; agent: string; services: string[] | null };
  dismissed: string[];
  /** The request on screen, so that deciding it does not jump to the next one. */
  focus: string | null;
  slidePx: number;
  drag: boolean;
  signingA: boolean;
  toast: string;
  agentSel: string | null;
  dry: { m: number | null; s: string | null; amt: string };
  dryStep: number;
  /** Numbers as currently drawn, easing toward their real values. */
  disp: Record<string, number>;
  flashId: string;
  flashKind: "new" | "blk";
  flashM: number | null;
  cmd: boolean;
  cmdQ: string;
  cmdI: number;
}

const DISMISSED = "arche.dismissedWarnings";
/** These only take something away, so there is nothing to sign. */
const UNSIGNED = new Set(["reject-request", "reject-proposal", "revoke-assistant"]);
const POLL_MS = 2_500;
export const DURATIONS = { 1: 720, 6: 4_320, 24: 17_280, 168: 120_960 } as const;

const emptyForm = (): State["cf"] => ({ name: "", budget: 5, max: 1, dur: 24, agent: "", services: null });

export default class Dashboard extends Component<{ screen?: Screen }, State> {
  state: State = {
    data: null,
    error: "",
    screen: this.props.screen ?? "overview",
    cur: "usd",
    wallet: null,
    signerProblem: "",
    confirmPause: false,
    sel: null,
    tab: "active",
    confirmEnd: null,
    filter: "all",
    mfilter: "all",
    openR: null,
    create: false,
    signingC: false,
    cf: emptyForm(),
    dismissed: [],
    focus: null,
    slidePx: 0,
    drag: false,
    signingA: false,
    toast: "",
    agentSel: null,
    dry: { m: null, s: null, amt: "0.40" },
    dryStep: 99,
    disp: {},
    flashId: "",
    flashKind: "new",
    flashM: null,
    cmd: false,
    cmdQ: "",
    cmdI: 0,
  };

  private alive = false;
  private frame = 0;
  private timers: Record<string, ReturnType<typeof setTimeout>> = {};
  /** For the drag on "slide to approve". */
  slideRange = 0;
  slideStart = 0;

  componentDidMount() {
    this.alive = true;
    this.setState({ dismissed: JSON.parse(localStorage.getItem(DISMISSED) ?? "[]") as string[] });
    if (walletRemembered()) void this.connect();
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("popstate", this.onBack);
    this.animate();
    void this.poll();
  }

  componentWillUnmount() {
    this.alive = false;
    cancelAnimationFrame(this.frame);
    Object.values(this.timers).forEach(clearTimeout);
    clearInterval(this.timers.dry);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("popstate", this.onBack);
  }

  /** Every change of screen puts its address in the browser, so back and refresh work. */
  componentDidUpdate(_: unknown, before: State) {
    const { screen } = this.state;
    if (before.screen !== screen && window.location.pathname !== SCREEN_PATHS[screen]) {
      window.history.pushState(null, "", SCREEN_PATHS[screen]);
    }
  }

  /** The browser's back and forward buttons. */
  private onBack = () => {
    const screen = screenAt(window.location.pathname);
    if (screen && screen !== this.state.screen) this.go(screen);
  };

  private onKey = (event: KeyboardEvent) => {
    const state = this.state;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      this.setState({ cmd: !state.cmd, cmdQ: "", cmdI: 0 });
      this.focusCommand();
    } else if (event.key === "Escape") {
      if (state.cmd) this.setState({ cmd: false });
      else if (state.confirmPause) this.setState({ confirmPause: false });
      else if (state.create) this.setState({ create: false });
    }
  };

  focusCommand() {
    setTimeout(() => document.getElementById("cq")?.focus(), 80);
  }

  private poll = async () => {
    clearTimeout(this.timers.poll);
    try {
      await this.refresh();
    } finally {
      if (this.alive) this.timers.poll = setTimeout(this.poll, POLL_MS);
    }
  };

  async refresh() {
    try {
      const response = await fetch("/api/state", { cache: "no-store" });
      const body = (await response.json()) as Snapshot & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not load your account");
      if (this.alive) this.accept(body);
    } catch (error) {
      if (this.alive) this.setState({ error: (error as Error).message });
    }
  }

  /** Takes a new snapshot, pointing out what happened since the last one. */
  private accept(data: Snapshot) {
    const before = this.state.data;
    this.setState({ data, error: "" });
    if (!before) return;
    const seen = new Set(before.receipts.map((receipt) => receipt.id));
    const [latest] = data.receipts.filter((receipt) => !seen.has(receipt.id));
    if (!latest) return;
    this.flash(latest.id, latest.status === "paid" ? "new" : "blk");
    if (latest.status === "blocked") this.say(`Refused by the contract. ${latest.reason}`);
  }

  /** Eases drawn numbers toward their targets, as the design does. */
  private animate = () => {
    const targets = this.targets();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const drawn = this.state.disp;
    const next: Record<string, number> = {};
    let changed = Object.keys(drawn).length !== Object.keys(targets).length;
    for (const [key, target] of Object.entries(targets)) {
      const current = drawn[key] ?? 0;
      let value = reduced ? target : current + (target - current) * 0.13;
      if (Math.abs(target - value) < 0.003) value = target;
      if (value !== current) changed = true;
      next[key] = value;
    }
    if (changed) this.setState({ disp: next });
    this.frame = requestAnimationFrame(this.animate);
  };

  private targets(): Record<string, number> {
    const data = this.state.data;
    if (!data) return {};
    const targets: Record<string, number> = { bal: data.balance };
    for (const mandate of data.mandates) targets[`m${mandate.id}`] = mandate.spent;
    const dayAgo = data.now - 86_400_000;
    targets.blk = data.receipts.filter((r) => r.status === "blocked" && Date.parse(r.at) > dayAgo).length;
    const { agentSel } = this.state;
    const agent =
      agentSel === "claude"
        ? data.agents.find((a) => a.address === data.assistant?.address)
        : (data.agents.find((a) => a.address === agentSel) ?? data.agents[0]);
    Object.assign(targets, { agPay: agent?.payments ?? 0, agBlk: agent?.refused ?? 0, agAvg: agent?.average ?? 0 });
    return targets;
  }

  say(toast: string) {
    this.setState({ toast });
    clearTimeout(this.timers.toast);
    this.timers.toast = setTimeout(() => this.setState({ toast: "" }), 5_200);
  }

  flash(flashId: string, flashKind: State["flashKind"]) {
    this.setState({ flashId, flashKind });
    clearTimeout(this.timers.flash);
    this.timers.flash = setTimeout(() => this.setState({ flashId: "" }), 1_800);
  }

  go(screen: Screen) {
    this.setState({ screen, openR: null, confirmEnd: null, disp: {}, focus: null });
    if (screen === "dryrun") this.runDry();
  }

  /** Reveals the dry run's checks one at a time. */
  runDry() {
    clearInterval(this.timers.dry);
    this.setState({ dryStep: 0 });
    this.timers.dry = setInterval(() => {
      const step = this.state.dryStep + 1;
      if (step > 5) clearInterval(this.timers.dry);
      this.setState({ dryStep: step > 5 ? 99 : step });
    }, 320);
  }

  connect = async () => {
    this.setState({ signerProblem: "" });
    try {
      this.setState({ wallet: await connectWallet() });
    } catch (error) {
      forgetWallet();
      this.setState({ signerProblem: (error as Error).message });
    }
  };

  disconnect = () => {
    forgetWallet();
    this.setState({ wallet: null, signerProblem: "" });
  };

  /** The wallet if one is connected, otherwise the server in demo mode. */
  private signer(): string | null {
    return this.state.wallet ?? (this.state.data?.demo ? "demo" : null);
  }

  /** Signs and sends an owner action. False, with a message shown, if it failed. */
  async act(type: string, params: Record<string, unknown>, done: string): Promise<boolean> {
    const signer = this.signer();
    if (!signer && !UNSIGNED.has(type)) {
      this.say("Connect Freighter to sign this.");
      return false;
    }
    if (signer !== "demo" && signer) this.say("Approve in your wallet…");
    try {
      await ownerAction(type, params, signer);
      await this.refresh();
      this.say(done);
      return true;
    } catch (error) {
      this.say((error as Error).message);
      return false;
    }
  }

  async live(command: "start" | "stop" | "reset") {
    const response = await fetch("/api/live", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ command }),
    });
    if (!response.ok) this.say(((await response.json()) as { error: string }).error);
    await this.refresh();
  }

  dismiss(id: string) {
    const dismissed = [...this.state.dismissed, id].slice(-200);
    localStorage.setItem(DISMISSED, JSON.stringify(dismissed));
    this.setState({ dismissed });
  }

  async createMandate(params: Record<string, unknown>) {
    this.setState({ signingC: true });
    await this.addMandate("create-mandate", params, "Mandate created. The rule is now on your account.");
    this.setState({ signingC: false });
  }

  approveProposal(id: string) {
    return this.addMandate("approve-proposal", { id }, "Mandate approved. The rule is now on your account.");
  }

  /** Signs a new mandate, then shows it. */
  private async addMandate(type: string, params: Record<string, unknown>, done: string) {
    const before = new Set(this.state.data?.mandates.map((mandate) => mandate.id));
    if (!(await this.act(type, params, done))) return;
    const added = this.state.data?.mandates.find((mandate) => !before.has(mandate.id))?.id ?? null;
    this.setState({ create: false, cf: emptyForm(), screen: "mandates", tab: "active", sel: added, flashM: added, disp: {} });
    this.timers.flashM = setTimeout(() => this.setState({ flashM: null }), 2_200);
  }

  async approve(id: string) {
    this.setState({ signingA: true, drag: false, slidePx: 0, focus: id });
    await this.act("approve-request", { id }, "Approved once. The link is now used.");
    this.setState({ signingA: false });
  }

  render() {
    return (
      <>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Geist+Mono:wght@400;500&display=swap"
          precedence="default"
        />
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <Shell v={buildView(this)} />
      </>
    );
  }
}
