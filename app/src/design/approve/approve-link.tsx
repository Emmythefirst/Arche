"use client";

/**
 * The page a one-time link opens, as designed for a phone. With a request id it
 * is real: approving signs a one-time rule on testnet. Without one it is a
 * sample, for the landing page to link to.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import type { RequestInfo } from "@/lib/snapshot";
import { signInWithPasskey } from "@/lib/passkey";
import { connectWallet, ownerAction, walletRemembered } from "@/lib/wallet";
import { css } from "./styles";

interface Loaded {
  request: RequestInfo;
  demo: boolean;
  owner: string;
  /** `passkey` when the person signed in with a passkey, whose approval it is. */
  accountKind?: "passkey" | "app";
}

const SAMPLE: Loaded = {
  demo: true,
  owner: "",
  request: {
    id: "",
    state: "pending",
    agentName: "Atlas",
    service: "Chainlens",
    trust: "verified",
    amount: 2.4,
    buying: "Full emissions history",
    reason: "$2.40 is over the $1.00 per-payment max.",
    mandateName: "Research 20 DePIN projects",
    maxPayment: 1,
    budgetLeft: 1.6,
    createdAt: "",
    decidedAt: null,
    expiresAt: "",
    txHash: "",
  },
};

const money = (value: number) => `$${value.toFixed(2)}`;

function Mark() {
  return (
    <svg width="24" height="24" viewBox="0 0 26 26" fill="none" aria-hidden="true">
      <rect width="26" height="26" rx="8" fill="#445941" />
      <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.200" strokeLinecap="round" />
      <circle cx="13" cy="13" r="1.800" fill="#EBFDE8" />
    </svg>
  );
}

/** Drag the handle to the end, or press Enter on it. */
function Slide({ label, onApprove }: { label: string; onApprove: () => void }) {
  const [px, setPx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const range = useRef(0);
  const start = useRef(0);
  const transition = dragging ? "none" : "transform 260ms cubic-bezier(.23,1,.32,1), width 260ms cubic-bezier(.23,1,.32,1)";

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    const thumb = event.currentTarget;
    thumb.setPointerCapture?.(event.pointerId);
    range.current = thumb.parentElement!.getBoundingClientRect().width - thumb.offsetWidth - 8;
    start.current = event.clientX - px;
    setDragging(true);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    if (dragging) setPx(Math.max(0, Math.min(range.current, event.clientX - start.current)));
  };
  const up = () => {
    if (!dragging) return;
    setDragging(false);
    if (px >= range.current * 0.9) onApprove();
    else setPx(0);
  };
  const key = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onApprove();
  };

  return (
    <div className="slide">
      <div className="fill" style={{ width: `${px + 56}px`, transition }} />
      <div className="lbl" style={{ opacity: Math.max(0, 1 - px / 120) }}>
        Slide to approve
      </div>
      <button
        type="button"
        className="thumb"
        style={{ transform: `translateX(${px}px)`, transition }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        aria-label={label}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 10h10M11 6l4 4-4 4" />
        </svg>
      </button>
    </div>
  );
}

