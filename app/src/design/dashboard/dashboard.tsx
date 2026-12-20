"use client";

/**
 * The owner's app, as designed. This file holds its state and what its buttons
 * do; `view.ts` turns that into what the screens show; `markup/` is the design.
 */
import { Component } from "react";
import { createAccountWithPasskey, makeBackupPasskey, signInWithPasskey } from "@/lib/passkey";
import { connectWallet, forgetWallet, ownerAction, signOut, walletAddress, walletRemembered } from "@/lib/wallet";
import type { Reply } from "@/lib/wallet";
import type { Snapshot } from "@/lib/snapshot";
import { forgetMember, markMember } from "@/lib/member";
import { Loading, Welcome } from "../welcome/welcome";
import { Shell } from "./markup/shell";
import { SCREEN_PATHS, screenAt } from "./screens";
import type { Screen } from "./screens";
import { CURRENCY_CODES } from "@/lib/currencies";
import { appTheme } from "./app-theme";
import { css } from "./styles";
import { buildView } from "./view";

export type { Screen } from "./screens";

/** Who is asking, known before the account has loaded. */
export interface Me {
  passkeys: boolean;
  accountKind: "passkey" | "app";
  signedIn: boolean;
  demo: boolean;
}

export interface State {
  data: Snapshot | null;
  me: Me | null;
  error: string;
  screen: Screen;
  /** The currency amounts are shown in, by code. Kept on this device. */
  cur: string;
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
  /** A passkey is being made or used to sign in. */
  passkeyBusy: boolean;
  /** The send-money form, and whether it is waiting for a confirmation. */
  sendTo: string;
  sendAmount: string;
  confirmSend: boolean;
  sendingMoney: boolean;
  gettingMoney: boolean;
  /** The screen was opened from Settings, so it offers a way back there. */
  from: "settings" | null;
  /** A mandate's pass is open in its window. */
  passOpen: boolean;
  /** The Receive window (the account's address as a QR code) is open. */
  receive: boolean;
  /** How the app looks, and whether amounts are masked. Both are kept on this device. */
  theme: "light" | "dark" | "system";
  hide: boolean;
  /** What to call the passkey about to be added. */
  backupLabel: string;
  /** A wallet this browser used before is being reconnected, so the welcome screen should wait. */
  resuming: boolean;
  /** A wallet is being connected from the welcome screen. */
  connecting: boolean;
  /** The mandate the New mandate dialog is replacing, if it is changing one. */
  changing: number | null;
  /** The proposal the New mandate dialog is reviewing, if the owner is changing what an assistant asked for. */
  editing: string | null;
  /** The access token being made, and the one just made (shown once). */
  /** Which assistant's steps the Agents screen shows. */
  connectTab: "claude" | "chatgpt" | "other";
  tokenName: string;
  tokenDays: number;
  newToken: string;
  cf: { name: string; budget: number; max: number; dur: number; renews: boolean; agent: string; services: string[] | null };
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
export const THEME = "arche.theme";
export const HIDE = "arche.hideAmounts";
export const CURRENCY = "arche.currency";
/** These only take something away, so there is nothing to sign. */
const UNSIGNED = new Set(["delete-account", "reject-request", "reject-proposal", "revoke-assistant", "revoke-connection", "create-access-token"]);
const POLL_MS = 2_500;
export const DURATIONS = { 1: 720, 6: 4_320, 24: 17_280, 168: 120_960, 720: 518_400 } as const;

export const emptyForm = (): State["cf"] => ({ name: "", budget: 5, max: 1, dur: 24, renews: false, agent: "", services: null });

export default class Dashboard extends Component<{ screen?: Screen }, State> {
  state: State = {
    data: null,
    me: null,
    error: "",
    screen: this.props.screen ?? "overview",
    cur: "USD",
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
    passkeyBusy: false,
    resuming: false,
    connecting: false,
    backupLabel: "",
    receive: false,
    passOpen: false,
    from: null,
    theme: "light",
    hide: false,
    sendTo: "",
    sendAmount: "",
    confirmSend: false,
    sendingMoney: false,
    gettingMoney: false,
    changing: null,
    editing: null,
    connectTab: "claude",
    tokenName: "",
    tokenDays: 30,
    newToken: "",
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
  private scheme: MediaQueryList | null = null;
  private onScheme = () => this.forceUpdate();
  private frame = 0;
  private timers: Record<string, ReturnType<typeof setTimeout>> = {};
  /** For the drag on "slide to approve". */
  slideRange = 0;
  slideStart = 0;

  componentDidMount() {
    this.alive = true;
    void this.loadMe();
    // Looks and masking are kept on this device. "System" follows the device, and follows it when it changes.
    const theme = localStorage.getItem(THEME);
    const currency = localStorage.getItem(CURRENCY) ?? "";
    this.setState({
      theme: theme === "dark" || theme === "system" ? theme : "light",
      hide: localStorage.getItem(HIDE) === "1",
      cur: CURRENCY_CODES.includes(currency) ? currency : "USD",
    });
    this.scheme = window.matchMedia("(prefers-color-scheme: dark)");
    this.scheme.addEventListener("change", this.onScheme);
    this.setState({ dismissed: JSON.parse(localStorage.getItem(DISMISSED) ?? "[]") as string[] });
    // Someone who connected a wallet before goes straight in, once the wallet answers.
    if (walletRemembered()) this.setState({ resuming: true });
    // A link from an assistant's proposal opens the drafts, where the owner decides.
    if (new URLSearchParams(window.location.search).has("draft")) this.setState({ screen: "mandates", tab: "drafts" });
    if (walletRemembered()) void this.connect();
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("popstate", this.onBack);
    this.animate();
    void this.poll();
  }

  componentWillUnmount() {
    this.alive = false;
    this.scheme?.removeEventListener("change", this.onScheme);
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
      else if (state.receive) this.setState({ receive: false });
      else if (state.passOpen) this.setState({ passOpen: false, confirmEnd: null });
      else if (state.confirmPause) this.setState({ confirmPause: false });
      else if (state.create) {
        if (state.changing === null && state.editing === null) this.setState({ create: false });
        else this.setState({ create: false, changing: null, editing: null, cf: emptyForm() });
      }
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

  /** Who is asking. Quick, so the welcome screen (or the app) is chosen before the account has loaded. */
  async loadMe() {
    try {
      const response = await fetch("/api/me", { cache: "no-store" });
      if (response.ok && this.alive) this.setState({ me: (await response.json()) as Me });
    } catch {
      // The account's own load decides, a little later.
    }
  }

  async refresh() {
    try {
      const asked = this.visit;
      const response = await fetch("/api/state", { cache: "no-store" });
      // An answer to a question asked before a sign-in or sign-out is about someone else: it is dropped.
      if (asked !== this.visit) return;
      // Signed in a moment ago and not now: show the way back in, not old numbers that can no longer be acted on.
      if (response.status === 401 && this.state.data && !this.leaving) return this.sessionEnded();
      const body = (await response.json()) as Snapshot & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not load your account");
      if (this.alive) this.accept(body);
    } catch (error) {
      if (this.alive) this.setState({ error: (error as Error).message });
    }
  }

  /** Set while the person is signing out or deleting their account themselves, which needs no explaining. */
  private leaving = false;
  /** Goes up whenever who is signed in changes. */
  private visit = 0;

  private sessionEnded() {
    const passkeys = !!this.state.data?.passkeys;
    if (!this.alive) return;
    this.setState({
      data: null,
      me: { passkeys, accountKind: "app", signedIn: false, demo: false },
      wallet: null,
      resuming: false,
      error: "",
      passOpen: false,
      create: false,
      cmd: false,
      signerProblem: "You have been signed out. Sign in again to carry on.",
    });
  }

  /** Takes a new snapshot, pointing out what happened since the last one. */
  private accept(data: Snapshot) {
    const before = this.state.data;
    this.setState({ data, error: "" });
    if (data.signedIn || data.accountKind === "passkey") markMember();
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
    const agent = agentSel === "connect" ? undefined : (data.agents.find((a) => a.address === agentSel) ?? data.agents[0]);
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
    const from = this.state.screen === "settings" && (screen === "security" || screen === "money") ? "settings" : null;
    window.scrollTo({ top: 0, left: 0 });
    this.setState({ screen, from, openR: null, passOpen: false, confirmEnd: null, disp: {}, focus: null });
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
    this.setState({ signerProblem: "", connecting: true });
    try {
      const address = await connectWallet();
      // A wallet that owns someone's account signs in to it: the page must show that account, not the one before.
      const switching = !(this.state.data?.signedIn || this.state.data?.accountKind === "passkey");
      this.setState({ wallet: address });
      if (switching) this.setState({ data: null });
      void this.refresh();
    } catch (error) {
      forgetWallet();
      this.setState({ signerProblem: (error as Error).message });
    } finally {
      this.setState({ resuming: false, connecting: false });
    }
  };

  disconnect = () => {
    forgetWallet();
    this.leaving = true;
    void signOut().finally(() => (this.leaving = false));
    this.setState({ wallet: null, signerProblem: "" });
  };

  /** The wallet if one is connected, otherwise the server in demo mode. */
  private signer(): string | null {
    // On a person's account, whichever owner signed in approves: their passkey, or their wallet.
    const { data } = this.state;
    if (data?.accountKind === "passkey") return data.signingWith === "wallet" ? this.state.wallet : "passkey";
    return this.state.wallet ?? (this.state.data?.demo ? "demo" : null);
  }

  /** Makes an account with a passkey, or signs in with one. */
  async passkey(how: "create" | "signin") {
    if (this.state.passkeyBusy) return;
    this.setState({ passkeyBusy: true, signerProblem: "" });
    this.say(how === "create" ? "Creating your account… confirm with your device." : "Confirm with your device…");
    try {
      const result = how === "create" ? await createAccountWithPasskey() : await signInWithPasskey();
      // Another account's screens must not linger while this one loads.
      this.visit++;
      this.setState({ data: null, me: null });
      await this.refresh();
      const funded = "funded" in result && result.funded;
      this.say(
        how === "create"
          ? funded
            ? "Your account is ready, with some test USDC to start."
            : "Your account is ready. The test money is all given out for today: try Get test money on the Money screen tomorrow."
          : "Signed in with your passkey.",
      );
    } catch (error) {
      this.setState({ signerProblem: (error as Error).message });
    } finally {
      this.setState({ passkeyBusy: false });
    }
  }

  /** Sends money out of the account, approved by whoever owns it. */
  async sendMoney() {
    if (this.state.sendingMoney) return;
    this.setState({ sendingMoney: true });
    const sent = await this.act(
      "withdraw",
      { to: this.state.sendTo.trim(), amount: this.state.sendAmount.trim() },
      "Sent. It can take a few seconds to show in your balance.",
    );
    this.setState({ sendingMoney: false });
    if (sent) this.setState({ sendTo: "", sendAmount: "", confirmSend: false });
  }

  /** A little more test money from the faucet. */
  async moreTestMoney() {
    if (this.state.gettingMoney) return;
    this.setState({ gettingMoney: true });
    try {
      const response = await fetch("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const body = (await response.json()) as { amount?: number; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not get test money");
      await this.refresh();
      this.say(`Added $${(body.amount ?? 0).toFixed(2)} of test money.`);
    } catch (error) {
      this.say((error as Error).message);
    } finally {
      this.setState({ gettingMoney: false });
    }
  }

  /** Adds the person's Stellar wallet as another owner, approved by the owner signed in now. */
  async addWallet() {
    if (this.state.passkeyBusy) return;
    this.setState({ passkeyBusy: true, signerProblem: "" });
    try {
      const address = await walletAddress();
      const label = this.state.backupLabel.trim() || "Stellar wallet";
      if (await this.act("add-wallet-backup", { address, label }, "Wallet added. It can now sign in and approve on its own.")) {
        this.setState({ backupLabel: "" });
      }
    } catch (error) {
      this.setState({ signerProblem: (error as Error).message });
      this.say((error as Error).message);
    } finally {
      this.setState({ passkeyBusy: false });
    }
  }

  /** Makes another passkey, then has the one already on the account approve adding it. */
  async addBackup() {
    if (this.state.passkeyBusy) return;
    this.setState({ passkeyBusy: true, signerProblem: "" });
    this.say("Confirm with the device that will hold the backup…");
    try {
      const registration = await makeBackupPasskey();
      const label = this.state.backupLabel.trim() || "Backup passkey";
      if (await this.act("add-backup", { registration, label }, "Backup passkey added. Either passkey can now sign in and approve.")) {
        this.setState({ backupLabel: "" });
      }
    } catch (error) {
      this.setState({ signerProblem: (error as Error).message });
      this.say((error as Error).message);
    } finally {
      this.setState({ passkeyBusy: false });
    }
  }

  /** Deletes the account from Arche (the server checks it is empty), then signs the person out. */
  async deleteMyAccount(confirm: string) {
    this.leaving = true;
    const reply = await this.act("delete-account", { confirm }, "Your account was deleted from Arche.");
    if (!reply) {
      this.leaving = false;
      return;
    }
    // Nothing to come back to: the next visit is a newcomer's.
    forgetMember();
    await this.signOutPasskey();
  }

  async signOutPasskey() {
    this.leaving = true;
    await signOut();
    this.visit++;
    this.setState({ data: null, me: null, tab: "active", sel: null, screen: "overview", signerProblem: "" });
    this.leaving = false;
    void this.loadMe();
    await this.refresh();
  }

  /** Signs and sends an owner action. False, with a message shown, if it failed. */
  async act(type: string, params: Record<string, unknown>, done: string): Promise<Reply | false> {
    const signer = this.signer();
    if (!signer && !UNSIGNED.has(type)) {
      this.say("Connect your wallet to sign this.");
      return false;
    }
    if (signer === "passkey" && !UNSIGNED.has(type)) this.say("Confirm with your device…");
    else if (signer !== "demo" && signer && !UNSIGNED.has(type)) this.say("Approve in your wallet…");
    try {
      const reply = await ownerAction(type, params, signer);
      await this.refresh();
      this.say(done);
      return reply;
    } catch (error) {
      this.say((error as Error).message);
      return false;
    }
  }

  private startingDemo = false;

  async live(command: "start" | "stop" | "reset") {
    const data = this.state.data;
    if (command === "start" && data?.live.setup) {
      // A person's account: the demo agent spends inside a mandate they approve, like any other agent.
      if (this.startingDemo) return;
      if (data.balance < data.live.cost) {
        this.say(`The demo pays $${data.live.cost.toFixed(2)} of test money. Add some under Money, then try again.`);
        return;
      }
      this.startingDemo = true;
      const made = await this.act("create-mandate", data.live.setup, "Mandate approved. Atlas is starting…");
      this.startingDemo = false;
      if (!made) return;
    }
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
    const replacing = this.state.changing;
    await this.addMandate(
      "create-mandate",
      params,
      replacing === null ? "Mandate created. The rule is now on your account." : "New mandate added. Ending the old one…",
      replacing,
    );
    this.setState({ signingC: false });
  }

  /** Makes an access token for an app that cannot sign in with OAuth. Shown once. */
  async makeToken() {
    const { tokenName, tokenDays } = this.state;
    const reply = await this.act("create-access-token", { name: tokenName, days: tokenDays }, "Access token created. Copy it now: it is shown once.");
    if (reply && reply.token) this.setState({ newToken: reply.token, tokenName: "" });
  }

  /** Approves a proposal with the owner's changes. The server checks them like a new mandate's. */
  async approveEdited(id: string, terms: Record<string, unknown>) {
    this.setState({ signingC: true });
    await this.addMandate("approve-proposal", { id, terms }, "Mandate approved with your changes. The rule is now on your account.");
    this.setState({ signingC: false });
  }

  approveProposal(id: string) {
    return this.addMandate("approve-proposal", { id }, "Mandate approved. The rule is now on your account.");
  }

  /** Signs a new mandate, then shows it. */
  private async addMandate(type: string, params: Record<string, unknown>, done: string, replacing: number | null = null) {
    const before = new Set(this.state.data?.mandates.map((mandate) => mandate.id));
    if (!(await this.act(type, params, done))) return;
    // Changing is an end and a new start: the new one first, so there is never a gap.
    if (replacing !== null) {
      const ended = await this.act("end-mandate", { ruleId: replacing, as: "ended" }, "Mandate changed. The old one ended and the new one is running.");
      if (!ended) this.say("The new mandate is running, but the old one could not be ended. End it from its page.");
    }
    const added = this.state.data?.mandates.find((mandate) => !before.has(mandate.id))?.id ?? null;
    this.setState({ create: false, changing: null, editing: null, cf: emptyForm(), screen: "mandates", tab: "active", sel: added, flashM: added, disp: {} });
    this.timers.flashM = setTimeout(() => this.setState({ flashM: null }), 2_200);
  }

  async approve(id: string) {
    this.setState({ signingA: true, drag: false, slidePx: 0, focus: id });
    await this.act("approve-request", { id }, "Approved once. The link is now used.");
    this.setState({ signingA: false });
  }

  /**
   * Nobody gets into the app without an account: someone who is not signed in with a
   * passkey or a wallet is welcomed, and asked to make one or connect one.
   */
  private welcoming(): boolean {
    const { data, me, wallet, resuming } = this.state;
    // The account's own answer wins once it has loaded; until then the quick one does.
    const who = data ?? me;
    return !!who && who.accountKind === "app" && !who.demo && !who.signedIn && !wallet && !resuming;
  }

  render() {
    return (
      <>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Geist+Mono:wght@400;500&display=swap"
          precedence="default"
        />
        <style dangerouslySetInnerHTML={{ __html: css + appTheme }} />
        {this.welcoming() ? (
          <Welcome
            passkeys={!!(this.state.data ?? this.state.me)?.passkeys}
            busy={this.state.passkeyBusy || this.state.connecting}
            problem={this.state.signerProblem}
            create={() => void this.passkey("create")}
            signIn={() => void this.passkey("signin")}
            wallet={this.connect}
          />
        ) : this.state.data ? (
          <Shell v={buildView(this)} />
        ) : (
          // Not the app's empty shell: it would flash before the welcome, or before the real numbers.
          <Loading message={this.state.error || (this.state.me ? "Reading your account from testnet…" : "")} />
        )}
      </>
    );
  }
}
