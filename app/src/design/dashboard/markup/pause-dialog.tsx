// The design's markup for this part of the app.
import type { View } from "../view";

export function PauseDialog({ v }: { v: View }) {
  return (
    <>
      <div className="scrim" onClick={v.cancelPause}>
        <div
          className="modal"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="pt"
          style={{ width: "min(480px,100%)", padding: "24px" }}
          onClick={v.stop}
        >
          <h2
            id="pt"
            style={{ fontSize: "20px", lineHeight: "26px", fontWeight: "500", letterSpacing: "-.015em", color: "var(--ink2)" }}
          >
            Pause all spending?
          </h2>
          <p style={{ marginTop: "8px", fontSize: "14px", lineHeight: "22px", color: "var(--sub)" }}>
            Every agent is stopped in one transaction. Nothing can be paid, whatever any assistant token says. Budgets and
            deadlines are kept, and you can resume from the banner.
          </p>
          <div style={{ marginTop: "20px", display: "flex", justifyContent: "flex-end", gap: "8px" }}>
            <button type="button" className="btn btn-s" onClick={v.cancelPause}>
              Cancel
            </button>
            <button type="button" className="btn btn-d" onClick={v.doPause}>
              Pause all spending
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
