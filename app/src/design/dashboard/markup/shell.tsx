// The design's frame: sidebar, header, banners, and the screen in view.
import type { View } from "../view";
import { Overview } from "./overview";
import { Mandates } from "./mandates";
import { Activity } from "./activity";
import { Approvals } from "./approvals";
import { Agents } from "./agents";
import { DryRun } from "./dry-run";
import { Money } from "./money";
import { Security } from "./security";
import { CreateMandate } from "./create-mandate";
import { PauseDialog } from "./pause-dialog";
import { CommandPalette } from "./command-palette";

export function Shell({ v }: { v: View }) {
  return (
    <>
      <div style={{ minWidth: "320px", minHeight: "900px", display: "flex", flexWrap: "wrap", background: "#fff" }}>
        <aside
          style={{
            flex: "1 0 240px",
            maxWidth: "100%",
            background: "var(--surf)",
            borderRight: "1px solid var(--line)",
            padding: "16px 12px",
            display: "flex",
            flexDirection: "column",
            gap: "2px",
          }}
        >
          <div
            style={{ display: "flex", alignItems: "center", gap: "10px", height: "40px", padding: "0 6px", marginBottom: "12px" }}
          >
            <svg width="24" height="24" viewBox="0 0 26 26" fill="none" aria-hidden="true">
              <rect width="26" height="26" rx="8" fill="#445941" />
              <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="13" cy="13" r="1.8" fill="#EBFDE8" />
            </svg>
            <div style={{ lineHeight: "16px", minWidth: "0" }}>
              <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>
                <span className="sc-interp">{v.accountTitle}</span>
              </p>
              <p className="mono" style={{ fontSize: "11px", color: "var(--sub)" }}>
                <span className="sc-interp">{v.accountKey}</span>
              </p>
            </div>
          </div>
          <div style={{ padding: "0 6px", margin: "-6px 0 12px", fontSize: "12px", lineHeight: "16px", color: "var(--sub)" }}>
            <span className="sc-interp">{v.signerText}</span>{" "}
            <button
              type="button"
              style={{
                border: "0",
                background: "none",
                padding: "0",
                color: "var(--s700)",
                textDecoration: "underline",
                fontSize: "12px",
              }}
              onClick={v.signerAction}
            >
              <span className="sc-interp">{v.signerActionLabel}</span>
            </button>
            {v.passkeyStart && (
              <span style={{ display: "block", marginTop: "6px" }}>
                <button
                  type="button"
                  className="btn btn-p"
                  style={{ width: "100%", height: "32px", fontSize: "12px" }}
                  disabled={v.passkeyBusy}
                  onClick={v.createPasskeyAccount}
                >
                  Create account with a passkey
                </button>
                <button
                  type="button"
                  style={{ border: "0", background: "none", padding: "6px 0 0", color: "var(--s700)", textDecoration: "underline", fontSize: "12px" }}
                  disabled={v.passkeyBusy}
                  onClick={v.signInPasskey}
                >
                  Sign in with a passkey
                </button>
              </span>
            )}
            {v.signerProblem && (
              <p role="alert" style={{ marginTop: "4px", color: "#B42318" }}>
                {v.signerProblem}
              </p>
            )}
          </div>
          <nav aria-label="Main" style={{ position: "relative", display: "flex", flexDirection: "column", gap: "2px" }}>
            <div className="navpill" aria-hidden="true" style={{ transform: `translateY(${v.navY}px)` }} />
            <button type="button" className={`nav ${v.onOv}`} onClick={v.goOv} aria-current={v.curOv}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 8.5 10 3l7 5.5V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
              </svg>
              Overview
            </button>
            <button type="button" className={`nav ${v.onMan}`} onClick={v.goMan} aria-current={v.curMan}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6.500A1.500 1.500 0 0 1 4.500 5h11A1.500 1.500 0 0 1 17 6.500V8a2 2 0 0 0 0 4v1.500a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 3 13.500V12a2 2 0 0 0 0-4z" />
              </svg>
              Mandates
              <span className="cnt num">
                <span className="sc-interp">{v.nActive}</span>
              </span>
            </button>
            <button type="button" className={`nav ${v.onAct}`} onClick={v.goAct} aria-current={v.curAct}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 6h12M4 10h12M4 14h8" />
              </svg>
              Activity
            </button>
            <button type="button" className={`nav ${v.onApp}`} onClick={v.goApp} aria-current={v.curApp}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="7" />
                <path d="M7 10.300l2.200 2.200L13.200 8" />
              </svg>
              Approvals
              {v.hasPending && (
                <>
                  <span className="cnt hot num">
                    <span className="sc-interp">{v.nPending}</span>
                  </span>
                </>
              )}
            </button>
            <button type="button" className={`nav ${v.onAg}`} onClick={v.goAg} aria-current={v.curAg}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <rect x="4" y="6" width="12" height="9" rx="2.500" />
                <path d="M10 3v3M7.500 10v1M12.500 10v1" />
              </svg>
              Agents
            </button>
            <button type="button" className={`nav ${v.onDry}`} onClick={v.goDry} aria-current={v.curDry}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M7 4h6M8 4v4.500L4.500 15a1 1 0 0 0 .9 1.500h9.200a1 1 0 0 0 .9-1.500L12 8.500V4" />
              </svg>
              Dry run
            </button>
            <button type="button" className={`nav ${v.onMoney}`} onClick={v.goMoney} aria-current={v.curMoney}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3.500 6.500h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2ZM3.500 6.500l9-3v3M13.500 11.500h.01" />
              </svg>
              Money
            </button>
            {v.showSecurity && (
              <button type="button" className={`nav ${v.onSec}`} onClick={v.goSec} aria-current={v.curSec}>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M10 3 4.500 5.500v4c0 3.200 2.300 5.800 5.500 7 3.200-1.200 5.500-3.800 5.500-7v-4L10 3Z" />
                </svg>
                Security
              </button>
            )}
          </nav>
          <div style={{ marginTop: "auto", paddingTop: "24px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: "12px", padding: "12px 14px" }}>
              <p style={{ fontSize: "12px", color: "var(--sub)" }}>Balance</p>
              <p
                className="num"
                style={{
                  fontSize: "20px",
                  lineHeight: "26px",
                  fontWeight: "500",
                  letterSpacing: "-.015em",
                  color: "var(--ink2)",
                }}
              >
                <span className="sc-interp">{v.balanceT}</span>
              </p>
              <p style={{ fontSize: "12px", color: "var(--sub)" }}>Test USDC on Stellar</p>
            </div>
            <p style={{ fontSize: "12px", lineHeight: "16px", color: "var(--sub)", padding: "0 4px" }}>
              Testnet only. Test funds, spent at our own test services.
              {v.rateNote && <span> {v.rateNote}</span>}
            </p>
          </div>
        </aside>
        <div style={{ flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column" }}>
          {v.paused && (
            <>
              <div
                role="status"
                style={{
                  background: "#FFF1D6",
                  color: "#8A4B00",
                  padding: "12px 32px",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  borderBottom: "1px solid #F1D9A8",
                }}
              >
                <p style={{ fontSize: "14px", fontWeight: "500" }}>All spending is paused. No agent can pay until you resume.</p>
                <button type="button" className="btn btn-s" onClick={v.doResume}>
                  Resume spending
                </button>
              </div>
            </>
          )}
          {v.notice && (
            <div
              role="status"
              style={{
                padding: "10px 32px",
                background: "var(--surf2)",
                color: "var(--ink)",
                fontSize: "13px",
                borderBottom: "1px solid var(--line)",
              }}
            >
              {v.notice}
            </div>
          )}
          <header
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px 16px",
              padding: "12px 32px",
              borderBottom: "1px solid var(--line)",
              minHeight: "60px",
            }}
          >
            <p style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", letterSpacing: "-.01em", color: "var(--ink2)" }}>
              <span className="sc-interp">{v.screenTitle}</span>
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px" }}>
              <button type="button" className="btn btn-s" onClick={v.openCmd} aria-label="Open quick actions">
                {"Quick actions "}
                <span className="kbd">⌘K</span>
              </button>
              <div className="seg" role="group" aria-label="Currency">
                <button type="button" className={v.usdOn} onClick={v.setUsd} aria-pressed={v.usdAria}>
                  USD
                </button>
                <button type="button" className={v.ngnOn} onClick={v.setNgn} aria-pressed={v.ngnAria}>
                  NGN
                </button>
              </div>
              <button type="button" className="btn btn-do" onClick={v.askPause}>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.800"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M7 4v12M13 4v12" />
                </svg>
                Pause everything
              </button>
              <button type="button" className="btn btn-p" onClick={v.openCreate}>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M10 4v12M4 10h12" />
                </svg>
                New mandate
              </button>
            </div>
          </header>
          <main style={{ padding: "28px 32px 80px", maxWidth: "1160px", width: "100%" }}>
            {/* OVERVIEW */}
            {v.isOv && <Overview v={v} />}
            {/* MANDATES */}
            {v.isMan && <Mandates v={v} />}
            {/* ACTIVITY */}
            {v.isAct && <Activity v={v} />}
            {/* APPROVALS */}
            {v.isApp && <Approvals v={v} />}
            {/* AGENTS */}
            {v.isAg && <Agents v={v} />}
            {/* DRY RUN */}
            {v.isDry && <DryRun v={v} />}
            {/* SECURITY */}
            {v.isMoney && <Money v={v} />}
            {v.isSec && <Security v={v} />}
          </main>
        </div>
        {/* CREATE MANDATE */}
        {v.create && <CreateMandate v={v} />}
        {/* PAUSE CONFIRM */}
        {v.confirmPause && <PauseDialog v={v} />}
        {v.cmd && <CommandPalette v={v} />}
        {v.paused && (
          <>
            <div className="pausebar" aria-hidden="true" />
          </>
        )}
        {v.hasToast && (
          <>
            <div className="toast" role="status">
              <span className="sc-interp">{v.toast}</span>
            </div>
          </>
        )}
      </div>
    </>
  );
}
