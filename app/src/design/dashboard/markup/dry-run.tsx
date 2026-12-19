// The design's markup for this part of the app.
import { Fragment } from "react";
import type { View } from "../view";

export function DryRun({ v }: { v: View }) {
  return (
    <>
      <div className="page">
        <p className="eyebrow">Dry run</p>
        <h1 style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}>
          Test a payment first
        </h1>
        <p style={{ marginTop: "6px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
          Test a payment against a mandate. Nothing is sent and nothing is saved.
        </p>
        <div style={{ marginTop: "24px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" }}>
          <div
            className="card"
            style={{ flex: "2 1 340px", minWidth: "0", padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}
          >
            <div>
              <label htmlFor="dm" className="lab">
                Mandate
              </label>
              <select id="dm" className="inp" value={v.dryM} onChange={v.setDryM}>
                {v.dryMandates.map((o, index) => (
                  <Fragment key={o.id ?? index}>
                    <option value={o.id}>{o.name}</option>
                  </Fragment>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ds" className="lab">
                Service
              </label>
              <select id="ds" className="inp" value={v.dryS} onChange={v.setDryS}>
                {v.dryServices.map((o, index) => (
                  <Fragment key={o.id ?? index}>
                    <option value={o.id}>{o.name}</option>
                  </Fragment>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="da" className="lab">
                Amount in USD
              </label>
              <input
                id="da"
                className="inp num"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.05"
                value={v.dryAmt}
                onChange={v.setDryAmt}
              />
              <div style={{ marginTop: "10px", display: "flex", flexWrap: "wrap", gap: "8px" }}>
                <button type="button" className="chip" onClick={v.amt025}>
                  $0.25
                </button>
                <button type="button" className="chip" onClick={v.amt040}>
                  $0.40
                </button>
                <button type="button" className="chip" onClick={v.amt100}>
                  $1.00
                </button>
                <button type="button" className="chip" onClick={v.amt240}>
                  $2.40
                </button>
                <button type="button" className="chip" onClick={v.amt600}>
                  $6.00
                </button>
              </div>
            </div>
          </div>
          <div className="card" style={{ flex: "3 1 420px", minWidth: "0", padding: "24px" }} aria-live="polite">
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "flex-start" }}>
              <div>
                <p style={{ fontSize: "13px", color: "var(--sub)" }}>
                  <span className="sc-interp">{v.dry.who}</span>
                  {" pays "}
                  <span className="sc-interp">{v.dry.svc}</span>
                </p>
                <p
                  className="num"
                  style={{
                    fontSize: "36px",
                    lineHeight: "40px",
                    fontWeight: "500",
                    letterSpacing: "-.03em",
                    color: "var(--ink2)",
                  }}
                >
                  <span className="sc-interp">{v.dry.amtT}</span>
                </p>
              </div>
              <span className={v.dry.badgeCls}>
                <span className="dot" />
                <span className="sc-interp">{v.dry.verdict}</span>
              </span>
            </div>
            <div style={{ marginTop: "18px", borderTop: "1px solid var(--line)" }}>
              {v.dry.rules.map((r, index) => (
                <Fragment key={r.id ?? index}>
                  <div
                    style={{
                      display: "flex",
                      gap: "10px",
                      padding: "12px 0",
                      borderBottom: "1px solid var(--line)",
                      fontSize: "14px",
                      lineHeight: "20px",
                      color: r.color,
                      fontWeight: r.weight,
                      opacity: r.op,
                      transition: "opacity 260ms var(--ease),color 260ms",
                    }}
                  >
                    <span aria-hidden="true" style={{ width: "14px", flex: "none", display: "grid", placeItems: "center" }}>
                      {r.spin && (
                        <>
                          <span className="spin" style={{ width: "12px", height: "12px", borderWidth: "2px" }} />
                        </>
                      )}
                      {r.markOn && (
                        <>
                          <span className="stampin">
                            <span className="sc-interp">{r.mark}</span>
                          </span>
                        </>
                      )}
                    </span>
                    <span className="num">
                      <span className="sc-interp">{r.text}</span>
                    </span>
                  </div>
                </Fragment>
              ))}
            </div>
            <div
              style={{
                marginTop: "18px",
                background: v.dry.noteBg,
                borderRadius: "14px",
                padding: "14px 16px",
                opacity: v.dry.noteOp,
                transform: `translateY(${v.dry.noteY}px)`,
                transition: "opacity 360ms var(--ease),transform 360ms var(--ease)",
              }}
            >
              <p style={{ fontSize: "13px", fontWeight: "500", color: v.dry.noteInk }}>
                <span className="sc-interp">{v.dry.noteHead}</span>
              </p>
              <p style={{ marginTop: "4px", fontSize: "14px", lineHeight: "22px", color: "var(--ink)" }}>
                <span className="sc-interp">{v.dry.note}</span>
              </p>
            </div>
            <button type="button" className="btn btn-s" style={{ marginTop: "14px" }} onClick={v.dryReplay}>
              Run the check again
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
