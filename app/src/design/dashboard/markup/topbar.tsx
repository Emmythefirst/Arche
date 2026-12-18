"use client";

/**
 * The bar across the top: the mark, the four main screens in a floating pill, the agents,
 * the account's address as a QR code to receive money, and the profile menu that holds
 * everything else. It owns whether the menu and the receive window are open.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { View } from "../view";
import { Qr } from "./qr";

const icon = (children: ReactNode, size = 18) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const HOME = icon(<path d="M3 8.5 10 3l7 5.5V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />);
const MANDATES = icon(<path d="M3 6.500A1.500 1.500 0 0 1 4.500 5h11A1.500 1.500 0 0 1 17 6.500V8a2 2 0 0 0 0 4v1.500a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 3 13.500V12a2 2 0 0 0 0-4zM12 5v10" />);
const APPROVALS = icon(<><circle cx="10" cy="10" r="7" /><path d="M7 10.300l2.200 2.200L13.200 8" /></>);
const ACTIVITY = icon(<path d="M4 6h12M4 10h12M4 14h8" />);
const AGENT = icon(<><rect x="4" y="6" width="12" height="9" rx="2.500" /><path d="M10 3v3M7.500 10v1M12.500 10v1" /></>);
const QR = icon(<path d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h2.500v2.500H12zM16 12h1M12 16.500h1M15 15v2h2" />, 18);
const MONEY = icon(<path d="M3.500 6.500h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2ZM3.500 6.500l9-3v3M13.500 11.500h.01" />);
const DRY = icon(<path d="M7 4h6M8 4v4.500L4.500 15a1 1 0 0 0 .9 1.500h9.200a1 1 0 0 0 .9-1.500L12 8.500V4" />);
const SHIELD = icon(<path d="M10 3 4.500 5.500v4c0 3.200 2.300 5.800 5.500 7 3.200-1.200 5.500-3.800 5.500-7v-4L10 3Z" />);
const BOLT = icon(<path d="M11 3 5 11h4l-1 6 6-8h-4l1-6Z" />);
const PAUSE = icon(<path d="M7 4v12M13 4v12" />);
const PLAY = icon(<path d="M6 4l10 6-10 6V4Z" />);
const OUT = icon(<path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M12 7l3 3-3 3M15 10H8" />);
const COPY = icon(<><rect x="7" y="7" width="9" height="9" rx="2" /><path d="M13 7V5.500A1.500 1.500 0 0 0 11.500 4h-6A1.500 1.500 0 0 0 4 5.500v6A1.500 1.500 0 0 0 5.500 13H7" /></>, 15);

export function TopBar({ v }: { v: View }) {
  const [menu, setMenu] = useState(false);
  const [receive, setReceive] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // The menu closes when anything else is clicked, or on Escape.
  useEffect(() => {
    if (!menu && !receive) return;
    const away = (event: MouseEvent) => {
      if (menu && menuRef.current && !menuRef.current.contains(event.target as Node)) setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        setReceive(false);
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [menu, receive]);

  /** Runs a menu choice and closes the menu. */
  const pick = (run: () => void) => () => {
    setMenu(false);
    run();
  };
  const initial = (v.accountTitle.trim()[0] ?? "A").toUpperCase();

  return (
    <>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Arche home page">
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <rect width="26" height="26" rx="8" fill="#445941" />
            <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.200" strokeLinecap="round" />
            <circle cx="13" cy="13" r="1.800" fill="#EBFDE8" />
          </svg>
          <span>arche</span>
        </a>

        <nav className="pillnav" aria-label="Main">
          <button type="button" className={`pn ${v.onOv}`} onClick={v.goOv} aria-current={v.curOv}>
            {HOME}
            <span>Home</span>
          </button>
          <button type="button" className={`pn ${v.onMan}`} onClick={v.goMan} aria-current={v.curMan}>
            {MANDATES}
            <span>Mandates</span>
          </button>
          <button type="button" className={`pn ${v.onApp}`} onClick={v.goApp} aria-current={v.curApp}>
            {APPROVALS}
            <span>Approvals</span>
            {v.hasPending && <b className="pn-n num">{v.nPending}</b>}
          </button>
          <button type="button" className={`pn ${v.onAct}`} onClick={v.goAct} aria-current={v.curAct}>
            {ACTIVITY}
            <span>Activity</span>
          </button>
        </nav>

        <div className="tb-right">
          <button type="button" className={`round ${v.onAg}`} onClick={v.goAg} aria-label="Agents" title="Agents">
            {AGENT}
          </button>
          <div className="who">
            <span className="who-n">{v.accountTitle}</span>
            <button type="button" className="who-q" onClick={() => setReceive(true)} aria-label="Receive money: show the account's QR code" title="Receive money">
              {QR}
            </button>
          </div>
          <div ref={menuRef} className="menu-wrap">
            <button type="button" className="avatar" onClick={() => setMenu(!menu)} aria-label="Profile and more" aria-haspopup="menu" aria-expanded={menu}>
              {initial}
            </button>
            {menu && (
              <div className="menu" role="menu">
                <div className="menu-h">
                  <span className="avatar sm" aria-hidden="true">{initial}</span>
                  <div style={{ minWidth: "0" }}>
                    <p className="menu-t">{v.accountTitle}</p>
                    <p className="menu-s mono">{v.accountKey}</p>
                  </div>
                </div>
                <button type="button" role="menuitem" className="mi" onClick={pick(() => setReceive(true))}>{QR}Receive money</button>
                <button type="button" role="menuitem" className="mi" onClick={pick(v.goMoney)}>{MONEY}Add or send money</button>
                <button type="button" role="menuitem" className="mi" onClick={pick(v.goAg)}>{AGENT}Agents</button>
                <button type="button" role="menuitem" className="mi" onClick={pick(v.goDry)}>{DRY}Dry run</button>
                {v.showSecurity && (
                  <button type="button" role="menuitem" className="mi" onClick={pick(v.goSec)}>{SHIELD}Security</button>
                )}
                <button type="button" role="menuitem" className="mi" onClick={pick(v.openCmd)}>
                  {BOLT}Quick actions<span className="kbd">⌘K</span>
                </button>
                {v.paused ? (
                  <button type="button" role="menuitem" className="mi" onClick={pick(v.doResume)}>{PLAY}Resume spending</button>
                ) : (
                  <button type="button" role="menuitem" className="mi warn" onClick={pick(v.askPause)}>{PAUSE}Pause everything</button>
                )}
                <div className="menu-cur">
                  <span>Show amounts in</span>
                  <div className="seg" role="group" aria-label="Currency">
                    <button type="button" className={v.usdOn} onClick={v.setUsd} aria-pressed={v.usdAria}>USD</button>
                    <button type="button" className={v.ngnOn} onClick={v.setNgn} aria-pressed={v.ngnAria}>NGN</button>
                  </div>
                </div>
                <div className="menu-f">
                  <p>{v.signerText}</p>
                  {v.signerProblem && <p role="alert" className="menu-bad">{v.signerProblem}</p>}
                  {v.passkeyStart && (
                    <>
                      <button type="button" role="menuitem" className="mi" disabled={v.passkeyBusy} onClick={pick(v.createPasskeyAccount)}>Create account with a passkey</button>
                      <button type="button" role="menuitem" className="mi" disabled={v.passkeyBusy} onClick={pick(v.signInPasskey)}>Sign in with a passkey</button>
                    </>
                  )}
                  <button type="button" role="menuitem" className="mi" onClick={pick(v.signerAction)}>{OUT}{v.signerActionLabel}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {receive && (
        <div className="scrim" onMouseDown={() => setReceive(false)}>
          <div className="modal receive" role="dialog" aria-modal="true" aria-label="Receive money" onMouseDown={(event) => event.stopPropagation()}>
            <div className="receive-h">
              <h2>Receive</h2>
              <button type="button" className="round sm" onClick={() => setReceive(false)} aria-label="Close">
                {icon(<path d="M5 5l10 10M15 5 5 15" />, 16)}
              </button>
            </div>
            <p className="receive-p">Send USDC on the Stellar testnet to this account, or scan the code from a wallet app.</p>
            <div className="receive-q">
              <Qr text={v.moneyAddress} label="QR code of the account address" size={196} />
            </div>
            <button type="button" className="btn btn-p btn-xl" style={{ width: "100%" }} onClick={v.copyAddress}>
              {COPY}Copy address
            </button>
            <p className="receive-a mono">{v.moneyAddress}</p>
            <p className="receive-n">A wallet that can pay a contract address (one that starts with C) can send to it. Testnet only: nothing here is real money.</p>
            {v.testMoney && (
              <button type="button" className="btn btn-s" style={{ width: "100%", marginTop: "10px" }} disabled={v.gettingMoney} onClick={v.getTestMoney}>
                Get test money
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
