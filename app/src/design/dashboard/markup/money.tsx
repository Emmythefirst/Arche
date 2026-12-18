// The Money screen: how to add money to the account, and how to send it out. Not in the design; drawn with its styles.
import type { View } from "../view";
import { Qr } from "./qr";

export function Money({ v }: { v: View }) {
  return (
    <div className="page">
      <h1 style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}>Money</h1>
      <p style={{ marginTop: "6px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
        Add money to your account, or send it out. Only you can send money out; an agent can only spend inside a mandate.
      </p>

      <div style={{ marginTop: "24px", display: "flex", flexDirection: "column", gap: "16px", maxWidth: "680px" }}>
        <div className="card" style={{ padding: "22px 24px" }}>
          <p style={{ fontSize: "13px", color: "var(--sub)" }}>Your account holds</p>
          <p className="num" style={{ marginTop: "2px", fontSize: "36px", lineHeight: "40px", fontWeight: "500", letterSpacing: "-.03em", color: "var(--ink2)" }}>
            {v.balanceT}
          </p>
          <p style={{ fontSize: "13px", color: "var(--sub)" }}>Test USDC on Stellar. Nothing here is real money.</p>
        </div>

        <div className="card" style={{ padding: "24px" }}>
          <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>Add money</h3>
          <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: "21px", color: "var(--sub)" }}>
            Send USDC on the Stellar testnet to your account’s address. A wallet that can pay a contract address (one that starts with C)
            can do it, and it arrives within a few seconds.
          </p>
          <div style={{ marginTop: "14px", display: "flex", gap: "16px", alignItems: "flex-start", flexWrap: "wrap" }}>
            <Qr text={v.moneyAddress} label="QR code of the account address" />
            <div style={{ flex: "1", minWidth: "240px", display: "flex", flexDirection: "column", gap: "8px" }}>
              <code
                className="mono"
                style={{ fontSize: "12px", lineHeight: "18px", background: "var(--s50)", color: "var(--s800)", borderRadius: "10px", padding: "9px 12px", overflowWrap: "anywhere" }}
              >
                {v.moneyAddress}
              </code>
              <div>
                <button type="button" className="btn btn-s" onClick={v.copyAddress} aria-label="Copy the account address">
                  Copy
                </button>
              </div>
              <p style={{ fontSize: "13px", lineHeight: "19px", color: "var(--sub)" }}>
                Scan it from a wallet app, or copy it. It is the same address either way.
              </p>
            </div>
          </div>
          {v.testMoney && (
            <div style={{ marginTop: "16px", paddingTop: "14px", borderTop: "1px solid var(--line)", display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center", justifyContent: "space-between" }}>
              <p style={{ fontSize: "14px", lineHeight: "20px", color: "var(--sub)", maxWidth: "380px" }}>
                No testnet USDC of your own? Get a little from us. Once a day.
              </p>
              <button type="button" className="btn btn-s" disabled={v.gettingMoney} onClick={v.getTestMoney}>
                Get test money
              </button>
            </div>
          )}
        </div>

        <div className="card" style={{ padding: "24px" }}>
          <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>Send money out</h3>
          <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: "21px", color: "var(--sub)" }}>
            To any Stellar address. A wallet address (it starts with G) must be set up to hold USDC.
          </p>
          <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <input
              className="inp mono"
              placeholder="Address, G… or C…"
              value={v.sendTo}
              onChange={v.setSendTo}
              spellCheck={false}
              autoComplete="off"
              aria-label="Address to send to"
            />
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                className="inp num"
                style={{ flex: "1", minWidth: "0" }}
                placeholder="Amount in dollars"
                inputMode="decimal"
                value={v.sendAmount}
                onChange={v.setSendAmount}
                aria-label="Amount to send"
              />
              <button type="button" className="btn btn-s" onClick={v.sendAll}>
                All of it
              </button>
            </div>
          </div>
          {v.sendProblem && (
            <p role="status" style={{ marginTop: "10px", fontSize: "13px", color: "#B42318" }}>
              {v.sendProblem}
            </p>
          )}
          {!v.confirmSend ? (
            <button type="button" className="btn btn-p" style={{ marginTop: "14px" }} disabled={!v.canSend} onClick={v.askSend}>
              Review and send
            </button>
          ) : (
            <div className="scr" style={{ marginTop: "14px", background: "var(--surf)", borderRadius: "12px", padding: "14px 16px" }}>
              <p style={{ fontSize: "14px", lineHeight: "20px", color: "var(--ink2)" }}>{v.confirmSendText}</p>
              <div style={{ marginTop: "12px", display: "flex", gap: "8px" }}>
                <button type="button" className="btn btn-p" disabled={v.sendingMoney} onClick={v.sendGo}>
                  {v.sendingMoney ? "Sending…" : "Confirm and send"}
                </button>
                <button type="button" className="btn btn-s" disabled={v.sendingMoney} onClick={v.cancelSend}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {v.sends.length > 0 && (
          <div className="card" style={{ padding: "8px 24px 12px" }}>
            <h3 style={{ padding: "14px 0 4px", fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>Sent out</h3>
            {v.sends.map((sent) => (
              <div key={sent.id} style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center", padding: "12px 0", borderTop: "1px solid var(--line)" }}>
                <div style={{ minWidth: "0" }}>
                  <p className="num" style={{ fontSize: "15px", fontWeight: "500", color: "var(--ink2)" }}>
                    {sent.amountT} <span style={{ fontWeight: "400", color: "var(--sub)" }}>to</span> <span className="mono" style={{ fontSize: "13px" }}>{sent.to}</span>
                  </p>
                  <p style={{ fontSize: "13px", color: "var(--sub)" }}>{sent.at}</p>
                </div>
                <a className="btn btn-g" href={sent.link} target="_blank" rel="noreferrer">
                  View
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
