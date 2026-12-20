"use client";

/**
 * What someone sees the first time they open the app with nobody signed in. The
 * design has no such screen; it uses the app's own styles and the landing page's
 * words. Nothing in the app is open without an account: a passkey is the way in,
 * and a Stellar wallet is there for those who prefer one.
 */
import { isMember } from "@/lib/member";
import { passkeysSupported } from "@/lib/passkey";

export interface WelcomeProps {
  /** Whether this server can make passkey accounts. */
  passkeys: boolean;
  busy: boolean;
  problem: string;
  create: () => void;
  signIn: () => void;
  wallet: () => void;
}

export function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 26 26" fill="none" aria-hidden="true">
      <rect width="26" height="26" rx="8" fill="#445941" />
      <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.200" strokeLinecap="round" />
      <circle cx="13" cy="13" r="1.800" fill="#EBFDE8" />
    </svg>
  );
}

const STEPS = [
  ["Make your account", "With your fingerprint, face or device PIN. There is no wallet to install and no key to keep."],
  ["Give an agent a task", "A budget, a most-per-payment and a deadline. Connect an assistant such as Claude or ChatGPT, or set one up yourself."],
  ["Read what it did", "The limits are enforced on Stellar, not by us. Every payment and every refusal is explained in plain words."],
] as const;

export function Welcome({ passkeys, busy, problem, create, signIn, wallet }: WelcomeProps) {
  const supported = passkeys && passkeysSupported();
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        padding: "48px 24px",
        background: "var(--surf)",
      }}
    >
      <div style={{ width: "100%", maxWidth: "480px", display: "flex", flexDirection: "column" }}>
        <p
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            font: "500 20px/24px Inter,sans-serif",
            letterSpacing: "-.03em",
            color: "var(--ink2)",
          }}
        >
          <Mark />
          arche
        </p>

        <h1
          style={{
            marginTop: "56px",
            fontSize: "clamp(36px,8vw,48px)",
            lineHeight: "1.02",
            fontWeight: "500",
            letterSpacing: "-.04em",
            color: "var(--ink2)",
            textWrap: "balance",
          }}
        >
          Money authorized for a purpose.
        </h1>
        <p style={{ marginTop: "16px", fontSize: "18px", lineHeight: "28px", color: "var(--sub)", textWrap: "pretty" }}>
          Give an AI agent a budget for one task. It can spend that and nothing more.
        </p>

        <ol style={{ margin: "32px 0 0", padding: "0", listStyle: "none", display: "flex", flexDirection: "column", gap: "18px" }}>
          {STEPS.map(([title, body], index) => (
            <li key={title} style={{ display: "flex", gap: "14px" }}>
              <span
                className="num"
                style={{
                  flex: "none",
                  width: "26px",
                  height: "26px",
                  borderRadius: "50%",
                  background: "var(--s100)",
                  color: "var(--s800)",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "13px",
                  fontWeight: "500",
                }}
              >
                {index + 1}
              </span>
              <span>
                <span style={{ display: "block", fontSize: "16px", fontWeight: "500", color: "var(--ink2)" }}>{title}</span>
                <span style={{ display: "block", marginTop: "2px", fontSize: "15px", lineHeight: "22px", color: "var(--sub)" }}>{body}</span>
              </span>
            </li>
          ))}
        </ol>

        <div style={{ marginTop: "36px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {supported ? (
            <>
              {/* Someone who has been here is offered their way back first, so they do not make a second account. */}
              {(isMember() ? (["signin", "create"] as const) : (["create", "signin"] as const)).map((how, index) => (
                <button
                  key={how}
                  type="button"
                  className={index === 0 ? "btn btn-p" : "btn btn-s"}
                  style={{ height: "52px", fontSize: "16px", borderRadius: "14px" }}
                  disabled={busy}
                  onClick={how === "create" ? create : signIn}
                >
                  {how === "create" ? (index === 0 ? "Create your account" : "Create a new account") : index === 0 ? "Sign in with your passkey" : "I already have one: sign in"}
                </button>
              ))}
            </>
          ) : (
            <p style={{ fontSize: "15px", lineHeight: "22px", color: "#8A4B00", background: "#FFF1D6", borderRadius: "12px", padding: "12px 14px" }}>
              {passkeys
                ? "This browser cannot make passkeys. Try a current version of Chrome, Safari, Edge or Firefox, or use a Stellar wallet."
                : "Accounts with a passkey are not switched on here. Use a Stellar wallet."}
            </p>
          )}
          {busy && (
            <p role="status" style={{ textAlign: "center", fontSize: "14px", color: "var(--sub)" }}>
              Waiting for you to confirm…
            </p>
          )}
          {problem && (
            <p role="alert" style={{ fontSize: "14px", lineHeight: "20px", color: "#B42318", textAlign: "center" }}>
              {problem}
            </p>
          )}
        </div>

        <p style={{ marginTop: "20px", display: "flex", justifyContent: "center", gap: "20px", fontSize: "14px" }}>
          <button type="button" onClick={wallet} style={{ border: "0", background: "none", padding: "0", color: "var(--s700)", textDecoration: "underline" }}>
            I use a Stellar wallet
          </button>
        </p>

        <p style={{ marginTop: "auto", paddingTop: "40px", fontSize: "13px", lineHeight: "18px", color: "var(--sub)" }}>
          Testnet only. A new account starts with a little test money, and nothing here is real money.
        </p>
      </div>
    </main>
  );
}

/** Shown while the page finds out who is asking, so nothing of the app flashes first. */
export function Loading({ message = "" }: { message?: string }) {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--surf)" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
        <Mark />
        {message && <p style={{ fontSize: "14px", color: "var(--sub)" }}>{message}</p>}
      </div>
    </main>
  );
}
