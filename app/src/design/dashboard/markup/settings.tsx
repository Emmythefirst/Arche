"use client";

/**
 * Settings: who this account is, how amounts are shown, the assistants and tokens that
 * reach it, and the way out. Laid out as groups of rows, each with a round icon.
 */
import { useState, type ReactNode } from "react";
import type { View } from "../view";

const ic = (children: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const I = {
  key: ic(<><circle cx="7" cy="10" r="3" /><path d="M10 10h7M14 10v3" /></>),
  net: ic(<><circle cx="10" cy="10" r="7" /><path d="M3 10h14M10 3c2.500 2.200 2.500 11.800 0 14M10 3c-2.500 2.200-2.500 11.800 0 14" /></>),
  shield: ic(<path d="M10 3 4.500 5.500v4c0 3.200 2.300 5.800 5.500 7 3.200-1.200 5.500-3.800 5.500-7v-4L10 3Z" />),
  money: ic(<path d="M3 6.500h14v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8ZM3 6.500l10-3v3M13.500 11h.01" />),
  coin: ic(<><circle cx="10" cy="10" r="7" /><path d="M12.500 7.500c-.5-.7-1.500-1-2.500-1-1.400 0-2.500.7-2.500 1.800 0 2.400 5 1.200 5 3.500 0 1.100-1.100 1.900-2.500 1.900-1.100 0-2-.4-2.600-1.100M10 5v1.500M10 13.500V15" /></>),
  bot: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /><path d="M20 3v4" /><path d="M22 5h-4" /><path d="M4 17v2" /><path d="M5 18H3" /></svg>,
  token: ic(<><circle cx="7" cy="10" r="3" /><path d="M10 10h7M14 10v3" /></>),
  link: ic(<><path d="M9 11a3 3 0 0 0 4 0l2.500-2.500a3 3 0 0 0-4-4L10.500 5.500" /><path d="M11 9a3 3 0 0 0-4 0L4.500 11.500a3 3 0 0 0 4 4l1-1" /></>),
  book: ic(<path d="M4 4.500A1.500 1.500 0 0 1 5.500 3H16v12H5.500A1.500 1.500 0 0 0 4 16.500v-12ZM4 16.500A1.500 1.500 0 0 0 5.500 18H16" />),
  help: ic(<><circle cx="10" cy="10" r="7" /><path d="M8 8a2 2 0 1 1 2.800 1.800c-.6.300-.8.700-.8 1.200M10 13.500h.01" /></>),
  sun: ic(<><circle cx="10" cy="10" r="3.500" /><path d="M10 2.500v1.500M10 16v1.500M2.500 10H4M16 10h1.500M4.700 4.700l1 1M14.300 14.300l1 1M15.300 4.700l-1 1M5.700 14.300l-1 1" /></>),
  eye: ic(<><path d="M2.500 10s2.800-5 7.500-5 7.500 5 7.500 5-2.800 5-7.500 5-7.500-5-7.500-5Z" /><path d="m3.500 16.500 13-13" /></>),
  trash: ic(<path d="M4.500 6h11M8 6V4.500h4V6M6 6l.6 9.500a1 1 0 0 0 1 .9h4.800a1 1 0 0 0 1-.9L14 6" />),
  out: ic(<path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M12 7l3 3-3 3M15 10H8" />),
  copy: ic(<><rect x="7" y="7" width="9" height="9" rx="2" /><path d="M13 7V5.500A1.500 1.500 0 0 0 11.500 4h-6A1.500 1.500 0 0 0 4 5.500v6A1.500 1.500 0 0 0 5.500 13H7" /></>),
};
/** A round flag, or the symbol (or an icon) in the same circle when the currency has none. */
function Flag({ flag, fallback }: { flag?: string; fallback: ReactNode }) {
  return flag ? <img className="sic flag" src={`/flags/${flag}.svg`} alt="" width={38} height={38} loading="lazy" /> : <span className="sic">{fallback}</span>;
}
const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m8 5 5 5-5 5" />
  </svg>
);
const External = () => (
  <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 13 13 7M8 7h5v5" />
  </svg>
);

interface RowProps {
  icon: ReactNode;
  title: string;
  desc?: ReactNode;
  value?: ReactNode;
  onClick?: () => void;
  href?: string;
}

/** One row: a round icon, a title and a line under it, and a value or arrow on the right. */
function Row({ icon, title, desc, value, onClick, href }: RowProps) {
  const body = (
    <>
      <span className="sic">{icon}</span>
      <span className="srow-t">
        <span className="srow-a">{title}</span>
        {desc && <span className="srow-b">{desc}</span>}
      </span>
      {value && <span className="srow-v">{value}</span>}
      {href ? <External /> : onClick ? <Chevron /> : null}
    </>
  );
  if (href) {
    return (
      <a className="srow" href={href} target="_blank" rel="noreferrer">
        {body}
      </a>
    );
  }
  if (onClick) {
    return (
      <button type="button" className="srow" onClick={onClick}>
        {body}
      </button>
    );
  }
  return <div className="srow">{body}</div>;
}

const Group = ({ title, children, note }: { title: string; children: ReactNode; note?: string }) => (
  <section className="sgroup">
    <h2 className="sgroup-t">{title}</h2>
    <div className="card slist">{children}</div>
    {note && <p className="sgroup-n">{note}</p>}
  </section>
);

function Window({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="scrim" onMouseDown={onClose}>
      <div className="modal swin" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(event) => event.stopPropagation()}>
        <div className="receive-h">
          <h2>{title}</h2>
          <button type="button" className="round sm" onClick={onClose} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M5 5l10 10M15 5 5 15" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Settings({ v }: { v: View }) {
  const [currency, setCurrency] = useState(false);
  const [search, setSearch] = useState("");
  const [token, setToken] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [typed, setTyped] = useState("");
  const initial = (v.accountTitle.trim()[0] ?? "A").toUpperCase();
  const explorer = `https://stellar.expert/explorer/testnet/${v.moneyAddress.startsWith("C") ? "contract" : "account"}/${v.moneyAddress}`;
  const leaving = v.signerActionLabel !== "Connect wallet";
  const connect = v.assistantTools;

  return (
    <div className="page settings">
      <h1>Settings</h1>

      <div className="card tkt">
        <div className="tkt-top">
          <span className="avatar big" aria-hidden="true">{initial}</span>
          <div style={{ minWidth: "0" }}>
            <h2 className="tkt-n">{v.accountTitle}</h2>
            <p className="tkt-s">{v.signerText}</p>
          </div>
        </div>
        <div className="tkt-btns">
          <button type="button" className="btn btn-s" onClick={v.openReceive}>Receive money</button>
        </div>
        <div className="tkt-sep" aria-hidden="true" />
        <div className="tkt-bot">
          <div style={{ minWidth: "0" }}>
            <p className="tkt-l">Account address on Stellar</p>
            <p className="mono tkt-a">{v.accountKey}</p>
          </div>
          <button type="button" className="btn btn-s" onClick={v.copyAddress}>{I.copy}Copy</button>
        </div>
      </div>

      <Group title="Account">
        <Row icon={I.key} title="Signed in with" value={v.signMethod} />
        <Row icon={I.net} title="Network" desc="Nothing here is real money." value="Stellar testnet" />
        {v.showSecurity && (
          <Row icon={I.shield} title="Passkeys and backup" desc="See who can sign for this account, and add a backup." onClick={v.goSec} />
        )}
      </Group>

      <Group
        title="Preferences"
        note="Your balance is held in USDC, a dollar stablecoin on Stellar, always 1 to 1 with the dollar. The currency you pick only changes how amounts are shown."
      >
        <Row icon={<Flag flag={v.currencies.find((choice) => choice.code === v.currency)?.flag} fallback={I.coin} />} title="Display currency" desc="Only changes how amounts are shown." value={v.currency} onClick={() => setCurrency(true)} />
        <div className="srow">
          <span className="sic">{I.sun}</span>
          <span className="srow-t">
            <span className="srow-a">Appearance</span>
            <span className="srow-b">For Arche on this device.</span>
          </span>
          <div className="seg" role="group" aria-label="Appearance">
            {(["light", "dark", "system"] as const).map((choice) => (
              <button key={choice} type="button" className={v.theme === choice ? "on" : ""} aria-pressed={v.theme === choice} onClick={() => v.setTheme(choice)}>
                {choice.charAt(0).toUpperCase() + choice.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </Group>

      <Group title="Money">
        <Row icon={I.money} title="Add money or send out" desc="Get test money, receive USDC, or send it to another address." onClick={v.goMoney} />
      </Group>

      {connect && (
        <>
          <Group title="Connected apps">
            <Row
              icon={I.bot}
              title={connect.liveCount === 0 ? "No apps connected" : `${connect.liveCount} ${connect.liveCount === 1 ? "app" : "apps"} connected`}
              desc="Connect Claude, ChatGPT or another assistant. It can propose mandates and ask for approvals, and it can only spend inside a mandate you approve."
              onClick={v.goAg}
            />
          </Group>
          <Group title="Access tokens">
            <div className="srow">
              <span className="sic">{I.token}</span>
              <span className="srow-t">
                <span className="srow-a">For assistants and bots that can’t sign in</span>
                <span className="srow-b">Like a script that calls Arche. It spends only inside a mandate you approve.</span>
              </span>
              <button type="button" className="btn btn-s" onClick={() => setToken(true)}>Create token</button>
            </div>
          </Group>
        </>
      )}

      <Group title="Security and privacy">
        <Row icon={I.link} title="Your account on Stellar Expert" desc={<span className="mono">{v.accountKey}</span>} href={explorer} />
        <div className="srow">
          <span className="sic">{I.eye}</span>
          <span className="srow-t">
            <span className="srow-a">Hide amounts</span>
            <span className="srow-b">Masks your balance and amounts on this device.</span>
          </span>
          <button type="button" role="switch" aria-checked={v.hideAmounts} aria-label="Hide amounts" className={`switch${v.hideAmounts ? " on" : ""}`} onClick={v.toggleHide}>
            <span />
          </button>
        </div>
      </Group>

      <Group title="Help">
        <Row icon={I.book} title="How Arche works" href="/#how" />
        <Row icon={I.shield} title="Why your money is safe" href="/#safe" />
        <Row icon={I.help} title="Questions and answers" href="/#faq" />
      </Group>

      <button type="button" className={`signout${leaving ? " out" : ""}`} onClick={v.signerAction}>
        {I.out}
        {v.signerActionLabel}
      </button>
      {leaving && <p className="signout-n">Your account stays safe on Stellar. Sign back in any time.</p>}
      {v.showSecurity && (
        <p style={{ textAlign: "center", marginTop: "14px" }}>
          <button type="button" className="textbtn" onClick={() => setRemoving(true)}>Delete account</button>
        </p>
      )}

      {currency && (
        <Window
          title="Display currency"
          onClose={() => {
            setCurrency(false);
            setSearch("");
          }}
        >
          <input
            className="inp"
            style={{ marginTop: "14px" }}
            placeholder="Search currencies"
            aria-label="Search currencies"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoFocus
          />
          <div className="curlist">
            {v.currencies
              .filter((choice) => `${choice.name} ${choice.code}`.toLowerCase().includes(search.trim().toLowerCase()))
              .map((choice) => (
                <button
                  key={choice.code}
                  type="button"
                  className="cur"
                  disabled={!choice.available}
                  onClick={() => {
                    v.setCurrency(choice.code);
                    setCurrency(false);
                    setSearch("");
                  }}
                >
                  <Flag flag={choice.flag} fallback={choice.symbol.trim()} />
                  <span className="srow-t">
                    <span className="srow-a">{choice.name}</span>
                    <span className="srow-b">
                      {choice.code}
                      {!choice.available && " · rate unavailable right now"}
                    </span>
                  </span>
                  {choice.code === v.currency && (
                    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Selected">
                      <path d="M3 8.500l3.200 3L13 4.500" />
                    </svg>
                  )}
                </button>
              ))}
          </div>
        </Window>
      )}

      {removing && (
        <Window
          title="Delete your account?"
          onClose={() => {
            setRemoving(false);
            setTyped("");
          }}
        >
          <p className="receive-p" style={{ textAlign: "left", marginTop: "12px" }}>
            This removes your account from Arche: your mandates, receipts, drafts, passkeys and connected apps, and your sign-in. It cannot be undone here.
          </p>
          <p className="receive-p" style={{ textAlign: "left", marginTop: "8px" }}>
            Your account itself stays on Stellar, and so does anything left in it. Nobody could reach that money from Arche, so it has to be empty first. Mandates on Stellar end on their own.
          </p>
          {v.balanceEmpty ? (
            <>
              <label className="lab" htmlFor="del-word" style={{ marginTop: "16px" }}>Type delete to confirm</label>
              <input id="del-word" className="inp" autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} />
              <button
                type="button"
                className="btn btn-d btn-xl"
                style={{ width: "100%", marginTop: "16px" }}
                disabled={typed.trim().toLowerCase() !== "delete"}
                onClick={() => v.deleteAccount(typed)}
              >
                Delete my account
              </button>
            </>
          ) : (
            <div className="delwarn" role="status">
              <p>Your account still holds {v.balanceT}. To delete it, send all of it out first.</p>
              <button
                type="button"
                className="btn btn-p"
                onClick={() => {
                  setRemoving(false);
                  v.goMoney();
                }}
              >
                Go to Money
              </button>
            </div>
          )}
        </Window>
      )}

      {token && connect && (
        <Window
          title={connect.newToken ? "Your access token" : "Create an access token"}
          onClose={() => {
            setToken(false);
            if (connect.newToken) connect.hideToken();
          }}
        >
          {connect.newToken ? (
            <>
              <p className="receive-p" style={{ textAlign: "left" }}>Copy it now. It is shown once.</p>
              <p className="mono tokenbox">{connect.newToken}</p>
              <button type="button" className="btn btn-p btn-xl" style={{ width: "100%" }} onClick={connect.copyToken}>Copy token</button>
            </>
          ) : (
            <>
              <label className="lab" htmlFor="tk-name" style={{ marginTop: "14px" }}>Name</label>
              <input id="tk-name" className="inp" placeholder="My bot" value={connect.tokenName} onChange={connect.setTokenName} maxLength={40} />
              <p className="sgroup-n" style={{ marginTop: "6px" }}>So you know what it’s for when you see it in the list.</p>
              <p className="lab" style={{ marginTop: "14px" }}>Lasts</p>
              <div style={{ display: "flex", gap: "8px" }}>
                {[7, 30, 90].map((days) => (
                  <button
                    key={days}
                    type="button"
                    className={`chip${connect.tokenDays === days ? " on" : ""}`}
                    onClick={() => connect.setTokenDays({ target: { value: String(days) } })}
                  >
                    {days} days
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-p btn-xl"
                style={{ width: "100%", marginTop: "18px" }}
                disabled={!connect.tokenName.trim()}
                onClick={connect.makeToken}
              >
                Create token
              </button>
            </>
          )}
        </Window>
      )}
    </div>
  );
}
