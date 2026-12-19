// The design's markup for this part of the app.
import { Fragment } from "react";
import type { View } from "../view";

export function CommandPalette({ v }: { v: View }) {
  return (
    <>
      <div className="scrim cmdk" style={{ alignItems: "flex-start", paddingTop: "12vh" }} onClick={v.closeCmd}>
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-label="Quick actions"
          style={{ width: "min(560px,100%)", padding: "8px" }}
          onClick={v.stop}
        >
          <label htmlFor="cq" style={{ position: "absolute", left: "-9999px" }}>
            Search actions
          </label>
          <input
            id="cq"
            className="inp"
            style={{ border: "0", height: "48px", fontSize: "16px", borderBottom: "1px solid var(--line)", borderRadius: "0" }}
            placeholder="Type to jump or act"
            value={v.cmdQ}
            onChange={v.setCmdQ}
            onKeyDown={v.cmdKey}
          />
          <div style={{ padding: "8px 0 4px", maxHeight: "340px", overflow: "auto" }}>
            {v.cmdItems.map((i, index) => (
              <Fragment key={i.id ?? index}>
                <button type="button" className={i.cls} onClick={i.pick} onMouseEnter={i.hover}>
                  <span>
                    <span className="sc-interp">{i.label}</span>
                  </span>
                  <span className="kbd">
                    <span className="sc-interp">{i.hint}</span>
                  </span>
                </button>
              </Fragment>
            ))}
            {v.cmdNone && (
              <>
                <p style={{ padding: "20px 12px", color: "var(--sub)" }}>Nothing matches.</p>
              </>
            )}
          </div>
          <p style={{ padding: "8px 12px 6px", fontSize: "12px", color: "var(--sub)" }}>
            Arrow keys to move, Enter to run, Esc to close.
          </p>
        </div>
      </div>
    </>
  );
}
