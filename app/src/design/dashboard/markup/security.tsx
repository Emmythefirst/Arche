// The Security screen: the passkeys that own a passkey account. Not in the design; drawn with its styles.
import type { View } from "../view";

export function Security({ v }: { v: View }) {
  return (
    <div className="page">
      <p className="eyebrow">Security</p>
      <h1 style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}>
        Who can sign for you
      </h1>
      <p style={{ marginTop: "6px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
        Who can act as an owner of this account: passkeys, and Stellar wallets you add.
      </p>

      {!v.showSecurity ? (
        <div className="card" style={{ marginTop: "24px", maxWidth: "620px" }}>
          <p style={{ fontSize: "15px", lineHeight: "22px", color: "var(--ink)" }}>
            This account is signed by a Stellar wallet, so its keys are kept in that wallet. Passkeys appear here for accounts made with
            one.
          </p>
        </div>
      ) : (
        <div style={{ marginTop: "24px", display: "flex", flexDirection: "column", gap: "16px", maxWidth: "680px" }}>
          {v.onlyOneKey && (
            <p
              role="status"
              style={{ fontSize: "14px", lineHeight: "21px", color: "#8A4B00", background: "#FFF1D6", borderRadius: "12px", padding: "12px 14px" }}
            >
              You have only one owner. If you lose the device your passkey is on, and it is not synced to another, you lose this
              account. Add a backup below.
            </p>
          )}

          <div className="card slist">
            {v.signers.map((signer) => (
              <div key={signer.id} className="srow">
                <span className="sic">
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="7" cy="10" r="3" />
                    <path d="M10 10h7M14 10v3" />
                  </svg>
                </span>
                <span className="srow-t">
                  <span className="srow-a" style={{ overflowWrap: "anywhere" }}>
                    {signer.label}
                    {signer.current && (
                      <span className="badge b-ok" style={{ marginLeft: "8px" }}>
                        Signed in with this
                      </span>
                    )}
                  </span>
                  <span className="srow-b">
                    {signer.kind} · added {signer.added}
                  </span>
                </span>
                {signer.canRemove && (
                  <button type="button" className="btn btn-do" onClick={signer.remove} aria-label={`Remove ${signer.label}`}>
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="card" style={{ padding: "24px" }}>
            <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>Add a backup passkey</h3>
            <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: "21px", color: "var(--sub)" }}>
              Make a second passkey on a phone, a security key or another computer. It becomes a full owner of the account, so keep it
              somewhere safe. If you lose one, the other can still sign in, and can remove the lost one here.
            </p>
            <div style={{ marginTop: "14px", display: "flex", gap: "8px" }}>
              <input
                className="inp"
                style={{ flex: "1", minWidth: "0" }}
                placeholder="A name, for example My phone"
                maxLength={30}
                value={v.backupLabel}
                onChange={v.setBackupLabel}
                aria-label="Name of the backup passkey"
              />
              <button type="button" className="btn btn-p" disabled={v.passkeyBusy} onClick={v.addBackup}>
                Add a backup passkey
              </button>
            </div>
            <div style={{ marginTop: "18px", paddingTop: "16px", borderTop: "1px solid var(--line)" }}>
              <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>Or add a Stellar wallet</h3>
              <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: "21px", color: "var(--sub)" }}>
                Use a wallet such as Varial as another owner, set to Test Net. It signs its own transactions, so it pays its own small
                network fee, and it can sign in here without any passkey.
              </p>
              <button type="button" className="btn btn-s" style={{ marginTop: "12px" }} disabled={v.passkeyBusy} onClick={v.addWallet}>
                Add my Stellar wallet
              </button>
            </div>
            {v.signerProblem && (
              <p role="alert" style={{ marginTop: "10px", fontSize: "13px", color: "#B42318" }}>
                {v.signerProblem}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
