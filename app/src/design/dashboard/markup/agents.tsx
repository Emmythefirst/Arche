// The design's markup for this part of the app.
import { Fragment } from "react";
import { inlineStyle } from "./inline-style";
import type { View } from "../view";

export function Agents({ v }: { v: View }) {
  return (
    <>
      <div className="page">
        <h1 style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}>
          Agents
        </h1>
        <p style={{ marginTop: "6px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
          A plain history of what each agent did. No scores.
        </p>
        <div style={{ marginTop: "24px" }} className="seg" role="group" aria-label="Agent">
          {v.agentTabs.map((tab) => (
            <button key={tab.id} type="button" className={tab.cls} onClick={tab.pick}>
              <span className="sc-interp">{tab.name}</span>
            </button>
          ))}
        </div>
        <div style={{ marginTop: "20px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" }}>
          <div style={{ flex: "3 1 460px", minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="card" style={{ padding: "24px" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "12px",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                }}
              >
                <div>
                  <h2
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.name}</span>
                  </h2>
                  <p style={{ fontSize: "14px", color: "var(--sub)" }}>
                    <span className="sc-interp">{v.ag.role}</span>
                  </p>
                </div>
                <span className={v.ag.badgeCls}>
                  <span className="dot" />
                  <span className="sc-interp">{v.ag.badge}</span>
                </span>
              </div>
              <div
                style={{
                  marginTop: "20px",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(min(120px,100%),1fr))",
                  gap: "1px",
                  background: "var(--line)",
                  borderRadius: "14px",
                  overflow: "hidden",
                }}
              >
                <div style={{ background: "#fff", padding: "14px 16px" }}>
                  <p
                    className="num"
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.pay}</span>
                  </p>
                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>payments</p>
                </div>
                <div style={{ background: "#fff", padding: "14px 16px" }}>
                  <p
                    className="num"
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.blk}</span>
                  </p>
                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>refused</p>
                </div>
                <div style={{ background: "#fff", padding: "14px 16px" }}>
                  <p
                    className="num"
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.avgT}</span>
                  </p>
                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>average payment</p>
                </div>
                <div style={{ background: "#fff", padding: "14px 16px" }}>
                  <p
                    className="num"
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.recog}</span>
                  </p>
                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>to recognized services</p>
                </div>
              </div>
              <p style={{ marginTop: "10px", fontSize: "12px", color: "var(--sub)" }}>
                <span className="sc-interp">{v.ag.note}</span>
              </p>
            </div>
            <div className="card" style={{ padding: "24px" }}>
              <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>
                Heads-up for this agent
              </h3>
              <div style={{ marginTop: "8px" }}>
                {v.agWarns.map((w, index) => (
                  <Fragment key={w.id ?? index}>
                    <div style={{ padding: "12px 0", borderTop: "1px solid var(--line)" }}>
                      <span className="badge b-warn">
                        <span className="sc-interp">{w.kind}</span>
                      </span>
                      <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: "20px", color: "var(--ink2)" }}>
                        <span className="sc-interp">{w.body}</span>
                      </p>
                      <p className="num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                        <span className="sc-interp">{w.nums}</span>
                      </p>
                    </div>
                  </Fragment>
                ))}
                {v.noAgWarns && (
                  <>
                    <p style={{ padding: "12px 0", borderTop: "1px solid var(--line)", color: "var(--sub)" }}>
                      {"Nothing unusual for "}
                      <span className="sc-interp">{v.ag.name}</span>.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
          <div style={{ flex: "2 1 320px", minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="card" style={{ padding: "24px" }}>
              <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>Freeze</h3>
              <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: "20px", color: "var(--sub)" }}>
                <span className="sc-interp">{v.ag.freezeHelp}</span>
              </p>
              <button
                type="button"
                className={v.ag.freezeCls}
                style={{ marginTop: "14px", width: "100%" }}
                onClick={v.toggleFreeze}
              >
                <span className="sc-interp">{v.ag.freezeLabel}</span>
              </button>
              <div className="kv" style={{ marginTop: "16px" }}>
                <span>Signing key</span>
                <span className="mono" style={{ fontSize: "12px" }}>
                  <span className="sc-interp">{v.ag.key}</span>
                </span>
              </div>
              <div className="kv">
                <span>Can change its limits</span>
                <span>No</span>
              </div>
            </div>
            <div className="card" style={{ padding: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>
                  Connected assistants
                </h3>
                {v.ag.hasConn && !v.revoked && <span className="badge b-ok">Connected</span>}
              </div>
              {v.ag.hasConn && (
                <>
                  <div
                    style={{
                      marginTop: "14px",
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "12px",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>{v.connName}</p>
                      <p style={{ fontSize: "13px", color: "var(--sub)" }}>
                        <span className="sc-interp">{v.connText}</span>
                      </p>
                    </div>
                    <button type="button" className="btn btn-do" onClick={v.toggleRevoke} style={inlineStyle(v.revokeStyle)}>
                      <span className="sc-interp">{v.revokeLabel}</span>
                    </button>
                  </div>
                  {v.revoked && (
                    <>
                      <p
                        className="scr"
                        style={{
                          marginTop: "12px",
                          fontSize: "13px",
                          lineHeight: "18px",
                          color: "#B42318",
                          background: "#FFE8E6",
                          borderRadius: "10px",
                          padding: "10px 12px",
                        }}
                      >
                        Any further call from {v.connName} now fails with “connection revoked”.
                      </p>
                    </>
                  )}
                </>
              )}
              {v.ag.noConn && (
                <>
                  <p style={{ marginTop: "10px", fontSize: "14px", lineHeight: "20px", color: "var(--sub)" }}>
                    <span className="sc-interp">{v.ag.connNote}</span>
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
