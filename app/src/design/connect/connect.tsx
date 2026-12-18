"use client";

/**
 * Where the owner lets an assistant in, or does not. The design has no such
 * screen, so this one is drawn with the approval link's styles.
 */
import { useEffect, useState } from "react";
import type { Consent } from "@/lib/snapshot";
import { createAccountWithPasskey, signInWithPasskey } from "@/lib/passkey";
import { connectWallet } from "@/lib/wallet";
import { css } from "../approve/styles";

const short = (key: string) => `${key.slice(0, 4)}…${key.slice(-4)}`;

export default function Connect() {
  const [consent, setConsent] = useState<Consent | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    void (async () => {
      const response = await fetch(`/api/oauth${window.location.search}`, { cache: "no-store" });
      const body = (await response.json()) as Consent & { error?: string };
      if (response.ok) setConsent(body);
      else setProblem(body.error ?? "This connection request cannot be read");
    })();
  }, []);

  async function send(decision: "allow" | "deny", proof: Record<string, string> = {}) {
    const response = await fetch("/api/oauth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: window.location.search.slice(1), decision, ...proof }),
    });
    const body = (await response.json()) as { redirect?: string; error?: string };
    if (!body.redirect) throw new Error(body.error ?? "Something went wrong");
    window.location.assign(body.redirect);
  }

  /** Stays busy on success: the browser is on its way back to the assistant. */
  async function run(work: () => Promise<void>) {
    setProblem("");
    setBusy(true);
    try {
      await work();
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
    }
  }

  /** Signs in with a passkey, or makes an account with one, and then lets the assistant in. */
  const withPasskey = (how: "create" | "signin") =>
    run(async () => {
      setStatus(how === "create" ? "Creating your account… confirm with your device." : "Confirm with your device…");
      if (how === "create") await createAccountWithPasskey();
      else await signInWithPasskey();
      setStatus("Connecting…");
      await send("allow");
    });

  /** Connecting the wallet also signs it in as the owner, which is what lets this through. */
  const withWallet = () =>
    run(async () => {
      const address = await connectWallet();
      if (address !== consent!.owner) throw new Error("This wallet does not own the account");
      await send("allow");
    });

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
        <p
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            height: "36px",
            font: "500 18px/22px Inter,sans-serif",
            letterSpacing: "-.03em",
            color: "var(--ink2)",
          }}
        >
          <svg width="24" height="24" viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <rect width="26" height="26" rx="8" fill="#445941" />
            <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.200" strokeLinecap="round" />
            <circle cx="13" cy="13" r="1.800" fill="#EBFDE8" />
          </svg>
          arche
        </p>

        {problem && (
          <p role="alert" style={{ marginTop: "16px", color: "#B42318" }}>
            {problem}
          </p>
        )}
        {!consent && !problem && <p style={{ marginTop: "56px", color: "var(--sub)" }}>Reading the request…</p>}

        {consent && (
          <div className="scr" style={{ flex: "1", display: "flex", flexDirection: "column" }}>
            <h1
              style={{
                marginTop: "28px",
                fontSize: "30px",
                lineHeight: "34px",
                fontWeight: "500",
                letterSpacing: "-.03em",
                color: "var(--ink2)",
                textWrap: "balance",
                overflowWrap: "anywhere",
              }}
            >
              Connect {consent.clientName} to your account?
            </h1>
            <p style={{ marginTop: "10px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
              It gets its own key, which can only spend inside mandates you create for it.
            </p>
            <div style={{ marginTop: "24px", background: "var(--surf)", borderRadius: "20px", padding: "6px 18px 8px" }}>
              <div className="kv" style={{ borderTop: "0" }}>
                <span>Can</span>
                <span>Pay inside its mandates, ask you to approve, suggest mandates, read its receipts</span>
              </div>
              <div className="kv">
                <span>Cannot</span>
                <span>Use your key, change a limit or approve anything</span>
              </div>
              <div className="kv">
                <span>Account</span>
                <span className={consent.signedIn ? "mono" : ""}>
                  {consent.signedIn ? short(consent.account ?? consent.owner) : "Sign in to choose yours"}
                </span>
              </div>
              <div className="kv">
                <span>Returns to</span>
                <span className="mono" style={{ overflowWrap: "anywhere" }}>
                  {consent.returnsTo}
                </span>
              </div>
            </div>
            <div style={{ marginTop: "16px", background: "var(--s50)", borderRadius: "16px", padding: "14px 16px" }}>
              <p style={{ fontSize: "14px", lineHeight: "21px", color: "var(--ink)" }}>
                The name is what the program calls itself. Allow it only if you have just asked it to connect.
              </p>
            </div>
            <div style={{ marginTop: "auto", paddingTop: "28px", display: "flex", flexDirection: "column", gap: "8px" }}>
              {busy && status && (
                <p role="status" style={{ textAlign: "center", fontSize: "14px", color: "var(--sub)" }}>
                  {status}
                </p>
              )}
              {consent.signedIn ? (
                <button type="button" className="btn btn-p" disabled={busy} onClick={() => void run(() => send("allow"))}>
                  {consent.demo && consent.accountKind === "app" ? "Allow (demo mode signs)" : "Allow"}
                </button>
              ) : (
                <>
                  {consent.passkeys && (
                    <>
                      <button type="button" className="btn btn-p" disabled={busy} onClick={() => void withPasskey("signin")}>
                        Sign in with a passkey and allow
                      </button>
                      <button type="button" className="btn btn-s" disabled={busy} onClick={() => void withPasskey("create")}>
                        Create an account and allow
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className={consent.passkeys ? "btn btn-g" : "btn btn-p"}
                    disabled={busy}
                    onClick={() => void withWallet()}
                  >
                    Sign with a wallet and allow
                  </button>
                </>
              )}
              <button type="button" className="btn btn-g" disabled={busy} onClick={() => void run(() => send("deny"))}>
                Deny
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
