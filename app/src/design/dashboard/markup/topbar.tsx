"use client";

/**
 * The bar across the top: the mark, the four main screens in a floating pill, the agents,
 * the account's address as a QR code to receive money, and the profile menu that holds
 * everything else. It owns whether the menu and the receive window are open.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { View } from "../view";

const icon = (children: ReactNode, size = 18) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const HOME = icon(<path d="M3 8.5 10 3l7 5.5V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />);
const MANDATES = icon(<path d="M3 6.500A1.500 1.500 0 0 1 4.500 5h11A1.500 1.500 0 0 1 17 6.500V8a2 2 0 0 0 0 4v1.500a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 3 13.500V12a2 2 0 0 0 0-4zM12 5v10" />);
const APPROVALS = icon(<><circle cx="10" cy="10" r="7" /><path d="M7 10.300l2.200 2.200L13.200 8" /></>);
const ACTIVITY = icon(<path d="M4 6h12M4 10h12M4 14h8" />);
// Lucide's sparkles icon (ISC licence), the usual sign for an assistant.
const AGENT = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /><path d="M20 3v4" /><path d="M22 5h-4" /><path d="M4 17v2" /><path d="M5 18H3" /></svg>;
const QR = icon(<path d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h2.500v2.500H12zM16 12h1M12 16.500h1M15 15v2h2" />, 18);
const MONEY = icon(<path d="M3.500 6.500h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2ZM3.500 6.500l9-3v3M13.500 11.500h.01" />);
const DRY = icon(<path d="M7 4h6M8 4v4.500L4.500 15a1 1 0 0 0 .9 1.500h9.200a1 1 0 0 0 .9-1.500L12 8.500V4" />);
const SHIELD = icon(<path d="M10 3 4.500 5.500v4c0 3.200 2.300 5.800 5.500 7 3.200-1.200 5.500-3.800 5.500-7v-4L10 3Z" />);
const SEARCH = icon(<><circle cx="9" cy="9" r="5.500" /><path d="m13.200 13.200 3.300 3.300" /></>);
const BELL = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" /></svg>;
const BOLT = icon(<path d="M11 3 5 11h4l-1 6 6-8h-4l1-6Z" />);
const PAUSE = icon(<path d="M7 4v12M13 4v12" />);
const PLAY = icon(<path d="M6 4l10 6-10 6V4Z" />);
const COG = icon(<><circle cx="10" cy="10" r="2.500" /><path d="M10 3v1.800M10 15.200V17M3 10h1.800M15.200 10H17M5 5l1.300 1.300M13.700 13.700 15 15M15 5l-1.300 1.300M6.300 13.700 5 15" /></>);
const OUT = icon(<path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M12 7l3 3-3 3M15 10H8" />);
const COPY = icon(<><rect x="7" y="7" width="9" height="9" rx="2" /><path d="M13 7V5.500A1.500 1.500 0 0 0 11.500 4h-6A1.500 1.500 0 0 0 4 5.500v6A1.500 1.500 0 0 0 5.500 13H7" /></>, 15);

export function TopBar({ v }: { v: View }) {
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [bell, setBell] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);

  // The menu closes when anything else is clicked, or on Escape.
  useEffect(() => {
    if (!menu && !bell) return;
    const away = (event: MouseEvent) => {
      if (menu && menuRef.current && !menuRef.current.contains(event.target as Node)) setMenu(false);
      if (bell && bellRef.current && !bellRef.current.contains(event.target as Node)) setBell(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        setBell(false);
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [menu, bell]);

  /** Runs a menu choice and closes the menu. */
  const pick = (run: () => void) => () => {
    setMenu(false);
    run();
  };
  /** What wants a look: payments waiting for a decision, and the warnings that have not been dismissed. */
  const notices = v.nWaiting + v.warns.length;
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
            {v.hasWaiting && <b className="pn-n num">{v.nWaiting}</b>}
          </button>
          <button type="button" className={`pn ${v.onAct}`} onClick={v.goAct} aria-current={v.curAct}>
            {ACTIVITY}
            <span>Activity</span>
          </button>
        </nav>

        <div className="tb-right">
          <button type="button" className={`round agent ${v.onAg}`} onClick={v.goAg} aria-label="Agents" title="Agents">
            {AGENT}
          </button>
          <button type="button" className="qa" onClick={v.openCmd} aria-label="Open quick actions" title="Quick actions (Ctrl or ⌘ + K)">
            {SEARCH}
            <span className="qa-t">Quick actions</span>
            <span className="kbd qa-k">⌘K</span>
          </button>
          <div ref={bellRef} className="menu-wrap bell-wrap">
            <button
              type="button"
              className="round"
              onClick={() => {
                setMenu(false);
                setBell(!bell);
              }}
              aria-label={notices > 0 ? `Notifications, ${notices} new` : "Notifications"}
              aria-haspopup="dialog"
              aria-expanded={bell}
              title="Notifications"
            >
              {BELL}
              {notices > 0 && <b className="bell-n num">{notices > 9 ? "9+" : notices}</b>}
            </button>
            {bell && (
              <div className="menu bellp" role="dialog" aria-label="Notifications">
                <p className="menu-t bell-h">Notifications</p>
                {v.hasPending && (
                  <button
                    type="button"
                    className="bn"
                    onClick={() => {
                      setBell(false);
                      v.goApp();
                    }}
                  >
                    <span className="badge b-warn">Waiting for you</span>
                    <span className="bn-t">{v.waitingTitle}</span>
                    <span className="bn-s">{v.waitingLine}</span>
                  </button>
                )}
                {v.draftNotes.map((draft) => (
                  <button
                    key={draft.id}
                    type="button"
                    className="bn"
                    onClick={() => {
                      setBell(false);
                      v.goApp();
                    }}
                  >
                    <span className="badge b-info">Mandate to approve</span>
                    <span className="bn-t">{draft.title}</span>
                    <span className="bn-s">{draft.line}</span>
                  </button>
                ))}
                {v.warns.map((warning) => (
                  <div key={warning.id} className="bn static">
                    <span className="badge b-warn">{warning.kind}</span>
                    <span className="bn-t">{warning.body}</span>
                    <span className="bn-s num">{warning.nums}</span>
                    <button type="button" className="btn btn-g bn-x" onClick={warning.dismiss} aria-label={warning.aria}>
                      Got it
                    </button>
                  </div>
                ))}
                {notices === 0 && <p className="bell-empty">You are all caught up. Nothing needs a look.</p>}
              </div>
            )}
          </div>
          <div ref={menuRef} className="menu-wrap">
            <button type="button" className="avatar" onClick={() => {
                setBell(false);
                setMenu(!menu);
              }} aria-label="Profile and more" aria-haspopup="menu" aria-expanded={menu}>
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
                <button type="button" role="menuitem" className="mi" onClick={pick(v.openReceive)}>{QR}Receive money</button>
                <button type="button" role="menuitem" className="mi" onClick={pick(v.goMoney)}>{MONEY}Add money or send out</button>
                <button type="button" role="menuitem" className="mi" onClick={pick(v.goDry)}>{DRY}Dry run</button>
                <button type="button" role="menuitem" className="mi" onClick={pick(v.goSettings)}>{COG}Settings</button>
                {v.paused ? (
                  <button type="button" role="menuitem" className="mi" onClick={pick(v.doResume)}>{PLAY}Resume spending</button>
                ) : (
                  <button type="button" role="menuitem" className="mi warn" onClick={pick(v.askPause)}>{PAUSE}Pause everything</button>
                )}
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

    </>
  );
}
