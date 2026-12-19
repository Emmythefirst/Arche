// The design's markup for this part of the app.
import { Fragment } from "react";
import type { View } from "../view";

export function Mandates({ v }: { v: View }) {
  return (
    <>
      <div className="page">
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div>
            <p className="eyebrow">Mandates</p>
            <h1
              style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}
            >
              Money for a purpose
            </h1>
            <p style={{ marginTop: "6px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
              One task, one budget, one deadline. Each is a rule on your account.
            </p>
          </div>
          <div className="mrow">
          <div className="seg" role="group" aria-label="Mandate list">
            <button type="button" className={v.tabActiveCls} onClick={v.tabActive}>
              {"Active "}
              <span className="sc-interp">{v.nActive}</span>
            </button>
            <button type="button" className={v.tabDraftCls} onClick={v.tabDraft}>
              {"Drafts "}
              <span className="sc-interp">{v.nDrafts}</span>
            </button>
            <button type="button" className={v.tabEndedCls} onClick={v.tabEnded}>
              {"Ended "}
              <span className="sc-interp">{v.nEnded}</span>
            </button>
          </div>
          <button type="button" className="btn btn-p" onClick={v.openCreate}>
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M10 4v12M4 10h12" />
            </svg>
            New mandate
          </button>
          </div>
        </div>
        {v.showDrafts && (
          <>
            <div style={{ marginTop: "24px", display: "flex", flexDirection: "column", gap: "16px", maxWidth: "760px" }}>
              <p style={{ fontSize: "14px", color: "var(--sub)" }}>
                An assistant proposed these. A draft does nothing until you approve it here.
              </p>
              {v.draftList.map((d, index) => (
                <Fragment key={d.id ?? index}>
                  <div className="card">
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "12px" }}>
                      <div>
                        <span className="badge b-info">
                          {"Draft from "}
                          <span className="sc-interp">{d.agent}</span>
                        </span>
                        <p
                          style={{
                            marginTop: "10px",
                            fontSize: "18px",
                            lineHeight: "24px",
                            fontWeight: "500",
                            letterSpacing: "-.015em",
                            color: "var(--ink2)",
                          }}
                        >
                          <span className="sc-interp">{d.name}</span>
                        </p>
                      </div>
                      <div style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
                        <button type="button" className="btn btn-s" onClick={d.reject}>
                          Reject
                        </button>
                        <button type="button" className="btn btn-p" onClick={d.approve}>
                          Approve mandate
                        </button>
                      </div>
                    </div>
                    <p
                      style={{
                        marginTop: "12px",
                        fontSize: "14px",
                        lineHeight: "22px",
                        color: "var(--ink)",
                        background: "var(--s50)",
                        borderRadius: "12px",
                        padding: "12px 14px",
                      }}
                    >
                      <span className="sc-interp">{d.sentence}</span>
                    </p>
                  </div>
                </Fragment>
              ))}
              {v.noDrafts && (
                <>
                  <div className="card" style={{ textAlign: "center", padding: "40px" }}>
                    <p style={{ fontSize: "16px", fontWeight: "500", color: "var(--ink2)" }}>No drafts waiting</p>
                    <p style={{ marginTop: "4px", color: "var(--sub)" }}>
                      When an assistant proposes a mandate it shows up here for your approval.
                    </p>
                  </div>
                </>
              )}
            </div>
          </>
        )}
        {v.showList && (
          <>
            <div style={{ marginTop: "28px", display: "flex", flexWrap: "wrap", gap: "28px", alignItems: "flex-start" }}>
              <div style={{ flex: "1 1 280px", maxWidth: v.noList ? "none" : "380px", display: "flex", flexDirection: "column", gap: "12px" }}>
                {v.listRows.map((m, index) => (
                  <Fragment key={m.id ?? index}>
                    <button type="button" className={m.cls} onClick={m.pick} aria-pressed={m.on}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                        <span className={m.badgeCls}>
                          <span className="dot" />
                          <span className="sc-interp">{m.badge}</span>
                        </span>
                        <span className="num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                          <span className="sc-interp">{m.left}</span>
                        </span>
                      </div>
                      <p
                        style={{
                          marginTop: "10px",
                          fontSize: "15px",
                          lineHeight: "20px",
                          fontWeight: "500",
                          letterSpacing: "-.01em",
                          color: "var(--ink2)",
                        }}
                      >
                        <span className="sc-interp">{m.name}</span>
                      </p>
                      <div
                        style={{
                          marginTop: "10px",
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "13px",
                          color: "var(--sub)",
                        }}
                      >
                        <span>
                          <span className="sc-interp">{m.agent}</span>
                        </span>
                        <span className="num">
                          <span className="sc-interp">{m.spentT}</span>
                          {" of "}
                          <span className="sc-interp">{m.budgetT}</span>
                        </span>
                      </div>
                      <div className="meter" style={{ marginTop: "8px" }}>
                        <i style={{ width: `${m.pct}%` }} />
                      </div>
                    </button>
                  </Fragment>
                ))}
                {v.noList && (
                  <div className="card empty wide">
                    {v.tabActiveCls === "on" ? (
                      <>
                        <p className="empty-t">No running mandates</p>
                        <p className="empty-s">An agent can only spend inside a mandate, so none can spend right now.</p>
                        <button type="button" className="btn btn-p" onClick={v.openCreate}>
                          New mandate
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="empty-t">Nothing here yet</p>
                        <p className="empty-s">Ended mandates are kept so you can read their receipts.</p>
                      </>
                    )}
                  </div>
                )}
              </div>
              {v.hasSel && (
                <>
                  <div
                    style={{
                      flex: "3 1 480px",
                      minWidth: "0",
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit,minmax(min(320px,100%),1fr))",
                      gap: "20px",
                      alignItems: "start",
                    }}
                  >
                    <div style={{ background: "var(--surf)", borderRadius: "24px", padding: "20px" }}>
                      <div
                        style={{
                          background: "#fff",
                          borderRadius: "20px",
                          padding: "20px 20px 8px",
                          boxShadow: "0 0 0 1px rgb(17 22 17/.06),0 18px 32px -22px rgb(17 22 17/.2)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span className={v.sel.badgeCls}>
                            <span className="dot" />
                            <span className="sc-interp">{v.sel.badge}</span>
                          </span>
                          <span className="num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                            <span className="sc-interp">{v.sel.left}</span>
                          </span>
                        </div>
                        <h2
                          style={{
                            marginTop: "16px",
                            fontSize: "20px",
                            lineHeight: "26px",
                            fontWeight: "500",
                            letterSpacing: "-.015em",
                            color: "var(--ink2)",
                          }}
                        >
                          <span className="sc-interp">{v.sel.name}</span>
                        </h2>
                        <p style={{ fontSize: "13px", color: "var(--sub)" }}>
                          <span className="sc-interp">{v.sel.agent}</span>
                        </p>
                        <div style={{ marginTop: "18px", display: "flex", alignItems: "baseline", gap: "8px" }}>
                          <span
                            className="num"
                            style={{
                              fontSize: "36px",
                              lineHeight: "40px",
                              fontWeight: "500",
                              letterSpacing: "-.03em",
                              color: "var(--ink2)",
                            }}
                          >
                            <span className="sc-interp">{v.sel.spentT}</span>
                          </span>
                          <span className="num" style={{ fontSize: "14px", color: "var(--sub)" }}>
                            {"of "}
                            <span className="sc-interp">{v.sel.budgetT}</span>
                          </span>
                        </div>
                        <div className="meter" style={{ marginTop: "10px" }}>
                          <i style={{ width: `${v.sel.pct}%` }} />
                        </div>
                        <p className="num" style={{ marginTop: "8px", fontSize: "13px", color: "var(--sub)" }}>
                          <span className="sc-interp">{v.sel.remainT}</span>
                          {" left to spend"}
                        </p>
                        <div className="perf" style={{ marginTop: "16px" }}>
                          <span className="notch" style={{ left: "-12px", background: "var(--surf)" }} />
                          <span className="notch" style={{ right: "-12px", background: "var(--surf)" }} />
                        </div>
                        <p style={{ fontSize: "13px", fontWeight: "500", color: "var(--ink2)", paddingBottom: "4px" }}>
                          Receipts on this mandate
                        </p>
                        <div style={{ paddingBottom: "8px" }}>
                          {v.selRcpts.map((r, index) => (
                            <Fragment key={r.id ?? index}>
                              <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0" }}>
                                <div className="ic" style={{ width: "24px", height: "24px", background: r.icBg }}>
                                  {r.isPaid && (
                                    <>
                                      <svg
                                        width="12"
                                        height="12"
                                        viewBox="0 0 16 16"
                                        fill="none"
                                        stroke="#2E402C"
                                        strokeWidth="2.200"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                      >
                                        <path d="M3 8.500l3.200 3L13 4.500" />
                                      </svg>
                                    </>
                                  )}
                                  {r.isBlk && (
                                    <>
                                      <svg
                                        width="12"
                                        height="12"
                                        viewBox="0 0 16 16"
                                        fill="none"
                                        stroke="#B42318"
                                        strokeWidth="2.200"
                                        strokeLinecap="round"
                                        aria-hidden="true"
                                      >
                                        <path d="M4 4l8 8M12 4l-8 8" />
                                      </svg>
                                    </>
                                  )}
                                </div>
                                <div style={{ flex: "1", minWidth: "0" }}>
                                  <p style={{ fontSize: "13px", fontWeight: "500", color: "var(--ink2)" }}>
                                    <span className="sc-interp">{r.title}</span>
                                  </p>
                                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>
                                    <span className="sc-interp">{r.verb}</span>
                                  </p>
                                </div>
                                <span className="num" style={{ fontSize: "13px", fontWeight: "500", color: r.amtColor }}>
                                  <span className="sc-interp">{r.amtT}</span>
                                </span>
                              </div>
                            </Fragment>
                          ))}
                          {v.noSelRcpts && (
                            <>
                              <p style={{ fontSize: "13px", color: "var(--sub)", padding: "4px 0 8px" }}>No payments yet.</p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      <div className="card">
                        <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>
                          What this agent can do
                        </h3>
                        <div style={{ marginTop: "12px" }}>
                          <div className="kv">
                            <span>Budget</span>
                            <span className="num">
                              {"Up to "}
                              <span className="sc-interp">{v.sel.budgetT}</span>
                            </span>
                          </div>
                          <div className="kv">
                            <span>Each payment</span>
                            <span className="num">
                              {"Up to "}
                              <span className="sc-interp">{v.sel.maxT}</span>
                            </span>
                          </div>
                          <div className="kv">
                            <span>Ends on its own</span>
                            <span>
                              <span className="sc-interp">{v.sel.endsText}</span>
                            </span>
                          </div>
                          <div className="kv">
                            <span>Change its own limits</span>
                            <span>Only you</span>
                          </div>
                        </div>
                      </div>
                      <div className="card">
                        <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>
                          Allowed services
                        </h3>
                        <div style={{ marginTop: "8px" }}>
                          {v.selMerch.map((s, index) => (
                            <Fragment key={s.id ?? index}>
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: "12px",
                                  padding: "10px 0",
                                  borderTop: "1px solid var(--line)",
                                }}
                              >
                                <div>
                                  <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>
                                    <span className="sc-interp">{s.n}</span>
                                  </p>
                                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>
                                    <span className="sc-interp">{s.d}</span>
                                  </p>
                                </div>
                                <span className={s.cls}>
                                  <span className="sc-interp">{s.trust}</span>
                                </span>
                              </div>
                            </Fragment>
                          ))}
                        </div>
                      </div>
                      {v.sel.canAct && (
                        <>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                            {v.notConfirming && (
                              <>
                                <button type="button" className="btn btn-s" onClick={v.askChange}>
                                  Change
                                </button>
                                <button type="button" className="btn btn-s" onClick={v.askDone}>
                                  Mark as done
                                </button>
                                <button type="button" className="btn btn-do" onClick={v.askEnd}>
                                  End early
                                </button>
                              </>
                            )}
                            {v.confirming && (
                              <>
                                <div
                                  style={{
                                    width: "100%",
                                    background: "#FFF8E8",
                                    border: "1px solid #F1D9A8",
                                    borderRadius: "14px",
                                    padding: "14px 16px",
                                  }}
                                >
                                  <p style={{ fontSize: "14px", lineHeight: "20px", color: "var(--ink2)" }}>
                                    <span className="sc-interp">{v.confirmText}</span>
                                  </p>
                                  <div style={{ marginTop: "12px", display: "flex", gap: "8px" }}>
                                    <button type="button" className="btn btn-d" onClick={v.confirmGo}>
                                      <span className="sc-interp">{v.confirmLabel}</span>
                                    </button>
                                    <button type="button" className="btn btn-s" onClick={v.confirmCancel}>
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                          <p style={{ fontSize: "12px", lineHeight: "18px", color: "var(--sub)" }}>
                            A contract cannot tell whether the task is finished. Marking it done is your call, and it removes the
                            rule.
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
