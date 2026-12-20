// A mandate an assistant proposed, waiting for the owner. Shown under Approvals and under Mandates, Drafts.
import type { View } from "../view";

export function DraftCard({ d }: { d: View["draftList"][number] }) {
  return (
    <div className="card">
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "12px" }}>
        <div>
          <span className="badge b-info">
            {"Draft from "}
            <span className="sc-interp">{d.agent}</span>
          </span>
          <p style={{ marginTop: "10px", fontSize: "18px", lineHeight: "24px", fontWeight: "500", letterSpacing: "-.015em", color: "var(--ink2)" }}>
            <span className="sc-interp">{d.name}</span>
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
          <button type="button" className="btn btn-s" onClick={d.reject}>
            Reject
          </button>
          <button type="button" className="btn btn-s" onClick={d.edit}>
            Edit
          </button>
          <button type="button" className="btn btn-p" onClick={d.approve}>
            Approve mandate
          </button>
        </div>
      </div>
      <p style={{ marginTop: "12px", fontSize: "14px", lineHeight: "22px", color: "var(--ink)", background: "var(--s50)", borderRadius: "12px", padding: "12px 14px" }}>
        <span className="sc-interp">{d.sentence}</span>
      </p>
    </div>
  );
}
