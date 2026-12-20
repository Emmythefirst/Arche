// Home: the balance, what is running, and what just happened. A centred column, as one account's front page.
import { Fragment } from "react";
import type { View } from "../view";
import { AgentLogo } from "./agent-logo";

export function Home({ v }: { v: View }) {
  return (
    <div className="page home">
      <section className="hero" aria-label="Balance">
        <p className="hero-l">
          Balance
          <button
            type="button"
            className="eye"
            onClick={v.toggleHide}
            aria-pressed={v.hideAmounts}
            aria-label={v.hideAmounts ? "Show amounts" : "Hide amounts"}
            title={v.hideAmounts ? "Show amounts" : "Hide amounts"}
          >
            {v.hideAmounts ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                <path d="m2 2 20 20" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </p>
        <p className={`num hero-n${v.hideAmounts ? " masked" : ""}`}>{v.balanceT}</p>
        <p className="hero-s">Test USDC on Stellar</p>
        <div className="hero-b">
          <button type="button" className="btn btn-p btn-xl" onClick={v.goMoney}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M10 4v12M4 10h12" />
            </svg>
            Add money
          </button>
          <button type="button" className="btn btn-s btn-xl" onClick={v.goMoney}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17 3 9 11M17 3l-5 14-3-6-6-3 14-5Z" />
            </svg>
            Send
          </button>
        </div>
      </section>

      <div className="notices">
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
      </div>

      {v.hasDrafts && (
        <div
          style={{
            marginTop: "24px",
            background: "var(--s50)",
            border: "1px solid var(--s200)",
            borderRadius: "16px",
            padding: "18px 20px",
            display: "flex",
            flexWrap: "wrap",
            gap: "16px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ minWidth: "0" }}>
            <p style={{ fontSize: "15px", fontWeight: "500", color: "var(--ink2)" }}>
              <span className="sc-interp">{v.draftTitle}</span>
            </p>
            <p style={{ fontSize: "14px", color: "var(--ink)" }}>
              <span className="sc-interp">{v.draftLine}</span>
            </p>
          </div>
          <button type="button" className="btn btn-p" onClick={v.goApp}>
            Review
          </button>
        </div>
      )}

      <div className="notices">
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
      </div>

      <section className="blk">
        <div className="blk-h">
          <h2>Running mandates</h2>
          <button type="button" className="btn btn-g" onClick={v.goMan}>
            See all
          </button>
        </div>
        <div className="stack">
          {v.noPasses && (
            <div className="card empty">
              <p className="empty-t">No mandates are running</p>
              <p className="empty-s">An agent can only spend inside a mandate, so none can spend right now.</p>
              <button type="button" className="btn btn-p" onClick={v.openCreate}>
                New mandate
              </button>
            </div>
          )}
          {v.passes.slice(0, 3).map((p, index) => (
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
                  <AgentLogo name={p.agent} size={18} />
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
                    {p.perT}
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
      </section>

      <section className="blk">
        <div className="blk-h">
          <h2>Activity</h2>
          <button type="button" className="btn btn-g" onClick={v.goAct}>
            See all
          </button>
        </div>
        <div className="card list">
          {v.noRecent && (
            <div className="empty">
              <p className="empty-t">No activity yet</p>
              <p className="empty-s">Payments your agents make, and ones the contract refuses, land here.</p>
            </div>
          )}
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
      </section>
    </div>
  );
}
