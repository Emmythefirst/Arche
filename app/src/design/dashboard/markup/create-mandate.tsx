// The design's markup for this part of the app.
import { Fragment } from "react";
import type { View } from "../view";
import { Select } from "./select";

export function CreateMandate({ v }: { v: View }) {
  return (
    <>
      <div className="scrim" style={{ alignItems: "flex-start", overflow: "auto" }}>
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ct"
          style={{ width: "min(920px,100%)", margin: "auto", padding: "0" }}
        >
          <div
            style={{
              padding: "24px 28px 0",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "16px",
            }}
          >
            <div>
              <h2
                id="ct"
                style={{ fontSize: "24px", lineHeight: "30px", fontWeight: "500", letterSpacing: "-.02em", color: "var(--ink2)" }}
              >
                <span className="sc-interp">{v.cfHeading}</span>
              </h2>
              <p style={{ marginTop: "4px", fontSize: "14px", color: "var(--sub)" }}>
                <span className="sc-interp">{v.cfIntro}</span>
              </p>
            </div>
            <button type="button" className="btn btn-g" onClick={v.closeCreate} aria-label="Close">
              Cancel
            </button>
          </div>
          <div style={{ padding: "24px 28px 28px", display: "flex", flexWrap: "wrap", gap: "28px", alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 360px", minWidth: "0", display: "flex", flexDirection: "column", gap: "20px" }}>
              <div>
                <label htmlFor="cn" className="lab">
                  What is the task?
                </label>
                <input
                  id="cn"
                  className="inp"
                  type="text"
                  placeholder="Research 20 DePIN projects"
                  value={v.cfName}
                  onChange={v.setCfName}
                />
              </div>
              <div>
                <label htmlFor="ca" className="lab">
                  Which agent?
                </label>
                <Select id="ca" label="Which agent" value={v.cfAgent} onChange={v.setCfAgent} options={v.cfAgents.map((o) => ({ value: o.id, label: o.name, disabled: o.disabled, mark: o.mark }))} />
              </div>
              <div>
                <span className="lab">Does the budget renew?</span>
                <div className="seg" role="group" aria-label="Budget type">
                  <button type="button" className={v.onceCls} onClick={v.setOnce} aria-pressed={!v.cfRenews}>
                    One budget
                  </button>
                  <button type="button" className={v.renewCls} onClick={v.setRenews} aria-pressed={v.cfRenews}>
                    Renews every day
                  </button>
                </div>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <label htmlFor="cb" className="lab" style={{ marginBottom: "0" }}>
                    <span className="sc-interp">{v.cfBudgetLabel}</span>
                  </label>
                  <span className="num" style={{ fontWeight: "500", color: "var(--ink2)" }}>
                    <span className="sc-interp">{v.cfBudgetT}</span>
                  </span>
                </div>
                <input id="cb" type="range" min="0.5" max="20" step="0.5" value={v.cfBudget} onChange={v.setCfBudget} />
                {v.cfRenews && (
                  <p style={{ marginTop: "6px", fontSize: "13px", fontWeight: "500", color: "var(--ink2)" }}>
                    <span className="sc-interp">{v.cfUpTo}</span>
                  </p>
                )}
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <label htmlFor="cm" className="lab" style={{ marginBottom: "0" }}>
                    Most for a single payment
                  </label>
                  <span className="num" style={{ fontWeight: "500", color: "var(--ink2)" }}>
                    <span className="sc-interp">{v.cfMaxT}</span>
                  </span>
                </div>
                <input id="cm" type="range" min="0.1" max="5" step="0.05" value={v.cfMax} onChange={v.setCfMax} />
              </div>
              <div>
                <span className="lab">How long does it last?</span>
                <div className="seg" role="group" aria-label="Duration">
                  {!v.cfRenews && (
                    <>
                      <button type="button" className={v.d1Cls} onClick={v.setD1}>
                        1 hour
                      </button>
                      <button type="button" className={v.d6Cls} onClick={v.setD6}>
                        6 hours
                      </button>
                      <button type="button" className={v.d24Cls} onClick={v.setD24}>
                        24 hours
                      </button>
                    </>
                  )}
                  <button type="button" className={v.d168Cls} onClick={v.setD168}>
                    7 days
                  </button>
                  {v.cfRenews && (
                    <button type="button" className={v.d720Cls} onClick={v.setD720}>
                      30 days
                    </button>
                  )}
                </div>
              </div>
              <div>
                <span className="lab">Which services can it pay?</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {v.cfMerch.map((s, index) => (
                    <Fragment key={s.id ?? index}>
                      <button type="button" className={s.cls} onClick={s.toggle} aria-pressed={s.on}>
                        <span className="sc-interp">{s.n}</span>
                      </button>
                    </Fragment>
                  ))}
                </div>
                <p style={{ marginTop: "8px", fontSize: "12px", color: "var(--sub)" }}>
                  Anything not on the list needs your approval.
                </p>
              </div>
            </div>
            <div style={{ flex: "1 1 300px", minWidth: "0", position: "sticky", top: "0" }}>
              <div style={{ background: "var(--surf)", borderRadius: "24px", padding: "20px" }}>
                <div
                  style={{
                    background: "#fff",
                    borderRadius: "20px",
                    padding: "20px 20px 20px",
                    boxShadow: "0 0 0 1px rgb(17 22 17/.06),0 18px 32px -22px rgb(17 22 17/.2)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="badge b-info">Preview</span>
                    <span className="num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                      <span className="sc-interp">{v.cfLeft}</span>
                    </span>
                  </div>
                  <h3
                    style={{
                      marginTop: "14px",
                      fontSize: "20px",
                      lineHeight: "26px",
                      fontWeight: "500",
                      letterSpacing: "-.015em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.cfTitle}</span>
                  </h3>
                  <p style={{ fontSize: "13px", color: "var(--sub)" }}>
                    <span className="sc-interp">{v.cfAgentName}</span>
                  </p>
                  <div style={{ marginTop: "16px", display: "flex", alignItems: "baseline", gap: "8px" }}>
                    <span
                      className="num"
                      style={{
                        fontSize: "32px",
                        lineHeight: "36px",
                        fontWeight: "500",
                        letterSpacing: "-.025em",
                        color: "var(--ink2)",
                      }}
                    >
                      <span className="sc-interp">{v.cfZero}</span>
                    </span>
                    <span className="num" style={{ fontSize: "14px", color: "var(--sub)" }}>
                      {"of "}
                      <span className="sc-interp">{v.cfBudgetT}</span>
                      {v.cfPer}
                    </span>
                  </div>
                  <div className="meter" style={{ marginTop: "10px" }}>
                    <i style={{ width: "0%" }} />
                  </div>
                  <div style={{ marginTop: "14px", display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                    <span style={{ color: "var(--sub)" }}>Per payment</span>
                    <span className="num" style={{ fontWeight: "500", color: "var(--ink2)" }}>
                      {"up to "}
                      <span className="sc-interp">{v.cfMaxT}</span>
                    </span>
                  </div>
                  <div style={{ marginTop: "6px", display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                    <span style={{ color: "var(--sub)" }}>Services</span>
                    <span style={{ fontWeight: "500", color: "var(--ink2)" }}>
                      <span className="sc-interp">{v.cfNMerch}</span>
                      {" chosen"}
                    </span>
                  </div>
                </div>
                <p style={{ marginTop: "14px", fontSize: "13px", lineHeight: "20px", color: "var(--ink)" }}>
                  <span className="sc-interp">{v.cfSentence}</span>
                </p>
                {v.cfEditing && (
                  <div style={{ marginTop: "12px", fontSize: "13px", lineHeight: "20px", color: "var(--ink)", background: "var(--s50)", borderRadius: "12px", padding: "12px 14px" }}>
                    {v.cfChanges.length === 0 ? (
                      <p>Nothing changed. This is what it proposed.</p>
                    ) : (
                      <>
                        <p style={{ fontWeight: "500", color: "var(--ink2)" }}>You changed</p>
                        <ul style={{ margin: "4px 0 0", paddingLeft: "18px" }}>
                          {v.cfChanges.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                )}
              </div>
              {v.cfError && (
                <>
                  <p style={{ marginTop: "12px", fontSize: "13px", color: "#B42318" }}>
                    <span className="sc-interp">{v.cfErrorText}</span>
                  </p>
                </>
              )}
              <button
                type="button"
                className="btn btn-p"
                style={{ marginTop: "14px", width: "100%", height: "44px", fontSize: "14px" }}
                onClick={v.doCreate}
                aria-disabled={v.cfDisabled}
              >
                {v.signingC && (
                  <>
                    <span className="spin" style={{ borderColor: "rgb(255 255 255/.4)", borderTopColor: "#fff" }} />
                  </>
                )}
                <span className="sc-interp">{v.cfBtn}</span>
              </button>
              <p style={{ marginTop: "8px", fontSize: "12px", color: "var(--sub)", textAlign: "center" }}>
                <span className="sc-interp">{v.signHint}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
