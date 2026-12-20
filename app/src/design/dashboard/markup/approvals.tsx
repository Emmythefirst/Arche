// The design's markup for this part of the app.
import type { View } from "../view";
import { DraftCard } from "./draft-card";

export function Approvals({ v }: { v: View }) {
  return (
    <>
      <div className="page">
        <h1 className="pt" style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}>
          Decide once
        </h1>
        <p style={{ marginTop: "6px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
          When a payment breaks a rule, or an assistant proposes a mandate, you decide, once.
        </p>
        {v.hasDrafts && (
          <div style={{ marginTop: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
            <h2 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>Mandates waiting for you</h2>
            <p style={{ fontSize: "14px", color: "var(--sub)" }}>A proposal does nothing until you approve it.</p>
            {v.draftList.map((d, index) => (
              <DraftCard key={d.id ?? index} d={d} />
            ))}
          </div>
        )}
        {v.aprNone && (
          <div className="card" style={{ marginTop: "24px", textAlign: "center", padding: "40px" }}>
            <p style={{ fontSize: "16px", fontWeight: "500", color: "var(--ink2)" }}>Nothing is waiting on you</p>
            <p style={{ marginTop: "4px", color: "var(--sub)" }}>
              When a limit refuses a payment you could allow, or an assistant proposes a mandate, it shows up here.
            </p>
          </div>
        )}
        {v.aprSome && (
          <div style={{ marginTop: "24px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" }}>
            <div className="card" style={{ flex: "3 1 420px", minWidth: "0", padding: "24px" }}>
              <span className={v.aprBadgeCls}>
                <span className="dot" />
                <span className="sc-interp">{v.aprBadge}</span>
              </span>
              <h2
                style={{
                  marginTop: "14px",
                  fontSize: "24px",
                  lineHeight: "30px",
                  fontWeight: "500",
                  letterSpacing: "-.02em",
                  color: "var(--ink2)",
                }}
              >
                <span className="sc-interp">{v.apr.title}</span>{" "}
                <span className="num">
                  <span className="sc-interp">{v.apr.amountT}</span>
                </span>
              </h2>
              <p style={{ marginTop: "6px", fontSize: "15px", lineHeight: "22px", color: "var(--sub)" }}>
                <span className="sc-interp">{v.apr.asked}</span>
              </p>
              <p className="num" style={{ marginTop: "12px", fontSize: "13px", color: "var(--ink2)", fontWeight: "500" }}>
                <span className="sc-interp">{v.countdown}</span>
              </p>
              <div className="meter" style={{ marginTop: "8px", maxWidth: "260px" }}>
                <i style={{ width: `${v.secsPct}%`, transition: "width 1s linear" }} />
              </div>
              <div style={{ marginTop: "20px" }}>
                <div className="kv">
                  <span>Service</span>
                  <span>
                    <span className="sc-interp">{v.apr.service}</span>{" "}
                    <span className={v.apr.trustCls} style={{ marginLeft: "6px" }}>
                      <span className="sc-interp">{v.apr.trust}</span>
                    </span>
                  </span>
                </div>
                <div className="kv">
                  <span>It is buying</span>
                  <span>
                    <span className="sc-interp">{v.apr.buying}</span>
                  </span>
                </div>
                <div className="kv">
                  <span>Why it stopped</span>
                  <span style={{ color: "#B42318" }}>
                    <span className="sc-interp">{v.apr.reason}</span>
                  </span>
                </div>
                <div className="kv">
                  <span>Budget left on the mandate</span>
                  <span className="num">
                    <span className="sc-interp">{v.apr.budgetLeft}</span>
                  </span>
                </div>
              </div>
              <div style={{ marginTop: "20px", background: "var(--s50)", borderRadius: "14px", padding: "16px 18px" }}>
                <p style={{ fontSize: "13px", fontWeight: "500", color: "var(--s800)" }}>If you approve</p>
                <p style={{ marginTop: "4px", fontSize: "14px", lineHeight: "22px", color: "var(--ink)" }}>
                  <span className="sc-interp">{v.apr.ifApproved}</span>
                </p>
              </div>
            </div>
            <div style={{ flex: "2 1 320px", minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="card" style={{ padding: "24px" }}>
                <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>Your decision</h3>
                {v.aprPending && (
                  <>
                    <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: "20px", color: "var(--sub)" }}>
                      <span className="sc-interp">{v.apr.slideHelp}</span>
                    </p>
                    <div className="slide" style={{ marginTop: "16px" }}>
                      <div className="fill" style={{ width: `${v.slideFill}px`, transition: v.slideTr }} />
                      <div className="lbl" style={{ opacity: v.lblOpacity }}>
                        Slide to approve
                      </div>
                      <button
                        type="button"
                        className="thumb"
                        style={{ transform: `translateX(${v.slidePx}px)`, transition: v.slideTr }}
                        onPointerDown={v.slideDown}
                        onPointerMove={v.slideMove}
                        onPointerUp={v.slideUp}
                        onPointerCancel={v.slideUp}
                        onKeyDown={v.slideKey}
                        aria-label={v.apr.slideLabel}
                      >
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 20 20"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M5 10h10M11 6l4 4-4 4" />
                        </svg>
                      </button>
                    </div>
                    <button type="button" className="btn btn-g" style={{ marginTop: "12px", width: "100%" }} onClick={v.doReject}>
                      Reject request
                    </button>
                  </>
                )}
                {v.aprSigning && (
                  <>
                    <div
                      style={{
                        marginTop: "20px",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        fontSize: "14px",
                        color: "var(--ink2)",
                      }}
                    >
                      <span className="spin" />
                      <span className="sc-interp">{v.apr.signing}</span>
                    </div>
                  </>
                )}
                {v.aprApproved && (
                  <>
                    <div
                      className="scr"
                      style={{ marginTop: "16px", background: "var(--s50)", borderRadius: "14px", padding: "16px 18px" }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div className="medal stampin" style={{ width: "36px", height: "36px" }}>
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 34 34"
                            fill="none"
                            stroke="#2E402C"
                            strokeWidth="3.500"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path className="tick" d="M8 17.500l6.500 6.500L26 11" />
                          </svg>
                        </div>
                        <p style={{ fontSize: "15px", fontWeight: "500", color: "var(--s800)" }}>Approved once</p>
                      </div>
                      <p style={{ marginTop: "4px", fontSize: "14px", lineHeight: "20px", color: "var(--ink)" }}>
                        <span className="sc-interp">{v.apr.done}</span>
                      </p>
                      <p className="mono" style={{ marginTop: "8px", fontSize: "12px", color: "var(--sub)" }}>
                        {v.apr.txUrl && (
                          <a href={v.apr.txUrl} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
                            tx <span className="sc-interp">{v.apr.tx}</span>
                          </a>
                        )}
                      </p>
                    </div>
                  </>
                )}
                {v.aprRejected && (
                  <>
                    <div
                      className="scr"
                      style={{ marginTop: "16px", background: "var(--surf2)", borderRadius: "14px", padding: "16px 18px" }}
                    >
                      <p style={{ fontSize: "15px", fontWeight: "500", color: "var(--ink2)" }}>Rejected</p>
                      <p style={{ marginTop: "4px", fontSize: "14px", lineHeight: "20px", color: "var(--ink)" }}>
                        <span className="sc-interp">{v.apr.closed}</span>
                      </p>
                    </div>
                  </>
                )}
              </div>
              <div className="card" style={{ padding: "20px 24px" }}>
                <h3 style={{ fontSize: "14px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>One-time link</h3>
                <p style={{ marginTop: "4px", fontSize: "13px", lineHeight: "18px", color: "var(--sub)" }}>
                  Open it on your phone to approve there. It works once.
                </p>
                <div style={{ marginTop: "12px", display: "flex", gap: "8px" }}>
                  <input
                    className="inp mono"
                    style={{ fontSize: "12px" }}
                    readOnly
                    value={v.apr.link}
                    aria-label="One-time approval link"
                  />
                  <button type="button" className="btn btn-s" onClick={v.copyLink}>
                    Copy
                  </button>
                </div>
                <a href={v.apr.path} className="btn btn-s" style={{ marginTop: "10px", width: "100%" }}>
                  Open the link as it looks on a phone
                </a>
              </div>
            </div>
          </div>
        )}
        <h2 style={{ marginTop: "40px", fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>
          Earlier decisions
        </h2>
        <div className="card" style={{ marginTop: "12px", padding: "8px 16px" }}>
          {v.noEarlier && <p style={{ padding: "12px 0", color: "var(--sub)" }}>None yet.</p>}
          {v.earlier.map((e, index) => (
            <div
              key={e.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "12px",
                alignItems: "center",
                padding: "12px 0",
                borderTop: index ? "1px solid var(--line)" : "0",
              }}
            >
              <div>
                <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>
                  <span className="sc-interp">{e.title}</span>{" "}
                  <span className="num">
                    <span className="sc-interp">{e.amountT}</span>
                  </span>
                </p>
                <p style={{ fontSize: "13px", color: "var(--sub)" }}>
                  <span className="sc-interp">{e.note}</span>
                </p>
              </div>
              <span className={e.badgeCls}>
                <span className="sc-interp">{e.badge}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
