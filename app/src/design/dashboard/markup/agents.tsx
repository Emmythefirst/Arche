// The design's markup for this part of the app.
import { Fragment } from "react";
import type { View } from "../view";

export function Agents({ v }: { v: View }) {
  return (
    <>
      <div className="page">
        <p className="eyebrow">Agents</p>
        <h1 style={{ fontSize: "32px", lineHeight: "36px", fontWeight: "500", letterSpacing: "-.025em", color: "var(--ink2)" }}>
          What your agents did
        </h1>
        <p style={{ marginTop: "6px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
          A plain history of what each agent did. No scores.
        </p>
        <div style={{ marginTop: "24px" }} className="seg" role="group" aria-label="Agent">
          {v.agentTabs.map((tab) => (
            <button key={tab.id} type="button" className={tab.cls} onClick={tab.pick}>
              <span className="sc-interp">{tab.name}</span>
            </button>
          ))}
        </div>
        <div style={{ marginTop: "20px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" }}>
          <div style={{ flex: "3 1 460px", minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="card" style={{ padding: "24px" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "12px",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                }}
              >
                <div>
                  <h2
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.name}</span>
                  </h2>
                  <p style={{ fontSize: "14px", color: "var(--sub)" }}>
                    <span className="sc-interp">{v.ag.role}</span>
                  </p>
                </div>
                <span className={v.ag.badgeCls}>
                  <span className="dot" />
                  <span className="sc-interp">{v.ag.badge}</span>
                </span>
              </div>
              <div
                style={{
                  marginTop: "20px",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(min(120px,100%),1fr))",
                  gap: "10px",
                }}
              >
                <div style={{ background: "var(--surf)", borderRadius: "16px", padding: "14px 16px" }}>
                  <p
                    className="num"
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.pay}</span>
                  </p>
                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>payments</p>
                </div>
                <div style={{ background: "var(--surf)", borderRadius: "16px", padding: "14px 16px" }}>
                  <p
                    className="num"
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.blk}</span>
                  </p>
                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>refused</p>
                </div>
                <div style={{ background: "var(--surf)", borderRadius: "16px", padding: "14px 16px" }}>
                  <p
                    className="num"
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.avgT}</span>
                  </p>
                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>average payment</p>
                </div>
                <div style={{ background: "var(--surf)", borderRadius: "16px", padding: "14px 16px" }}>
                  <p
                    className="num"
                    style={{
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    <span className="sc-interp">{v.ag.recog}</span>
                  </p>
                  <p style={{ fontSize: "12px", color: "var(--sub)" }}>to recognized services</p>
                </div>
              </div>
              <p style={{ marginTop: "10px", fontSize: "12px", color: "var(--sub)" }}>
                <span className="sc-interp">{v.ag.note}</span>
              </p>
            </div>
            <div className="card" style={{ padding: "24px" }}>
              <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>
                Heads-up for this agent
              </h3>
              <div style={{ marginTop: "8px" }}>
                {v.agWarns.map((w, index) => (
                  <Fragment key={w.id ?? index}>
                    <div style={{ padding: "12px 0", borderTop: "1px solid var(--line)" }}>
                      <span className="badge b-warn">
                        <span className="sc-interp">{w.kind}</span>
                      </span>
                      <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: "20px", color: "var(--ink2)" }}>
                        <span className="sc-interp">{w.body}</span>
                      </p>
                      <p className="num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                        <span className="sc-interp">{w.nums}</span>
                      </p>
                    </div>
                  </Fragment>
                ))}
                {v.noAgWarns && (
                  <>
                    <p style={{ padding: "12px 0", borderTop: "1px solid var(--line)", color: "var(--sub)" }}>
                      {"Nothing unusual for "}
                      <span className="sc-interp">{v.ag.name}</span>.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
          <div style={{ flex: "2 1 320px", minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="card" style={{ padding: "24px" }}>
              <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>Freeze</h3>
              <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: "20px", color: "var(--sub)" }}>
                <span className="sc-interp">{v.ag.freezeHelp}</span>
              </p>
              <button
                type="button"
                className={v.ag.freezeCls}
                style={{ marginTop: "14px", width: "100%" }}
                onClick={v.toggleFreeze}
              >
                <span className="sc-interp">{v.ag.freezeLabel}</span>
              </button>
              <div className="kv" style={{ marginTop: "16px" }}>
                <span>Signing key</span>
                <span className="mono" style={{ fontSize: "12px" }}>
                  <span className="sc-interp">{v.ag.key}</span>
                </span>
              </div>
              <div className="kv">
                <span>Can change its limits</span>
                <span>No</span>
              </div>
            </div>
            <div className="card" style={{ padding: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <h3 style={{ fontSize: "16px", lineHeight: "20px", fontWeight: "500", color: "var(--ink2)" }}>
                  Connected assistants
                </h3>
                {v.ag.connect && v.ag.connect.liveCount > 0 && <span className="badge b-ok">{v.ag.connect.liveCount} connected</span>}
              </div>
              {v.ag.connect && (
                <>
                  {v.ag.connect.noConnections && (
                    <p style={{ marginTop: "10px", fontSize: "14px", lineHeight: "20px", color: "var(--sub)" }}>
                      Nothing is connected yet. Add Arche to an assistant below.
                    </p>
                  )}
                  <div style={{ marginTop: "6px" }}>
                    {v.ag.connect.connections.map((c) => (
                      <div
                        key={c.id}
                        style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center", padding: "12px 0", borderTop: "1px solid var(--line)" }}
                      >
                        <div style={{ minWidth: "0" }}>
                          <p style={{ fontSize: "14px", fontWeight: "500", color: c.revoked ? "var(--sub)" : "var(--ink2)", overflowWrap: "anywhere" }}>{c.name}</p>
                          <p style={{ fontSize: "13px", color: "var(--sub)" }}>{c.detail}</p>
                        </div>
                        {!c.revoked && (
                          <button type="button" className="btn btn-do" onClick={c.revoke} aria-label={`Revoke ${c.name}`}>
                            Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {v.ag.connect.shared && (
                    <div style={{ marginTop: "4px", display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center" }}>
                      <p style={{ fontSize: "13px", lineHeight: "18px", color: "var(--sub)" }}>
                        All of these spend with one key, so they share its mandates.
                      </p>
                      <button type="button" className="btn btn-s" onClick={v.ag.connect.revokeAll}>
                        Revoke all
                      </button>
                    </div>
                  )}

                  <div style={{ marginTop: "18px", paddingTop: "16px", borderTop: "1px solid var(--line)" }}>
                    <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>Add Arche to an assistant</p>
                    <p style={{ marginTop: "10px", fontSize: "13px", color: "var(--sub)" }}>Server address</p>
                    <div style={{ marginTop: "6px", display: "flex", gap: "8px", alignItems: "stretch" }}>
                      <code
                        className="mono"
                        style={{ flex: "1", minWidth: "0", fontSize: "12px", lineHeight: "18px", background: "var(--s50)", color: "var(--s800)", borderRadius: "10px", padding: "9px 12px", overflowWrap: "anywhere" }}
                      >
                        {v.ag.connect.url}
                      </code>
                      <button type="button" className="btn btn-s" onClick={v.ag.connect.copyUrl} aria-label="Copy the server address">
                        Copy
                      </button>
                    </div>
                    <p style={{ marginTop: "6px", fontSize: "13px", lineHeight: "18px", color: "var(--sub)" }}>
                      Every assistant needs this. Use it exactly as shown.
                    </p>

                    <div className="seg" role="group" aria-label="Which assistant" style={{ marginTop: "14px" }}>
                      {v.ag.connect.tabs.map((tab) => (
                        <button key={tab.id} type="button" className={tab.cls} onClick={tab.pick} aria-pressed={tab.cls === "on"}>
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {v.ag.connect.tab === "claude" && (
                      <ol style={{ margin: "14px 0 0", padding: "0 0 0 18px", display: "flex", flexDirection: "column", gap: "12px", fontSize: "14px", lineHeight: "20px", color: "var(--ink)" }}>
                        <li>
                          Run this in a terminal.
                          <div style={{ marginTop: "6px", display: "flex", gap: "8px", alignItems: "stretch" }}>
                            <code
                            className="mono"
                            style={{ flex: "1", minWidth: "0", fontSize: "12px", lineHeight: "18px", background: "var(--s50)", color: "var(--s800)", borderRadius: "10px", padding: "9px 12px", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}
                          >
                              {v.ag.connect.command}
                            </code>
                            <button type="button" className="btn btn-s" onClick={v.ag.connect.copyCommand} aria-label="Copy the command">
                              Copy
                            </button>
                          </div>
                        </li>
                        <li>
                          In Claude Code, type <span className="mono">/mcp</span>, choose <span className="mono">arche</span> and sign in.
                        </li>
                        <li>Allow it on the page that opens. Then press New mandate and pick it as the agent.</li>
                      </ol>
                    )}

                    {v.ag.connect.tab === "chatgpt" && (
                      <>
                        {v.ag.connect.local && (
                          <p
                            style={{ marginTop: "14px", fontSize: "13px", lineHeight: "18px", color: "#8A4B00", background: "#FFF1D6", borderRadius: "10px", padding: "10px 12px" }}
                          >
                            ChatGPT connects from the internet, so it cannot reach an address on this computer. Host the app, or use a tunnel,
                            and set <span className="mono">ARCHE_PUBLIC_URL</span> first. The README has the steps.
                          </p>
                        )}
                        <ol style={{ margin: "14px 0 0", padding: "0 0 0 18px", display: "flex", flexDirection: "column", gap: "12px", fontSize: "14px", lineHeight: "20px", color: "var(--ink)" }}>
                          <li>In ChatGPT open Settings, then Apps &amp; Connectors, then Advanced settings, and turn on Developer mode.</li>
                          <li>Back in Apps &amp; Connectors choose Create. Name it Arche, paste the server address and pick OAuth.</li>
                          <li>Allow it on the page that opens. Then press New mandate and pick it as the agent.</li>
                        </ol>
                      </>
                    )}

                    {v.ag.connect.tab === "other" && (
                      <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "16px", fontSize: "14px", lineHeight: "20px", color: "var(--ink)" }}>
                        <div>
                          <p style={{ fontWeight: "500", color: "var(--ink2)" }}>Apps that sign in themselves</p>
                          <p style={{ marginTop: "2px", fontSize: "13px", lineHeight: "18px", color: "var(--sub)" }}>
                            Cursor, VS Code and similar. Paste the server address, or add this to their config file.
                          </p>
                          <div style={{ marginTop: "6px", display: "flex", gap: "8px", alignItems: "stretch" }}>
                            <code
                            className="mono"
                            style={{ flex: "1", minWidth: "0", fontSize: "12px", lineHeight: "18px", background: "var(--s50)", color: "var(--s800)", borderRadius: "10px", padding: "9px 12px", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}
                          >
                              {v.ag.connect.snippet}
                            </code>
                            <button type="button" className="btn btn-s" onClick={v.ag.connect.copySnippet} aria-label="Copy the config">
                              Copy
                            </button>
                          </div>
                        </div>
                        <div>
                          <p style={{ fontWeight: "500", color: "var(--ink2)" }}>Apps that cannot sign in</p>
                          <p style={{ marginTop: "2px", fontSize: "13px", lineHeight: "18px", color: "var(--sub)" }}>
                            A bot or a script sends a fixed token instead. It spends only inside this assistant’s mandates, and Revoke ends it
                            too.
                          </p>
                          <div style={{ marginTop: "8px", display: "flex", gap: "8px" }}>
                            <input
                              className="inp"
                              style={{ flex: "1", minWidth: "0" }}
                              placeholder="A name for it"
                              maxLength={40}
                              value={v.ag.connect.tokenName}
                              onChange={v.ag.connect.setTokenName}
                              aria-label="Name of the access token"
                            />
                            <select className="inp" style={{ width: "auto" }} value={v.ag.connect.tokenDays} onChange={v.ag.connect.setTokenDays} aria-label="How long it lasts">
                              <option value={7}>7 days</option>
                              <option value={30}>30 days</option>
                              <option value={90}>90 days</option>
                            </select>
                          </div>
                          <button type="button" className="btn btn-s" style={{ marginTop: "8px" }} onClick={v.ag.connect.makeToken}>
                            Create access token
                          </button>
                          {v.ag.connect.newToken && (
                            <div className="scr" style={{ marginTop: "12px", background: "var(--s50)", borderRadius: "12px", padding: "12px" }}>
                              <p style={{ fontSize: "13px", fontWeight: "500", color: "var(--s800)" }}>Copy it now. It is shown once.</p>
                              <div style={{ marginTop: "8px", display: "flex", gap: "8px", alignItems: "stretch" }}>
                                <code className="mono" style={{ flex: "1", minWidth: "0", fontSize: "12px", lineHeight: "18px", overflowWrap: "anywhere", color: "var(--s800)" }}>
                                  {v.ag.connect.newToken}
                                </code>
                                <button type="button" className="btn btn-s" onClick={v.ag.connect.copyToken} aria-label="Copy the token">
                                  Copy
                                </button>
                              </div>
                              <p style={{ marginTop: "8px", fontSize: "13px", lineHeight: "18px", color: "var(--ink)" }}>
                                Send it as <span className="mono">Authorization: Bearer …</span> to the server address.
                              </p>
                              <button type="button" className="btn btn-g" style={{ marginTop: "6px" }} onClick={v.ag.connect.hideToken}>
                                I have copied it
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
              {v.ag.noConn && (
                <>
                  <p style={{ marginTop: "10px", fontSize: "14px", lineHeight: "20px", color: "var(--sub)" }}>
                    <span className="sc-interp">{v.ag.connNote}</span>
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
