// The design's markup for this part of the app.
import { Fragment } from "react";
import type { View } from "../view";

export function Overview({ v }: { v: View }) {
  return (
    <>
      <div className="page">
        <h1 style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}>
          <span className="sc-interp">{v.greeting}</span>
        </h1>
        <p style={{ marginTop: "6px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
          <span className="sc-interp">{v.ovLine}</span>
        </p>
        <div
          style={{
            marginTop: "24px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(340px,100%),1fr))",
            gap: "16px",
          }}
        >
          {v.needsBackup && (
            <div
              className="card"
              style={{ gridColumn: "1 / -1", padding: "18px 24px", background: "#FFF1D6", borderColor: "#F2D79A", display: "flex", flexWrap: "wrap", gap: "14px", justifyContent: "space-between", alignItems: "center" }}
            >
              <p style={{ fontSize: "15px", lineHeight: "22px", color: "#8A4B00", maxWidth: "640px" }}>
                <strong style={{ fontWeight: "500" }}>Add a backup passkey.</strong> If you lose the device your passkey is on, a second one
                keeps your account yours.
              </p>
              <button type="button" className="btn btn-s" onClick={v.startSecurity}>
                Add a backup
              </button>
            </div>
          )}
          {v.getStarted && (
            <div className="card" style={{ gridColumn: "1 / -1", padding: "22px 24px", background: "var(--s50)", borderColor: "var(--s200)" }}>
              <p style={{ fontSize: "18px", lineHeight: "24px", fontWeight: "500", color: "var(--s800)" }}>
                {v.startEmpty ? "Your account is ready" : `Your account is ready, with ${v.startBalance} of test money`}
              </p>
              {v.startEmpty && (
                <p style={{ marginTop: "6px", fontSize: "15px", lineHeight: "22px", color: "var(--ink)", maxWidth: "620px" }}>
                  It holds no money yet. Today’s test money is all given out, so add some on the{" "}
                  <button type="button" onClick={v.goMoney} style={{ border: "0", background: "none", padding: "0", color: "var(--s700)", textDecoration: "underline", font: "inherit" }}>
                    Money screen
                  </button>{" "}
                  or try Get test money tomorrow.
                </p>
              )}
              <p style={{ marginTop: "6px", fontSize: "15px", lineHeight: "22px", color: "var(--ink)", maxWidth: "620px" }}>
                An agent can only spend inside a mandate you give it. The quickest way is to connect an assistant: it can propose a mandate
                for you, and you approve it with your passkey. Or create one yourself.
              </p>
              <div style={{ marginTop: "14px", display: "flex", flexWrap: "wrap", gap: "10px" }}>
                <button type="button" className="btn btn-p" onClick={v.startConnect}>
                  Connect an assistant
                </button>
                <button type="button" className="btn btn-s" onClick={v.startMandate}>
                  Create a mandate
                </button>
              </div>
            </div>
          )}
          {v.showLive && (
          <div
            className="card"
            style={{
              padding: "20px 22px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              background: "var(--s50)",
              borderColor: "var(--s200)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span className={v.liveDotCls} />
                <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--s800)" }}>
                  <span className="sc-interp">{v.liveTitle}</span>
                </p>
              </div>
              <span className="badge" style={{ background: "#fff", color: "var(--ink)" }}>
                Demo agent
              </span>
            </div>
            <div style={{ minHeight: "52px" }} aria-live="polite">
              <p
                style={{
                  fontSize: "18px",
                  lineHeight: "24px",
                  fontWeight: "500",
                  letterSpacing: "-.015em",
                  color: "var(--ink2)",
                }}
              >
                <span className="sc-interp">{v.liveMsg}</span>
              </p>
              <p style={{ marginTop: "4px", fontSize: "13px", lineHeight: "18px", color: "var(--sub)" }}>
                <span className="sc-interp">{v.liveSub}</span>
              </p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              <button type="button" className="btn btn-p" onClick={v.liveBtn}>
                <span className="sc-interp">{v.liveBtnLabel}</span>
              </button>
              {v.liveCanReset && (
                <>
                  <button type="button" className="btn btn-s" onClick={v.liveReset}>
                    Reset demo
                  </button>
                </>
              )}
            </div>
          </div>
          )}
          <div className="card" style={{ padding: "18px 22px 14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px" }}>
              <p style={{ fontSize: "13px", color: "var(--sub)" }}>Latest payments, green paid and red refused</p>
              <p className="num" style={{ fontSize: "13px", color: "var(--sub)" }}>
                <span className="sc-interp">{v.nPaidActive}</span>
                {" paid"}
              </p>
            </div>
            <div
              role="img"
              aria-label="Payments from oldest to newest. Green is paid, red is blocked."
              style={{ marginTop: "12px", height: "84px", display: "flex", alignItems: "flex-end", gap: "6px" }}
            >
              {v.bars.map((b, index) => (
                <Fragment key={b.id ?? index}>
                  <div
                    style={{
                      flex: "1",
                      minWidth: "0",
                      height: `${b.h}%`,
                      borderRadius: "6px 6px 2px 2px",
                      background: b.bg,
                      borderTop: b.bt,
                      transition: "height 600ms var(--ease)",
                      transformOrigin: "bottom",
                      animation: "grow 700ms var(--ease) both",
                    }}
                    title={b.title}
                  />
                </Fragment>
              ))}
            </div>
          </div>
        </div>
        {v.hasPending && (
          <>
            <div
              style={{
                marginTop: "24px",
                background: "#FFF8E8",
                border: "1px solid #F1D9A8",
                borderRadius: "16px",
                padding: "18px 20px",
                display: "flex",
                flexWrap: "wrap",
                gap: "16px",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", gap: "14px", alignItems: "center", minWidth: "0" }}>
                <div className="ic" style={{ width: "36px", height: "36px", background: "#FFF1D6" }}>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="#8A4B00"
                    strokeWidth="1.700"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <circle cx="10" cy="10" r="7" />
                    <path d="M10 6v4.200l2.600 1.500" />
                  </svg>
                </div>
                <div>
                  <p style={{ fontSize: "15px", fontWeight: "500", color: "var(--ink2)" }}>
                    <span className="sc-interp">{v.waitingTitle}</span>
                  </p>
                  <p style={{ fontSize: "14px", color: "var(--ink)" }}>
                    <span className="sc-interp">{v.waitingLine}</span>
                  </p>
                </div>
              </div>
              <button type="button" className="btn btn-p" onClick={v.goApp}>
                Review request
              </button>
            </div>
          </>
        )}
        <div
          style={{
            marginTop: "24px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(240px,100%),1fr))",
            gap: "16px",
          }}
        >
          <div className="card">
            <p style={{ fontSize: "13px", color: "var(--sub)" }}>Spent on active mandates</p>
            <p
              className="num"
              style={{
                marginTop: "8px",
                fontSize: "32px",
                lineHeight: "36px",
                fontWeight: "500",
                letterSpacing: "-.025em",
                color: "var(--ink2)",
              }}
            >
              <span className="sc-interp">{v.spentActiveT}</span>
            </p>
            <p style={{ marginTop: "4px", fontSize: "13px", color: "var(--sub)" }}>
              {"of "}
              <span className="num">
                <span className="sc-interp">{v.budgetActiveT}</span>
              </span>
              {" budgeted"}
            </p>
          </div>
          <div className="card">
            <p style={{ fontSize: "13px", color: "var(--sub)" }}>Running mandates</p>
            <p
              className="num"
              style={{
                marginTop: "8px",
                fontSize: "32px",
                lineHeight: "36px",
                fontWeight: "500",
                letterSpacing: "-.025em",
                color: "var(--ink2)",
              }}
            >
              <span className="sc-interp">{v.nActive}</span>
            </p>
            <p style={{ marginTop: "4px", fontSize: "13px", color: "var(--sub)" }}>
              {"across "}
              <span className="sc-interp">{v.nAgents}</span>
            </p>
          </div>
          <div className="card">
            <p style={{ fontSize: "13px", color: "var(--sub)" }}>Refused today</p>
            <p
              className="num"
              style={{
                marginTop: "8px",
                fontSize: "32px",
                lineHeight: "36px",
                fontWeight: "500",
                letterSpacing: "-.025em",
                color: "var(--ink2)",
              }}
            >
              <span className="sc-interp">{v.nBlockedT}</span>
            </p>
            <p style={{ marginTop: "4px", fontSize: "13px", color: "var(--sub)" }}>by the contract, nothing was paid</p>
          </div>
        </div>
        <div style={{ marginTop: "36px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", letterSpacing: "-.01em", color: "var(--ink2)" }}>
            Running mandates
          </h2>
          <button type="button" className="btn btn-g" onClick={v.goMan}>
            See all
          </button>
        </div>
        <div
          style={{
            marginTop: "12px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(min(300px,100%),1fr))",
            gap: "16px",
          }}
        >
          {v.noPasses && (
            <div className="card" style={{ color: "var(--sub)" }}>
              No mandates are running, so no agent can spend.
            </div>
          )}
          {v.passes.map((p, index) => (
            <Fragment key={p.id ?? index}>
              <button type="button" className={p.cls} onClick={p.open} aria-label={p.aria}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className={p.badgeCls}>
                    <span className="dot" />
                    <span className="sc-interp">{p.badge}</span>
                  </span>
                  <span className="num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                    <span className="sc-interp">{p.left}</span>
                  </span>
                </div>
                <p
                  style={{
                    marginTop: "14px",
                    fontSize: "16px",
                    lineHeight: "20px",
                    fontWeight: "500",
                    letterSpacing: "-.01em",
                    color: "var(--ink2)",
                  }}
                >
                  <span className="sc-interp">{p.name}</span>
                </p>
                <p style={{ fontSize: "13px", color: "var(--sub)" }}>
                  <span className="sc-interp">{p.agent}</span>
                </p>
                <div style={{ marginTop: "16px", display: "flex", alignItems: "baseline", gap: "6px" }}>
                  <span
                    className="num"
                    style={{
                      fontSize: "28px",
                      lineHeight: "32px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{p.spentT}</span>
                  </span>
                  <span className="num" style={{ fontSize: "13px", color: "var(--sub)" }}>
                    {"of "}
                    <span className="sc-interp">{p.budgetT}</span>
                  </span>
                </div>
                <div className="meter" style={{ marginTop: "10px" }}>
                  <i style={{ width: `${p.pct}%` }} />
                </div>
                <p style={{ marginTop: "12px", fontSize: "13px", color: "var(--sub)" }}>
                  <span className="num">
                    <span className="sc-interp">{p.maxT}</span>
                  </span>
                  {" per payment · "}
                  <span className="sc-interp">{p.nMerch}</span>
                </p>
              </button>
            </Fragment>
          ))}
        </div>
        <div
          style={{
            marginTop: "36px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))",
            gap: "24px",
            alignItems: "start",
          }}
        >
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2
                style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", letterSpacing: "-.01em", color: "var(--ink2)" }}
              >
                Heads-up
              </h2>
              <span style={{ fontSize: "13px", color: "var(--sub)" }}>Warnings only, nothing here stops a payment</span>
            </div>
            <div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "12px" }}>
              {v.warns.map((w, index) => (
                <Fragment key={w.id ?? index}>
                  <div className="card" style={{ padding: "16px 18px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "flex-start" }}>
                      <div>
                        <span className="badge b-warn">
                          <span className="sc-interp">{w.kind}</span>
                        </span>
                        <p style={{ marginTop: "8px", fontSize: "14px", lineHeight: "20px", color: "var(--ink2)" }}>
                          <span className="sc-interp">{w.body}</span>
                        </p>
                        <p className="num" style={{ marginTop: "4px", fontSize: "12px", color: "var(--sub)" }}>
                          <span className="sc-interp">{w.nums}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-g"
                        style={{ flex: "none" }}
                        onClick={w.dismiss}
                        aria-label={w.aria}
                      >
                        Got it
                      </button>
                    </div>
                  </div>
                </Fragment>
              ))}
              {v.noWarns && (
                <>
                  <div className="card" style={{ textAlign: "center", padding: "28px" }}>
                    <p style={{ fontSize: "15px", fontWeight: "500", color: "var(--ink2)" }}>Nothing unusual right now</p>
                    <p style={{ marginTop: "4px", color: "var(--sub)" }}>
                      New warnings appear here with the numbers behind them.
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2
                style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", letterSpacing: "-.01em", color: "var(--ink2)" }}
              >
                Latest receipts
              </h2>
              <button type="button" className="btn btn-g" onClick={v.goAct}>
                All activity
              </button>
            </div>
            <div className="card" style={{ marginTop: "12px", padding: "8px 12px" }}>
              {v.noRecent && <p style={{ padding: "10px 4px", color: "var(--sub)" }}>No payments yet.</p>}
              {v.recent.map((r, index) => (
                <Fragment key={r.id ?? index}>
                  <div
                    className={r.cls}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "10px 4px",
                      borderBottom: "1px solid var(--line)",
                      borderRadius: "8px",
                    }}
                  >
                    <div className="ic" style={{ background: r.icBg }}>
                      {r.isPaid && (
                        <>
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="#2E402C"
                            strokeWidth="2"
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
                            width="14"
                            height="14"
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="#B42318"
                            strokeWidth="2"
                            strokeLinecap="round"
                            aria-hidden="true"
                          >
                            <path d="M4 4l8 8M12 4l-8 8" />
                          </svg>
                        </>
                      )}
                    </div>
                    <div style={{ flex: "1", minWidth: "0" }}>
                      <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>
                        <span className="sc-interp">{r.title}</span>
                      </p>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "var(--sub)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <span className="sc-interp">{r.short}</span>
                      </p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p className="num" style={{ fontSize: "14px", fontWeight: "500", color: r.amtColor }}>
                        <span className="sc-interp">{r.amtT}</span>
                      </p>
                      <p className="num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                        <span className="sc-interp">{r.t}</span>
                      </p>
                    </div>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
