// The Receive window: the account's address as a QR code and as text, to copy or scan from a wallet.
import type { View } from "../view";
import { Qr } from "./qr";

export function Receive({ v }: { v: View }) {
  return (
    <div className="scrim" onMouseDown={v.closeReceive}>
      <div className="modal receive" role="dialog" aria-modal="true" aria-label="Receive money" onMouseDown={(event) => event.stopPropagation()}>
        <div className="receive-h">
          <h2>Receive</h2>
          <button type="button" className="round sm" onClick={v.closeReceive} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M5 5l10 10M15 5 5 15" />
            </svg>
          </button>
        </div>
        <p className="receive-p">Send USDC on the Stellar testnet to this account, or scan the code from a wallet app.</p>
        <div className="receive-q">
          <Qr text={v.moneyAddress} label="QR code of the account address" size={196} />
        </div>
        <button type="button" className="btn btn-p btn-xl" style={{ width: "100%" }} onClick={v.copyAddress}>
          Copy address
        </button>
        <p className="receive-a mono">{v.moneyAddress}</p>
        <p className="receive-n">
          A wallet that can pay a contract address (one that starts with C) can send to it. Testnet only: nothing here is real money.
        </p>
        {v.testMoney && (
          <button type="button" className="btn btn-s" style={{ width: "100%", marginTop: "10px" }} disabled={v.gettingMoney} onClick={v.getTestMoney}>
            Get test money
          </button>
        )}
      </div>
    </div>
  );
}