/** A state with a heading, a line of explanation and the way back. */
function Closed({ badge, title, body, note }: { badge?: string; title: string; body: string; note?: string }) {
  return (
    <div className="scr" style={{ flex: "1", display: "flex", flexDirection: "column" }}>
      {badge && (
        <div style={{ marginTop: "56px" }}>
          <span className="badge b-bad">
            <span className="dot" />
            {badge}
          </span>
        </div>
      )}
      <h1
        style={{
          marginTop: badge ? "16px" : "56px",
          fontSize: "30px",
          lineHeight: "34px",
          fontWeight: "500",
          letterSpacing: "-.03em",
          color: "var(--ink2)",
        }}
      >
        {title}
      </h1>
      <p style={{ marginTop: "10px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>{body}</p>
      {note && (
        <div style={{ marginTop: "20px", background: "var(--surf)", borderRadius: "16px", padding: "14px 16px" }}>
          <p style={{ fontSize: "14px", lineHeight: "21px", color: "var(--ink)" }}>{note}</p>
        </div>
      )}
      <div style={{ marginTop: "auto", paddingTop: "28px" }}>
        <a className="btn btn-p" href="/app">
          Back to Arche
        </a>
      </div>
    </div>
  );
}

export default function ApproveLink({ id }: { id?: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(id ? null : SAMPLE);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [wallet, setWallet] = useState<string | null>(null);
  /** The request is on a passkey account this browser is not signed in to yet. */
  const [signInNeeded, setSignInNeeded] = useState(false);
  /** Whether this visit made the decision, which is not the same as reopening it. */
  const [mine, setMine] = useState(false);

  /** False if it is worth asking again. */
  const load = useCallback(async () => {
    if (!id) return true;
    try {
      const response = await fetch(`/api/requests/${encodeURIComponent(id)}`, { cache: "no-store" });
      const body = (await response.json()) as Loaded & { error?: string; passkeys?: boolean; signedIn?: boolean };
      if (response.ok) {
        setLoaded(body);
        setSignInNeeded(false);
        setProblem((shown) => (shown.endsWith("Trying again…") ? "" : shown));
      } else if (response.status === 404 && body.passkeys && !body.signedIn) {
        // It may be on someone's own account: signing in with their passkey finds it.
        setSignInNeeded(true);
        setProblem("");
      } else setProblem(body.error ?? "Could not load this request");
      return response.status < 500;
    } catch {
      setProblem("Could not reach Arche. Trying again…");
      return false;
    }
  }, [id]);

  useEffect(() => {
    let left = false;
    let retry: ReturnType<typeof setTimeout>;
    const open = async () => {
      const settled = await load();
      if (left) return;
      if (!settled) retry = setTimeout(open, 4_000);
    };
    setProblem("");
    void open();
    if (walletRemembered()) void connectWallet().then(setWallet, () => {});
    return () => {
      left = true;
      clearTimeout(retry);
    };
  }, [load]);

  const request = loaded?.request;
  // Someone signed in with a passkey approves with it, on any device that holds it.
  const signer = loaded?.accountKind === "passkey" ? "passkey" : (wallet ?? (loaded?.demo ? "demo" : null));

  const connect = () => connectWallet().then(setWallet, (error: Error) => setProblem(error.message));

  async function signIn() {
    setProblem("");
    setBusy(true);
    try {
      await signInWithPasskey();
      await load();
    } catch (error) {
      setProblem((error as Error).message);
    }
    setBusy(false);
  }

  async function decide(type: "approve-request" | "reject-request") {
    setProblem("");
    if (!id) {
      // The sample only shows what each step looks like.
      if (type === "reject-request") setLoaded({ ...SAMPLE, request: { ...SAMPLE.request, state: "rejected" } });
      else {
        setBusy(true);
        setTimeout(() => {
          setBusy(false);
          setMine(true);
          setLoaded({ ...SAMPLE, request: { ...SAMPLE.request, state: "approved", txHash: "c9d2…41ab" } });
        }, 1300);
      }
      return;
    }
    if (type === "approve-request") setBusy(true);
    try {
      await ownerAction(type, { id }, signer);
      setMine(true);
    } catch (error) {
      setProblem((error as Error).message);
    }
    await load();
    setBusy(false);
  }

  const paid = !!request?.txHash;
  const title = {
    marginTop: "28px",
    fontSize: "30px",
    lineHeight: "34px",
    fontWeight: "500",
    letterSpacing: "-.03em",
    color: "var(--ink2)",
  } as const;

  return (
    <>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Geist+Mono:wght@400;500&display=swap"
        precedence="default"
      />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div
        style={{
          width: "390px",
          minHeight: "844px",
          display: "flex",
          flexDirection: "column",
          background: "#fff",
          padding: "20px 24px 28px",
          maxWidth: "100%",
          margin: "0 auto",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: "36px" }}>
          <p
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              font: "500 18px/22px Inter,sans-serif",
              letterSpacing: "-.03em",
              color: "var(--ink2)",
            }}
          >
            <Mark />
            arche
          </p>
          <span className="badge b-warn">{id ? "One-time link" : "Sample link"}</span>
        </div>

        {problem && (
          <p role="alert" style={{ marginTop: "16px", color: "#B42318" }}>
            {problem}
          </p>
        )}

        {busy && (
          <div
            className="scr"
            style={{
              flex: "1",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              gap: "16px",
            }}
          >
            <span className="spin" style={{ width: "28px", height: "28px" }} />
            <h1
              style={{ fontSize: "22px", lineHeight: "28px", fontWeight: "500", letterSpacing: "-.02em", color: "var(--ink2)" }}
            >
              {signer === "passkey" ? "Confirm with your device" : wallet ? "Confirm in your wallet" : "Signing your approval"}
            </h1>
            <p style={{ fontSize: "15px", lineHeight: "22px", color: "var(--sub)", maxWidth: "280px" }}>
              Adding a one-off rule for {request?.service} on your account.
            </p>
          </div>
        )}

        {!busy && !request && !problem && !signInNeeded && (
          <div className="scr" role="status" aria-live="polite" aria-label="Opening your request">
            <style
              dangerouslySetInnerHTML={{
                __html:
                  ".skel{display:block;border-radius:10px;background:linear-gradient(90deg,#DFE5DC 25%,#EEF2EB 50%,#DFE5DC 75%);background-size:200% 100%;animation:skel 1.4s ease-in-out infinite}@keyframes skel{from{background-position:200% 0}to{background-position:-200% 0}}@media(prefers-reduced-motion:reduce){.skel{animation:none}}",
              }}
            />
            <h1 style={title}>Opening your request</h1>
            <p style={{ marginTop: "8px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
              Checking it against your account on Stellar. This takes a few seconds.
            </p>
            <div aria-hidden="true" style={{ marginTop: "28px", background: "var(--surf)", borderRadius: "20px", padding: "8px 20px" }}>
              {[56, 44, 52, 40].map((width, index) => (
                <div
                  key={index}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", padding: "16px 0", borderTop: index ? "1px solid var(--line)" : "0" }}
                >
                  <span className="skel" style={{ width: "72px", height: "14px" }} />
                  <span className="skel" style={{ width: `${width}%`, height: "14px" }} />
                </div>
              ))}
            </div>
            <span className="skel" aria-hidden="true" style={{ marginTop: "28px", height: "60px", borderRadius: "999px" }} />
          </div>
        )}

        {!busy && !request && signInNeeded && (
          <div className="scr" style={{ flex: "1", display: "flex", flexDirection: "column" }}>
            <h1 style={{ marginTop: "56px", fontSize: "30px", lineHeight: "34px", fontWeight: "500", letterSpacing: "-.03em", color: "var(--ink2)" }}>
              Sign in to see this request
            </h1>
            <p style={{ marginTop: "10px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
              It is on your Arche account. Use your passkey (your fingerprint, face or device PIN) to open it.
            </p>
            <div style={{ marginTop: "auto", paddingTop: "28px" }}>
              <button type="button" className="btn btn-p" onClick={() => void signIn()}>
                Sign in with a passkey
              </button>
            </div>
          </div>
        )}

        {!busy && request?.state === "pending" && (
          <div className="scr" style={{ flex: "1", display: "flex", flexDirection: "column" }}>
            <h1 style={{ ...title, textWrap: "balance" }}>
              {request.agentName} wants to pay {request.service} <span className="num">{money(request.amount)}</span>
            </h1>
            <p style={{ marginTop: "10px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
              It stopped because the payment is outside the limits you set. Only you can let it through.
            </p>
            <div style={{ marginTop: "24px", background: "var(--surf)", borderRadius: "20px", padding: "6px 18px 8px" }}>
              <div className="kv" style={{ borderTop: "0" }}>
                <span>Buying</span>
                <span>{request.buying}</span>
              </div>
              <div className="kv">
                <span>Service</span>
                <span>
                  {request.service} · {request.trust === "unknown" ? "unrecognized" : request.trust}
                </span>
              </div>
              <div className="kv">
                <span>Mandate</span>
                <span>{request.mandateName}</span>
              </div>
              <div className="kv">
                <span>Per-payment max</span>
                <span className="num">{money(request.maxPayment)}</span>
              </div>
              <div className="kv">
                <span>Why it stopped</span>
                <span>{request.reason}</span>
              </div>
            </div>
            <div style={{ marginTop: "16px", background: "var(--s50)", borderRadius: "16px", padding: "14px 16px" }}>
              <p style={{ fontSize: "13px", lineHeight: "18px", fontWeight: "500", color: "var(--s800)" }}>If you approve</p>
              <p style={{ marginTop: "4px", fontSize: "14px", lineHeight: "21px", color: "var(--ink)" }}>
                Arche adds a one-off rule: {request.service} only, exactly <span className="num">{money(request.amount)}</span>,
                once, for 15 minutes. Then this link is used up.
              </p>
            </div>
            <div style={{ marginTop: "auto", paddingTop: "28px" }}>
              {signer ? (
                <Slide
                  label={`Approve ${money(request.amount)} to ${request.service}. Slide right or press Enter.`}
                  onApprove={() => void decide("approve-request")}
                />
              ) : (
                <button type="button" className="btn btn-p" onClick={() => void connect()}>
                  Connect your wallet to approve
                </button>
              )}
              <button
                type="button"
                className="btn btn-g"
                style={{ marginTop: "8px" }}
                onClick={() => void decide("reject-request")}
              >
                Reject
              </button>
            </div>
          </div>
        )}

        {!busy && request?.state === "approved" && mine && (
          <div style={{ flex: "1", display: "flex", flexDirection: "column" }}>
            <div
              style={{ marginTop: "56px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}
            >
              <div className="medal">
                <svg
                  width="34"
                  height="34"
                  viewBox="0 0 34 34"
                  fill="none"
                  stroke="#2E402C"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path className="tick" d="M8 17.500l6.500 6.500L26 11" />
                </svg>
              </div>
              <h1 className="scr" style={{ ...title, marginTop: "24px" }}>
                Approved once
              </h1>
              <p
                className="scr"
                style={{ marginTop: "10px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)", maxWidth: "300px" }}
              >
                {paid ? `${request.agentName} paid ${request.service} ` : `${request.agentName} can now pay ${request.service} `}
                <span className="num">{money(request.amount)}</span>, once. This link is now used.
              </p>
            </div>
            <div
              className="scr"
              style={{ marginTop: "28px", background: "var(--surf)", borderRadius: "20px", padding: "6px 18px 8px" }}
            >
              <div className="kv" style={{ borderTop: "0" }}>
                <span>{paid ? "Paid" : "Approved"}</span>
                <span className="num">{money(request.amount)}</span>
              </div>
              <div className="kv">
                <span>Mandate</span>
                <span>One-off: {request.service}</span>
              </div>
              {paid && (
                <div className="kv">
                  <span>Transaction</span>
                  <span className="mono" style={{ fontSize: "13px" }}>
                    {id ? (
                      <a
                        href={`https://stellar.expert/explorer/testnet/tx/${request.txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ textDecoration: "underline" }}
                      >
                        {request.txHash!.slice(0, 4)}…{request.txHash!.slice(-4)}
                      </a>
                    ) : (
                      request.txHash
                    )}
                  </span>
                </div>
              )}
            </div>
            <div style={{ marginTop: "auto", paddingTop: "28px", display: "flex", flexDirection: "column", gap: "8px" }}>
              <a className="btn btn-p" href="/app">
                Back to Arche
              </a>
              <button type="button" className="btn btn-g" onClick={() => setMine(false)}>
                Open the link again
              </button>
            </div>
          </div>
        )}

        {!busy && (request?.state === "approved" || request?.state === "approving") && !mine && (
          <Closed
            badge="Link already used"
            title="This link no longer works"
            body={`Approval links work exactly once, so a copied or replayed link cannot spend anything. ${paid ? `The ${money(request.amount)} payment already went through.` : "It has already been approved."}`}
            note={`If ${request.agentName} needs more, it will send you a new request.`}
          />
        )}
        {!busy && request?.state === "rejected" && (
          <Closed title="Rejected" body={`${request.agentName} was told no. Nothing was paid and your mandate is unchanged.`} />
        )}
        {!busy && request?.state === "expired" && (
          <Closed
            badge="Link expired"
            title="This link no longer works"
            body="Nobody answered within 15 minutes. Nothing was paid."
            note={`If ${request.agentName} still needs it, it will send you a new request.`}
          />
        )}
      </div>
    </>
  );
}
