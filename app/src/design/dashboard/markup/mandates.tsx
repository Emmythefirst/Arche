// Mandates, as passes: each is a ticket an agent holds (who, what is left, until when, and where it can pay).
// Opening one shows its limits, services, receipts and the owner's buttons in a window.
import { Fragment } from "react";
import type { View } from "../view";

const Ticket = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 6.500A1.500 1.500 0 0 1 4.500 5h11A1.500 1.500 0 0 1 17 6.500V8a2 2 0 0 0 0 4v1.500a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 3 13.500V12a2 2 0 0 0 0-4zM12 5v10" />
  </svg>
);

export function Mandates({ v }: { v: View }) {
  return (
    <div className="page mandates">
      <h1 className="pt" style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}>
        Money for a purpose
      </h1>
      <p className="lead">Each mandate is a pass: one task, one budget, one deadline. Your agent can spend inside it and nowhere else.</p>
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
        {v.showDrafts && (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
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
          <div className="passes">
            {v.listRows.map((m) => (
              <button key={m.id} type="button" className={m.cls} onClick={m.pick} aria-haspopup="dialog" aria-label={`Open ${m.name}`}>
                <span className="pass-top">
                  <span className="pass-brand">
                    <svg width="20" height="20" viewBox="0 0 26 26" fill="none" aria-hidden="true">
                      <rect width="26" height="26" rx="8" fill="#445941" />
                      <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.200" strokeLinecap="round" />
                      <circle cx="13" cy="13" r="1.800" fill="#EBFDE8" />
                    </svg>
                    arche
                  </span>
                  <span className={m.badgeCls}>
                    <span className="dot" />
                    {m.badge}
                  </span>
                </span>
                <span className="pass-who">
                  <span className="pass-av" aria-hidden="true">{m.initial}</span>
                  <span className="pass-t">
                    <span className="pass-name">{m.name}</span>
                    <span className="pass-sub">{m.live ? `${m.agent} can spend this` : `Held by ${m.agent}`}</span>
                  </span>
                </span>
                <span className="pass-figs">
                  <span>
                    <span className="pass-l">{m.live ? "Left to spend" : "Spent"}</span>
                    <span className="pass-n num">{m.live ? m.leftT : m.spentT}</span>
                  </span>
                  <span>
                    <span className="pass-l">Budget</span>
                    <span className="pass-n num">{m.budgetT}</span>
                  </span>
                  <span>
                    <span className="pass-l">{m.live ? "Ends in" : "Ended"}</span>
                    <span className={`pass-n num${m.live ? "" : " words"}`}>{m.endsT}</span>
                  </span>
                </span>
                {m.live && (
                  <span className="meter" aria-hidden="true">
                    <i style={{ width: `${m.remainPct}%` }} />
                  </span>
                )}
                <span className="pass-stub">
                  <span>{m.where}</span>
                  <b>Open</b>
                </span>
              </button>
            ))}
            {v.noList && (
              <div className="card empty wide">
                <span className="empty-i">
                  <Ticket size={24} />
                </span>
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
        )}
        {v.passOpen && <PassWindow v={v} />}
    </div>
  );
}

/** One pass, opened: what it allows, where, what happened, and the owner's buttons. */
function PassWindow({ v }: { v: View }) {
  return (
    <div className="scrim" onMouseDown={v.closePass}>
      <div className="modal passwin" role="dialog" aria-modal="true" aria-label={v.sel.name} onMouseDown={(event) => event.stopPropagation()}>
        <div className="pw-head">
          <span className={v.sel.badgeCls}>
            <span className="dot" />
            {v.sel.badge}
          </span>
          <button type="button" className="round sm" onClick={v.closePass} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M5 5l10 10M15 5 5 15" />
            </svg>
          </button>
        </div>
        <h2 className="pw-name">{v.sel.name}</h2>
        <p className="pass-sub">{v.sel.agent}</p>

        <div className="pw-box">
          <p className="pass-l">{v.sel.canAct ? "Left to spend" : "Spent"}</p>
          <p className="pw-n num">{v.sel.canAct ? v.sel.remainT : v.sel.spentT}</p>
          <p className="pass-sub num">
            {v.sel.canAct ? `of ${v.sel.budgetT}, ${v.sel.spentT} spent` : `of a ${v.sel.budgetT} budget`}
          </p>
          <div className="meter" style={{ marginTop: "12px" }}>
            <i style={{ width: `${v.sel.canAct ? 100 - v.sel.pct : v.sel.pct}%` }} />
          </div>
        </div>

        <div style={{ marginTop: "12px" }}>
          <div className="kv">
            <span>Each payment</span>
            <span className="num">Up to {v.sel.maxT}</span>
          </div>
          <div className="kv">
            <span>{v.sel.canAct ? "Ends on its own" : "How it ended"}</span>
            <span>{v.sel.endsText}</span>
          </div>
          <div className="kv">
            <span>Change its own limits</span>
            <span>Only you</span>
          </div>
        </div>

        <p className="pw-h">Allowed services</p>
        {v.selMerch.map((s) => (
          <div key={s.id} className="pw-row">
            <span className="pw-t">
              <span>{s.n}</span>
              <small>{s.d}</small>
            </span>
            <span className={s.cls}>{s.trust}</span>
          </div>
        ))}

        <p className="pw-h">Receipts</p>
        {v.selRcpts.map((r) => (
          <div key={r.id} className="pw-row">
            <span className="ic" style={{ width: "24px", height: "24px", background: r.icBg }}>
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke={r.isPaid ? "#2E402C" : "#B42318"} strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={r.isPaid ? "M3 8.500l3.200 3L13 4.500" : "M4 4l8 8M12 4l-8 8"} />
              </svg>
            </span>
            <span className="pw-t">
              <span>{r.title}</span>
              <small>
                {r.verb} · {r.t}
              </small>
            </span>
            <span className="num" style={{ fontWeight: "500", color: r.amtColor }}>
              {r.amtT}
            </span>
          </div>
        ))}
        {v.noSelRcpts && <p className="pass-sub">No payments yet.</p>}

        {v.sel.canAct && (
          <Fragment>
            {v.notConfirming && (
              <div className="pw-acts">
                <button type="button" className="btn btn-p btn-xl" onClick={v.askDone}>
                  Mark as done
                </button>
                <div className="pw-two">
                  <button type="button" className="btn btn-s" onClick={v.askChange}>
                    Change
                  </button>
                  <button type="button" className="btn btn-do" onClick={v.askEnd}>
                    End early
                  </button>
                </div>
              </div>
            )}
            {v.confirming && (
              <div className="pw-confirm">
                <p>{v.confirmText}</p>
                <div style={{ marginTop: "12px", display: "flex", gap: "8px" }}>
                  <button type="button" className="btn btn-d" onClick={v.confirmGo}>
                    {v.confirmLabel}
                  </button>
                  <button type="button" className="btn btn-s" onClick={v.confirmCancel}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
            <p className="pw-note">A contract cannot tell whether the task is finished. Marking it done is your call, and it removes the rule.</p>
          </Fragment>
        )}
      </div>
    </div>
  );
}
