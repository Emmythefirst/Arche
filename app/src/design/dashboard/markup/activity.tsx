// The design's markup for this part of the app.
import { Fragment } from "react";
import type { View } from "../view";

export function Activity({ v }: { v: View }) {
  return (
    <>
      <div className="page">
        <p className="eyebrow">Activity</p>
        <h1 style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}>
          All activity
        </h1>
        <p style={{ marginTop: "6px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
          Every payment and every refused attempt, in plain words.
        </p>
        <div
          style={{
            marginTop: "24px",
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div className="seg" role="group" aria-label="Filter by result">
            <button type="button" className={v.fAllCls} onClick={v.fAll}>
              {"All "}
              <span className="sc-interp">{v.cAll}</span>
            </button>
            <button type="button" className={v.fPaidCls} onClick={v.fPaid}>
              {"Paid "}
              <span className="sc-interp">{v.cPaid}</span>
            </button>
            <button type="button" className={v.fBlkCls} onClick={v.fBlk}>
              {"Blocked "}
              <span className="sc-interp">{v.cBlk}</span>
            </button>
          </div>
          <div style={{ minWidth: "240px" }}>
            <label htmlFor="mf" className="lab" style={{ position: "absolute", left: "-9999px" }}>
              Mandate
            </label>
            <select id="mf" className="inp" value={v.mfilter} onChange={v.setMF}>
              <option value="all">All mandates</option>
              {v.mandateOpts.map((o, index) => (
                <Fragment key={o.id ?? index}>
                  <option value={o.id}>{o.name}</option>
                </Fragment>
              ))}
            </select>
          </div>
        </div>
        <div className="card" style={{ marginTop: "16px", padding: "8px 12px" }}>
          {v.rows.map((r, index) => (
            <Fragment key={r.id ?? index}>
              <div className={r.cls} style={{ borderBottom: "1px solid var(--line)", borderRadius: "8px" }}>
                <button type="button" className="rbtn" onClick={r.toggle} aria-expanded={r.open}>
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
                        fontSize: "13px",
                        color: "var(--sub)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <span className="sc-interp">{r.short}</span>
                    </p>
                  </div>
                  <span className={r.badgeCls} style={{ flex: "none" }}>
                    <span className="sc-interp">{r.badge}</span>
                  </span>
                  <div style={{ textAlign: "right", minWidth: "64px" }}>
                    <p className="num" style={{ fontSize: "14px", fontWeight: "500", color: r.amtColor }}>
                      <span className="sc-interp">{r.amtT}</span>
                    </p>
                    <p className="num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                      <span className="sc-interp">{r.t}</span>
                    </p>
                  </div>
                  <svg
                    className="chev"
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ transform: `rotate(${r.rot}deg)` }}
                  >
                    <path d="M6 3.500l4.500 4.500L6 12.500" />
                  </svg>
                </button>
                <div className="acc" style={{ gridTemplateRows: r.rows }}>
                  <div>
                    <div
                      style={{
                        margin: "0 8px 14px 48px",
                        background: "var(--surf)",
                        borderRadius: "14px",
                        padding: "16px 18px",
                        opacity: r.op,
                        transition: "opacity 320ms var(--ease)",
                      }}
                    >
                      <p style={{ fontSize: "14px", lineHeight: "22px", color: "var(--ink2)" }}>
                        <span className="sc-interp">{r.text}</span>
                      </p>
                      {r.isBlk && (
                        <>
                          <p
                            style={{
                              marginTop: "10px",
                              fontSize: "14px",
                              lineHeight: "20px",
                              color: "#B42318",
                              fontWeight: "500",
                            }}
                          >
                            {"Refused because: "}
                            <span className="sc-interp">{r.rule}</span>
                          </p>
                        </>
                      )}
                      <div
                        style={{
                          marginTop: "12px",
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "6px 16px",
                          fontSize: "13px",
                          color: "var(--sub)",
                        }}
                      >
                        <span>
                          {"Mandate: "}
                          <strong style={{ fontWeight: "500", color: "var(--ink2)" }}>
                            <span className="sc-interp">{r.mand}</span>
                          </strong>
                        </span>
                        <span>
                          {"Service: "}
                          <span className={r.trustCls}>
                            <span className="sc-interp">{r.trust}</span>
                          </span>
                        </span>
                        {r.hasTx && (
                          <>
                            <span>
                              {"Transaction: "}
                              <span className="mono" style={{ color: "var(--ink2)" }}>
                                <a href={r.txUrl} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
                                  <span className="sc-interp">{r.tx}</span>
                                </a>
                              </span>
                            </span>
                          </>
                        )}
                        {r.asked && (
                          <>
                            <span className="badge b-warn">Approval requested</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Fragment>
          ))}
          {v.noRows && (
            <>
              <div style={{ textAlign: "center", padding: "40px" }}>
                <p style={{ fontSize: "16px", fontWeight: "500", color: "var(--ink2)" }}>No receipts match</p>
                <p style={{ marginTop: "4px", color: "var(--sub)" }}>Try another filter.</p>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
