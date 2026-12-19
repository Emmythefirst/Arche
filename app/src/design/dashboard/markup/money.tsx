// Money: get test money, show the account's address, and send USDC out. Cards for the ways in, one form for the way out.
import type { ReactNode } from "react";
import type { View } from "../view";

const icon = (children: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export function Money({ v }: { v: View }) {
  return (
    <div className="page money">
      <h1>Add money &amp; send out</h1>
      <p className="lead">
        Your account holds <strong>{v.balanceT}</strong> of test USDC. Only you can send money out; an agent can only spend inside a mandate.
      </p>

      <h2 className="sec">Add money</h2>
      <p className="sec-s">It arrives in your balance as USDC on the Stellar testnet.</p>
      <div className="tiles">
        {v.testMoney && (
          <button type="button" className="tile" disabled={v.gettingMoney} onClick={v.getTestMoney}>
            <span className="tile-top">
              <span className="sic">{icon(<path d="M10 3v14M4 9l6 6 6-6" />)}</span>
              <span className="tile-go" aria-hidden="true">{icon(<path d="m8 5 5 5-5 5" />)}</span>
            </span>
            <span>
              <span className="tile-t">{v.gettingMoney ? "Getting test money…" : "Get test money"}</span>
              <span className="tile-d">A little testnet USDC from us, once a day.</span>
            </span>
          </button>
        )}
        <div className="tile">
          <span className="tile-top">
            <span className="sic">{icon(<path d="M3 6.500h14v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8ZM3 6.500l10-3v3M13.500 11h.01" />)}</span>
            <span className="tile-who">
              <span>{v.accountTitle}</span>
              <span className="mono">{v.accountKey}</span>
            </span>
          </span>
          <span>
            <span className="tile-t">Stellar wallet or exchange</span>
            <span className="tile-d">Send USDC on Stellar to your address. A wallet that can pay a contract address (one that starts with C) can do it.</span>
            <span className="tile-b">
              <button type="button" className="btn btn-s" onClick={v.copyAddress} aria-label="Copy the account address">
                Copy address
              </button>
              <button type="button" className="btn btn-p" onClick={v.openReceive}>
                Show QR
              </button>
            </span>
          </span>
        </div>
      </div>

      <h2 className="sec">Send out</h2>
      <p className="sec-s">To any Stellar address. A wallet address (it starts with G) must be set up to hold USDC.</p>
      <div className="card sendcard">
        <input
          className="inp mono"
          placeholder="Address, G… or C…"
          value={v.sendTo}
          onChange={v.setSendTo}
          spellCheck={false}
          autoComplete="off"
          aria-label="Address to send to"
        />
        <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
          <input
            className="inp num"
            style={{ flex: "1", minWidth: "0" }}
            placeholder="Amount in dollars"
            inputMode="decimal"
            value={v.sendAmount}
            onChange={v.setSendAmount}
            aria-label="Amount to send"
          />
          <button type="button" className="btn btn-s" style={{ height: "44px" }} onClick={v.sendAll}>
            All of it
          </button>
        </div>
        {v.sendProblem && (
          <p role="status" style={{ marginTop: "10px", fontSize: "13px", color: "#B42318" }}>
            {v.sendProblem}
          </p>
        )}
        {!v.confirmSend ? (
          <button type="button" className="btn btn-p btn-xl" style={{ marginTop: "14px", width: "100%" }} disabled={!v.canSend} onClick={v.askSend}>
            Review and send
          </button>
        ) : (
          <div className="scr sendconfirm">
            <p>{v.confirmSendText}</p>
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
        <>
          <h2 className="sec">Sent out</h2>
          <div className="card slist">
            {v.sends.map((sent) => (
              <div key={sent.id} className="srow">
                <span className="sic">{icon(<path d="M17 3 9 11M17 3l-5 14-3-6-6-3 14-5Z" />)}</span>
                <span className="srow-t">
                  <span className="srow-a num">
                    {sent.amountT} <span style={{ color: "var(--sub)" }}>to</span> <span className="mono" style={{ fontSize: "13px" }}>{sent.to}</span>
                  </span>
                  <span className="srow-b">{sent.at}</span>
                </span>
                <a className="btn btn-g" href={sent.link} target="_blank" rel="noreferrer">
                  View
                </a>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
