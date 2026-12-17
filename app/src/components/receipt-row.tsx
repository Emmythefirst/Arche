import type { Receipt } from "@arche/backend/receipts";
import { usdc } from "@/lib/format";

const HEADINGS = { paid: "Paid", blocked: "Blocked", failed: "Failed", unconfirmed: "Unconfirmed" } as const;

export function ReceiptRow({ receipt }: { receipt: Receipt }) {
  const time = new Date(receipt.at).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });

  return (
    <li className={`receipt ${receipt.status}`}>
      <div className="row">
        <span className="who">
          {receipt.merchant.trust === "unknown" ? "Unrecognized seller" : receipt.merchant.name}
          {receipt.merchant.trust === "new" && <span className="quiet"> new</span>}
        </span>
        <span className="amount">{receipt.amount === null ? "" : usdc(receipt.amount)}</span>
      </div>
      {/* The row above gives who and how much; these give what, under what and why. */}
      {receipt.purpose && <p>Seller’s description: “{receipt.purpose}”</p>}
      <p>
        {receipt.mandate.approved ? "Approved once, for " : "Under "}
        {receipt.mandate.name ?? `rule ${receipt.mandate.ruleId}`}
      </p>
      {receipt.reason && <p className="why">Why: {receipt.reason}.</p>}
      <p className="quiet">
        <b className="state">{HEADINGS[receipt.status]}</b> {time} UTC
        {receipt.txHash && (
          <>
            {" "}
            <a href={`https://stellar.expert/explorer/testnet/tx/${receipt.txHash}`} target="_blank" rel="noreferrer">
              View on testnet
            </a>
          </>
        )}
      </p>
    </li>
  );
}
