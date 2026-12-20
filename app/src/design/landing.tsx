// @ts-nocheck
// Ported from the Arche design (Main.dc.html): markup, styles and interaction code
// are the design's own. It runs on the design's sample data until wired to the backend.
"use client";
import React, { Component, Fragment } from "react";
import { AppLink } from "./landing-cta";

const css = `:root{--s50:#EBFDE8;--s100:#DEF2DB;--s200:#CADFC6;--s300:#AEC5AB;--s400:#90AA8D;--s500:#6E8A6A;--s600:#587457;--s700:#445941;--s800:#2E402C;--s900:#1A2818;--ink:#2B332A;--ink2:#111611;--sub:#5F6B5E;--line:#E4E8E1;--surf:#F6F8F5;--surf2:#EDF1EA;--ease:cubic-bezier(.23,1,.32,1);--ps:running}
*{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:var(--ink);background:#fff;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}h1,h2,h3,p{margin:0}button{font:inherit;color:inherit}
.mono{font-family:'Geist Mono',ui-monospace,monospace}.num{font-variant-numeric:tabular-nums}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:44px;padding:0 20px;border-radius:999px;font:500 15px/20px Inter,sans-serif;letter-spacing:-.01em;border:1px solid transparent;cursor:pointer;transition:scale 160ms var(--ease),background-color 150ms,border-color 150ms}
.btn:active{scale:.97}.btn-p{background:var(--s700);color:#fff}.btn-s{background:#fff;color:var(--ink2);border-color:#CDD4C9}.btn-l{background:var(--s100);color:var(--s900)}
:focus-visible{outline:2px solid var(--s700);outline-offset:2px}
@media(hover:hover){.btn-p:hover{background:var(--s800)}.btn-s:hover{background:var(--surf2)}.btn-l:hover{background:var(--s200)}.lnk:hover{color:var(--ink2)}.tile{transition:box-shadow 200ms var(--ease)}.tile:hover{box-shadow:0 0 0 1px var(--s300),0 18px 36px -24px rgb(26 40 24/.3)}.opt:hover{border-color:var(--s500)}.faq summary:hover{color:var(--ink2)}}
.lnk{color:var(--sub);font-size:14px;transition:color 150ms}
.badge{display:inline-flex;align-items:center;gap:6px;height:22px;padding:0 8px;border-radius:6px;font:500 12px/16px Inter,sans-serif;white-space:nowrap}
.b-ok{background:var(--s100);color:var(--s800)}.b-bad{background:#FFE8E6;color:#B42318}.b-warn{background:#FFF1D6;color:#8A4B00}.b-n{background:var(--surf2);color:var(--ink)}
.dot{width:6px;height:6px;border-radius:50%;background:currentColor}
.pass{position:relative;background:#fff;border-radius:24px;box-shadow:0 0 0 1px rgb(17 22 17/.06),0 1px 2px -1px rgb(17 22 17/.08),0 14px 24px -14px rgb(17 22 17/.14),0 34px 48px -28px rgb(17 22 17/.16)}
.perf{position:relative;height:24px;margin:0 -24px}.perf:before{content:"";position:absolute;left:20px;right:20px;top:11px;border-top:1.5px dashed #CCD4C8}
.notch{position:absolute;top:0;width:24px;height:24px;border-radius:50%;background:#E9EFE5;box-shadow:inset 0 0 0 1px rgb(17 22 17/.05)}
.led{display:flex;align-items:center;gap:12px;padding:10px 0;animation:rowin 14s var(--ease) infinite;animation-delay:calc(var(--i)*1.5s);animation-play-state:var(--ps)}
.ic{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center}
.chipf{position:absolute;background:#fff;border-radius:16px;padding:12px 14px;box-shadow:0 0 0 1px rgb(17 22 17/.06),0 18px 32px -16px rgb(17 22 17/.22);animation:bob 6s ease-in-out infinite;animation-play-state:var(--ps)}
@keyframes rowin{
0%{opacity:0;transform:translateY(10px)}
4%{opacity:1;transform:none}
90%{opacity:1;transform:none}
100%{opacity:0;transform:translateY(-4px)}
}
@keyframes bob{
0%{transform:translateY(0)}
50%{transform:translateY(-6px)}
100%{transform:translateY(0)}
}
@keyframes pop{
from{opacity:0;transform:translateY(8px) scale(.985)}
}
@keyframes rise{
from{opacity:0;transform:translateY(6px)}
}
.pop{animation:pop 320ms var(--ease)}.rl{animation:rise 360ms var(--ease) both;animation-delay:calc(var(--i)*60ms)}
.opt{width:100%;text-align:left;background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px 18px;cursor:pointer;display:flex;flex-direction:column;gap:2px;transition:border-color 150ms,background-color 150ms,scale 160ms var(--ease)}.opt:active{scale:.985}
.opt.on{border-color:var(--ink2);background:var(--surf)}
.faq details{border-top:1px solid var(--line);padding:20px 0}.faq details:last-child{border-bottom:1px solid var(--line)}
.faq summary{cursor:pointer;font:500 18px/26px Inter,sans-serif;letter-spacing:-.01em;list-style:none;display:flex;justify-content:space-between;gap:16px;color:var(--ink2)}
.faq summary::-webkit-details-marker{display:none}.faq summary:after{content:"+";font-weight:400;color:var(--sub);transition:rotate 200ms var(--ease)}.faq details[open] summary:after{rotate:45deg}
.faq details p{margin-top:12px;color:var(--sub);font-size:16px;line-height:26px;max-width:62ch;animation:rise 300ms var(--ease)}
.navl{display:flex;gap:32px}
html{scroll-behavior:smooth}#main,#try,#how,#assistants,#safe,#faq{scroll-margin-top:64px}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media(max-width:860px){.navl{display:none}}
@property --ct{syntax:'<integer>';inherits:false;initial-value:0}
.cc{counter-reset:ct var(--ct);transition:--ct 1000ms cubic-bezier(.23,1,.32,1)}.cc:after{content:"$0." counter(ct,decimal-leading-zero)}
.sstep{display:block;width:100%;text-align:left;border:0;background:transparent;padding:18px 0 18px 20px;border-left:2px solid var(--line);position:relative;transition:border-color 200ms}
.sstep.on{border-left-color:var(--s300)}.sstep .t{font-size:18px;line-height:24px;font-weight:500;letter-spacing:-.015em;color:var(--sub);transition:color 240ms}.sstep.on .t{color:var(--ink2)}
.sstep .d{display:grid;grid-template-rows:0fr;transition:grid-template-rows 360ms cubic-bezier(.23,1,.32,1)}.sstep.on .d{grid-template-rows:1fr}.sstep .d>p{overflow:hidden;min-height:0;font-size:15px;line-height:22px;color:var(--sub);margin:0}.sstep.on .d>p{padding-top:6px}
.sbar{position:absolute;left:-2px;top:0;bottom:0;width:2px;background:var(--s700);transform-origin:top;animation:sfill 3.6s linear forwards;animation-play-state:var(--sps)}
@keyframes sfill{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.srow{transition:opacity 460ms cubic-bezier(.23,1,.32,1),transform 460ms cubic-bezier(.23,1,.32,1)}
@keyframes rvin{from{opacity:0;transform:translateY(36px)}}
@supports (animation-timeline:view()){.tile,#safe>*,#faq>*,#assistants>div>*,#try>div>*,#seq>div>*{animation:rvin linear backwards;animation-timeline:view();animation-range:entry 0% entry 38%}}
@media(hover:hover){.tile{transition:transform 300ms cubic-bezier(.23,1,.32,1),box-shadow 300ms}.tile:hover{transform:translateY(-4px);box-shadow:0 18px 40px -24px rgb(17 22 17/.35)}}
@media(prefers-reduced-motion:reduce){.tile,#safe>*,#faq>*,#assistants>div>*,#try>div>*,#seq>div>*{animation:none!important}.cc,.srow,.sstep .d,.sbar{transition:none;animation:none}}
@media(prefers-reduced-motion:reduce){.led,.chipf,.pop,.rl,.faq details p{animation:none}.btn,.opt,.tile{transition:none}}
@media(prefers-reduced-transparency:reduce){.glass{background:#fff!important;backdrop-filter:none!important}}
/* Phone: two cards ask for two columns in a one-column grid, which pushes them past the right margin, and one floating note covers the demo card. */
@media(max-width:640px){[style*="grid-column:span 2"],[style*="grid-column: span 2"]{grid-column:auto!important}.chipf[style*="bottom"]{display:none}}`;
export default class Landing extends Component<Record<string, never>, any> {
  constructor(props) {
    super(props);
    this.state = { pick: "a", paused: false, step: 0, seqPaused: false };
  }
  componentDidMount() {
    this.setState({ reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches });
    this._iv = setInterval(() => {
      const S = this.state;
      const rm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (S.seqPaused || rm) return;
      this.setState({ step: (S.step + 1) % 5 });
    }, 3600);
  }
  componentWillUnmount() {
    clearInterval(this._iv);
  }
  renderVals() {
    const p = this.state.pick;
    const mq = !!this.state.reduced;
    const paused = this.state.paused || mq;
    const st = this.state.step;
    const CT = [0, 40, 65, 65, 65];
    const PCT = [0, 8, 13, 13, 13];
    const mk = {};
    for (let i = 1; i <= 5; i++) {
      const on = st === i - 1;
      mk["s" + i + "Cls"] = on ? "sstep on" : "sstep";
      mk["s" + i + "On"] = on;
      mk["s" + i + "Aria"] = String(on);
      mk["pickS" + i] = () => this.setState({ step: i - 1 });
    }
    for (let i = 2; i <= 5; i++) {
      const show = st >= i - 1;
      mk["o" + i] = show ? 1 : 0;
      mk["y" + i] = show ? 0 : 12;
    }
    const rowsShown = [0, 1, 2, 3, 3][st];
    return {
      ...mk,
      stepN: st + 1,
      ct: CT[st],
      pct: PCT[st],
      pad: [0, 0, 0, 0, 0][st],
      seqBadge: st === 4 ? "Done" : "Active",
      seqBadgeCls: st === 4 ? "badge b-n" : "badge b-ok",
      seqPausedAria: String(this.state.seqPaused),
      seqLabel: this.state.seqPaused ? "Play" : "Pause",
      sps: this.state.seqPaused || mq ? "paused" : "running",
      toggleSeq: () => this.setState({ seqPaused: !this.state.seqPaused }),
      ps: paused ? "paused" : "running",
      paused,
      pausedAria: String(this.state.paused),
      pauseLabel: this.state.paused ? "Play demo" : "Pause demo",
      togglePause: () => this.setState({ paused: !this.state.paused }),
      aOn: p === "a",
      bOn: p === "b",
      cOn: p === "c",
      clsA: p === "a" ? "opt on" : "opt",
      clsB: p === "b" ? "opt on" : "opt",
      clsC: p === "c" ? "opt on" : "opt",
      pickA: () => this.setState({ pick: "a" }),
      pickB: () => this.setState({ pick: "b" }),
      pickC: () => this.setState({ pick: "c" }),
    };
  }

  render() {
    const v: any = this.renderVals();
    return (
      <>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Geist+Mono:wght@400;500&display=swap"
          precedence="default"
        />
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <div style={{ width: "100%", minWidth: "320px", "--ps": v.ps } as React.CSSProperties}>
          <a href="#main" style={{ position: "absolute", left: "-9999px" }}>
            Skip to content
          </a>
          <header
            className="glass"
            style={{
              position: "sticky",
              top: "0",
              zIndex: "20",
              background: "rgb(255 255 255/.82)",
              backdropFilter: "blur(16px) saturate(180%)",
              borderBottom: "1px solid var(--line)",
            }}
          >
            <div
              style={{
                maxWidth: "1280px",
                margin: "0 auto",
                padding: "0 24px",
                height: "64px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "16px",
              }}
            >
              <a
                href="#main"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  font: "500 20px/24px Inter,sans-serif",
                  letterSpacing: "-.03em",
                  color: "var(--ink2)",
                }}
                aria-label="Arche home"
              >
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
                  <rect width="26" height="26" rx="8" fill="#445941" />
                  <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.2" strokeLinecap="round" />
                  <circle cx="13" cy="13" r="1.8" fill="#EBFDE8" />
                </svg>
                arche
              </a>
              <nav aria-label="Main" className="navl">
                <a className="lnk" href="#how">
                  How it works
                </a>
                <a className="lnk" href="#assistants">
                  Assistants
                </a>
                <a className="lnk" href="#safe">
                  Security
                </a>
                <a className="lnk" href="#faq">
                  FAQ
                </a>
              </nav>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <a className="lnk" href="/docs" style={{ marginRight: "4px" }}>
                  Docs
                </a>
                <AppLink className="btn btn-p" style={{ height: "40px", padding: "0 18px" }} />
              </div>
            </div>
          </header>
          <main id="main" tabIndex="-1">
            <section
              style={{
                maxWidth: "1280px",
                margin: "0 auto",
                padding: "72px 24px 96px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(min(480px,100%),1fr))",
                gap: "48px",
                alignItems: "center",
              }}
            >
              <div>
                <a
                  href="#safe"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "10px",
                    height: "34px",
                    padding: "0 14px 0 4px",
                    border: "1px solid var(--line)",
                    borderRadius: "999px",
                    fontSize: "14px",
                    marginBottom: "28px",
                  }}
                >
                  <span className="badge b-ok" style={{ height: "26px", borderRadius: "999px", padding: "0 10px" }}>
                    Live
                  </span>
                  Running on Stellar testnet
                </a>
                <h1
                  style={{
                    fontSize: "clamp(46px,6.2vw,84px)",
                    lineHeight: ".98",
                    fontWeight: "500",
                    letterSpacing: "-.04em",
                    color: "var(--ink2)",
                    textWrap: "balance",
                  }}
                >
                  Money authorized for a purpose.
                </h1>
                <p
                  style={{
                    marginTop: "24px",
                    fontSize: "19px",
                    lineHeight: "30px",
                    color: "var(--sub)",
                    maxWidth: "520px",
                    textWrap: "pretty",
                  }}
                >
                  Give an agent a task, a budget and a deadline. The contract enforces it on Stellar, and you read what happened
                  in plain words.
                </p>
                <div style={{ marginTop: "32px", display: "flex", flexWrap: "wrap", gap: "12px" }}>
                  <AppLink className="btn btn-p" />
                  <a className="btn btn-s" href="#try">
                    Try a payment first
                  </a>
                </div>
                <p className="mono" style={{ marginTop: "36px", fontSize: "12px", lineHeight: "18px", color: "var(--sub)" }}>
                  USDC · passkey sign-in · OpenZeppelin smart account · x402
                </p>
              </div>
              <div
                style={
                  {
                    position: "relative",
                    "--stage": "#E9EFE5",
                    background: "#E9EFE5",
                    borderRadius: "32px",
                    padding: "56px 28px 64px",
                    minHeight: "700px",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "flex-start",
                  } as React.CSSProperties
                }
              >
                <div className="chipf" style={{ left: "12px", top: "22px", zIndex: "2", maxWidth: "240px" }}>
                  <div style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
                    <div className="ic" style={{ background: "#FFE8E6" }}>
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
                    </div>
                    <div>
                      <p style={{ fontSize: "13px", fontWeight: "500", color: "var(--ink2)", lineHeight: "18px" }}>
                        Refused by the contract
                      </p>
                      <p style={{ fontSize: "12px", color: "var(--sub)", lineHeight: "16px" }}>
                        quickstats.xyz is not on the list
                      </p>
                    </div>
                  </div>
                </div>
                <div className="pass" style={{ width: "100%", maxWidth: "410px", padding: "24px 24px 8px", marginTop: "40px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="badge b-ok">
                      <span className="dot" />
                      Active
                    </span>
                    <span className="mono num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                      Ends in 18h 24m
                    </span>
                  </div>
                  <h2
                    style={{
                      marginTop: "18px",
                      fontSize: "22px",
                      lineHeight: "28px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    Research 20 DePIN projects
                  </h2>
                  <p style={{ fontSize: "14px", lineHeight: "20px", color: "var(--sub)" }}>Atlas · research agent</p>
                  <div style={{ marginTop: "22px", display: "flex", alignItems: "baseline", gap: "8px" }}>
                    <span
                      className="num"
                      style={{
                        fontSize: "40px",
                        lineHeight: "44px",
                        fontWeight: "500",
                        letterSpacing: "-.03em",
                        color: "var(--ink2)",
                      }}
                    >
                      $3.40
                    </span>
                    <span className="num" style={{ fontSize: "15px", color: "var(--sub)" }}>
                      of $5.00
                    </span>
                  </div>
                  <div
                    style={{
                      marginTop: "12px",
                      height: "6px",
                      borderRadius: "999px",
                      background: "var(--s100)",
                      overflow: "hidden",
                    }}
                  >
                    <div style={{ width: "68%", height: "100%", borderRadius: "999px", background: "var(--s600)" }} />
                  </div>
                  <div style={{ marginTop: "18px", display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "8px" }}>
                    <div>
                      <p style={{ fontSize: "12px", color: "var(--sub)" }}>Per payment</p>
                      <p className="num" style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>
                        up to $1.00
                      </p>
                    </div>
                    <div>
                      <p style={{ fontSize: "12px", color: "var(--sub)" }}>Services</p>
                      <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>4 chosen</p>
                    </div>
                    <div>
                      <p style={{ fontSize: "12px", color: "var(--sub)" }}>Left today</p>
                      <p className="num" style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>
                        $1.60
                      </p>
                    </div>
                  </div>
                  <div className="perf" style={{ marginTop: "20px" }}>
                    <span className="notch" style={{ left: "-12px" }} />
                    <span className="notch" style={{ right: "-12px" }} />
                  </div>
                  <div style={{ paddingBottom: "8px" }}>
                    <div className="led" style={{ "--i": "0" } as React.CSSProperties}>
                      <div className="ic" style={{ background: "var(--s100)" }}>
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
                          <path d="M3 8.5l3.2 3L13 4.5" />
                        </svg>
                      </div>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ fontSize: "14px", lineHeight: "18px", fontWeight: "500", color: "var(--ink2)" }}>Chainlens</p>
                        <p style={{ fontSize: "12px", lineHeight: "16px", color: "var(--sub)" }}>
                          Paid · token emissions, 5 projects
                        </p>
                      </div>
                      <span className="num" style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>
                        $0.40
                      </span>
                    </div>
                    <div className="led" style={{ "--i": "1" } as React.CSSProperties}>
                      <div className="ic" style={{ background: "var(--s100)" }}>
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
                          <path d="M3 8.5l3.2 3L13 4.5" />
                        </svg>
                      </div>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ fontSize: "14px", lineHeight: "18px", fontWeight: "500", color: "var(--ink2)" }}>
                          Signalboard API
                        </p>
                        <p style={{ fontSize: "12px", lineHeight: "16px", color: "var(--sub)" }}>Paid · uptime signals</p>
                      </div>
                      <span className="num" style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>
                        $0.25
                      </span>
                    </div>
                    <div className="led" style={{ "--i": "2" } as React.CSSProperties}>
                      <div className="ic" style={{ background: "#FFE8E6" }}>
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
                      </div>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ fontSize: "14px", lineHeight: "18px", fontWeight: "500", color: "var(--ink2)" }}>
                          quickstats.xyz
                        </p>
                        <p style={{ fontSize: "12px", lineHeight: "16px", color: "#B42318" }}>Blocked · unrecognized service</p>
                      </div>
                      <span
                        className="num"
                        style={{ fontSize: "14px", fontWeight: "500", color: "var(--sub)", textDecoration: "line-through" }}
                      >
                        $0.90
                      </span>
                    </div>
                    <div className="led" style={{ "--i": "3" } as React.CSSProperties}>
                      <div className="ic" style={{ background: "#FFF1D6" }}>
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="#8A4B00"
                          strokeWidth="2"
                          strokeLinecap="round"
                          aria-hidden="true"
                        >
                          <circle cx="8" cy="8" r="5.5" />
                          <path d="M8 5v3.4l2 1.2" />
                        </svg>
                      </div>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ fontSize: "14px", lineHeight: "18px", fontWeight: "500", color: "var(--ink2)" }}>Chainlens</p>
                        <p style={{ fontSize: "12px", lineHeight: "16px", color: "#8A4B00" }}>
                          Blocked · over $1.00 max · asked you
                        </p>
                      </div>
                      <span
                        className="num"
                        style={{ fontSize: "14px", fontWeight: "500", color: "var(--sub)", textDecoration: "line-through" }}
                      >
                        $2.40
                      </span>
                    </div>
                  </div>
                </div>
                <div className="chipf" style={{ right: "10px", bottom: "28px", zIndex: "2", animationDelay: "-3s" }}>
                  <p style={{ fontSize: "12px", color: "var(--sub)", lineHeight: "16px" }}>Spent today</p>
                  <p
                    className="num"
                    style={{
                      fontSize: "22px",
                      lineHeight: "28px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    $3.40
                  </p>
                  <p className="num" style={{ fontSize: "12px", color: "var(--sub)" }}>
                    ≈ ₦5,220 · indicative
                  </p>
                </div>
                <button
                  type="button"
                  onClick={v.togglePause}
                  aria-pressed={v.pausedAria}
                  style={{
                    position: "absolute",
                    left: "24px",
                    bottom: "16px",
                    height: "32px",
                    padding: "0 12px",
                    borderRadius: "999px",
                    border: "1px solid #C9D3C4",
                    background: "rgb(255 255 255/.7)",
                    fontSize: "12px",
                    lineHeight: "16px",
                    cursor: "pointer",
                    color: "var(--ink)",
                  }}
                >
                  <span className="sc-interp">{v.pauseLabel}</span>
                </button>
              </div>
            </section>
            <section id="seq" style={{ maxWidth: "1280px", margin: "0 auto", padding: "112px 24px 96px" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "flex-end",
                  gap: "16px 48px",
                  marginBottom: "48px",
                }}
              >
                <h2
                  style={{
                    fontSize: "clamp(36px,4.2vw,56px)",
                    lineHeight: "1.02",
                    fontWeight: "500",
                    letterSpacing: "-.035em",
                    color: "var(--ink2)",
                    maxWidth: "640px",
                    textWrap: "balance",
                  }}
                >
                  One task, from signature to done.
                </h2>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <p className="mono num" style={{ fontSize: "13px", color: "var(--sub)" }}>
                    {"Step "}
                    <span className="sc-interp">{v.stepN}</span>
                    {" / 5"}
                  </p>
                  <button type="button" className="btn btn-s" onClick={v.toggleSeq} aria-pressed={v.seqPausedAria}>
                    <span className="sc-interp">{v.seqLabel}</span>
                  </button>
                </div>
              </div>
              <div
                style={
                  {
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))",
                    gap: "64px",
                    alignItems: "center",
                    "--sps": v.sps,
                  } as React.CSSProperties
                }
              >
                <div>
                  <button type="button" className={v.s1Cls} onClick={v.pickS1} aria-pressed={v.s1Aria}>
                    {v.s1On && (
                      <>
                        <span className="sbar" aria-hidden="true" />
                      </>
                    )}
                    <p
                      className="mono"
                      style={{ margin: "0 0 4px", fontSize: "11px", letterSpacing: ".04em", color: "var(--sub)" }}
                    >
                      01
                    </p>
                    <p className="t">You authorize one task</p>
                    <div className="d">
                      <p>
                        Research 20 DePIN projects. $5.00 budget, $1.00 per payment, 24 hours, four services. You approve it once, with
                        your fingerprint, face or device PIN. No wallet to install.
                      </p>
                    </div>
                  </button>
                  <button type="button" className={v.s2Cls} onClick={v.pickS2} aria-pressed={v.s2Aria}>
                    {v.s2On && (
                      <>
                        <span className="sbar" aria-hidden="true" />
                      </>
                    )}
                    <p
                      className="mono"
                      style={{ margin: "0 0 4px", fontSize: "11px", letterSpacing: ".04em", color: "var(--sub)" }}
                    >
                      02
                    </p>
                    <p className="t">Atlas pays Chainlens $0.40</p>
                    <div className="d">
                      <p>Inside every limit, so it goes through and a plain-language receipt is written.</p>
                    </div>
                  </button>
                  <button type="button" className={v.s3Cls} onClick={v.pickS3} aria-pressed={v.s3Aria}>
                    {v.s3On && (
                      <>
                        <span className="sbar" aria-hidden="true" />
                      </>
                    )}
                    <p
                      className="mono"
                      style={{ margin: "0 0 4px", fontSize: "11px", letterSpacing: ".04em", color: "var(--sub)" }}
                    >
                      03
                    </p>
                    <p className="t">Atlas pays Signalboard API $0.25</p>
                    <div className="d">
                      <p>Another service on the list. The budget meter moves, nothing else needs you.</p>
                    </div>
                  </button>
                  <button type="button" className={v.s4Cls} onClick={v.pickS4} aria-pressed={v.s4Aria}>
                    {v.s4On && (
                      <>
                        <span className="sbar" aria-hidden="true" />
                      </>
                    )}
                    <p
                      className="mono"
                      style={{ margin: "0 0 4px", fontSize: "11px", letterSpacing: ".04em", color: "var(--sub)" }}
                    >
                      04
                    </p>
                    <p className="t">A stray payment is refused</p>
                    <div className="d">
                      <p>quickstats.xyz is not on the list. The contract refuses it, so no money moves. You get a heads-up.</p>
                    </div>
                  </button>
                  <button type="button" className={v.s5Cls} onClick={v.pickS5} aria-pressed={v.s5Aria}>
                    {v.s5On && (
                      <>
                        <span className="sbar" aria-hidden="true" />
                      </>
                    )}
                    <p
                      className="mono"
                      style={{ margin: "0 0 4px", fontSize: "11px", letterSpacing: ".04em", color: "var(--sub)" }}
                    >
                      05
                    </p>
                    <p className="t">The task is done, you end it</p>
                    <div className="d">
                      <p>Mark it done and the rule is removed. Nothing more can be paid from it.</p>
                    </div>
                  </button>
                </div>
                <div style={{ background: "var(--surf)", borderRadius: "32px", padding: "28px" }}>
                  <div
                    style={{
                      background: "#fff",
                      borderRadius: "24px",
                      padding: "22px 22px 12px",
                      boxShadow: "0 0 0 1px rgb(17 22 17/.06),0 24px 48px -28px rgb(17 22 17/.28)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span className={v.seqBadgeCls}>
                        <span className="dot" />
                        <span className="sc-interp">{v.seqBadge}</span>
                      </span>
                      <span className="mono" style={{ fontSize: "11px", color: "var(--sub)" }}>
                        testnet · demo data
                      </span>
                    </div>
                    <p
                      style={{
                        marginTop: "16px",
                        fontSize: "20px",
                        lineHeight: "26px",
                        fontWeight: "500",
                        letterSpacing: "-.015em",
                        color: "var(--ink2)",
                      }}
                    >
                      Research 20 DePIN projects
                    </p>
                    <p style={{ fontSize: "13px", color: "var(--sub)" }}>Atlas · research agent</p>
                    <div style={{ marginTop: "18px", display: "flex", alignItems: "baseline", gap: "8px" }}>
                      <span
                        className="num"
                        style={{
                          fontSize: "40px",
                          lineHeight: "44px",
                          fontWeight: "500",
                          letterSpacing: "-.03em",
                          color: "var(--ink2)",
                        }}
                      >
                        <span className="cc" style={{ "--ct": v.ct } as React.CSSProperties} />
                      </span>
                      <span className="num" style={{ fontSize: "14px", color: "var(--sub)" }}>
                        of $5.00
                      </span>
                    </div>
                    <div
                      style={{
                        marginTop: "12px",
                        height: "6px",
                        borderRadius: "999px",
                        background: "var(--s100)",
                        overflow: "hidden",
                      }}
                    >
                      <i
                        style={{
                          display: "block",
                          height: "100%",
                          borderRadius: "999px",
                          background: "var(--s600)",
                          width: `${v.pct}%`,
                          transition: "width 900ms cubic-bezier(.23,1,.32,1)",
                        }}
                      />
                    </div>
                    <div style={{ marginTop: "20px", borderTop: "1px solid var(--line)" }}>
                      <div
                        className="srow"
                        style={{
                          opacity: v.o2,
                          transform: `translateY(${v.y2}px)`,
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "14px 0",
                          borderBottom: "1px solid var(--line)",
                        }}
                      >
                        <div>
                          <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>Chainlens</p>
                          <p style={{ fontSize: "12px", color: "var(--sub)" }}>Paid · token emissions</p>
                        </div>
                        <span className="num" style={{ fontWeight: "500", color: "var(--ink2)" }}>
                          $0.40
                        </span>
                      </div>
                      <div
                        className="srow"
                        style={{
                          opacity: v.o3,
                          transform: `translateY(${v.y3}px)`,
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "14px 0",
                          borderBottom: "1px solid var(--line)",
                        }}
                      >
                        <div>
                          <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>Signalboard API</p>
                          <p style={{ fontSize: "12px", color: "var(--sub)" }}>Paid · uptime signals</p>
                        </div>
                        <span className="num" style={{ fontWeight: "500", color: "var(--ink2)" }}>
                          $0.25
                        </span>
                      </div>
                      <div
                        className="srow"
                        style={{
                          opacity: v.o4,
                          transform: `translateY(${v.y4}px)`,
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "14px 0",
                          borderBottom: "1px solid var(--line)",
                        }}
                      >
                        <div>
                          <p style={{ fontSize: "14px", fontWeight: "500", color: "#B42318" }}>quickstats.xyz</p>
                          <p style={{ fontSize: "12px", color: "var(--sub)" }}>Blocked · not on the list</p>
                        </div>
                        <span className="num" style={{ fontWeight: "500", color: "var(--sub)", textDecoration: "line-through" }}>
                          $0.90
                        </span>
                      </div>
                      <div className="srow" style={{ opacity: v.o5, transform: `translateY(${v.y5}px)`, padding: "14px 0" }}>
                        <span className="badge b-n">Rule removed</span>
                        <p style={{ marginTop: "6px", fontSize: "13px", color: "var(--sub)" }}>
                          Nothing more can be paid from this mandate.
                        </p>
                      </div>
                      <div style={{ height: `${v.pad}px`, transition: "height 460ms cubic-bezier(.23,1,.32,1)" }} />
                    </div>
                  </div>
                </div>
              </div>
            </section>
            <section id="try" style={{ background: "var(--surf)", borderBlock: "1px solid var(--line)" }}>
              <div
                style={{
                  maxWidth: "1280px",
                  margin: "0 auto",
                  padding: "112px 24px",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(min(440px,100%),1fr))",
                  gap: "64px",
                  alignItems: "center",
                }}
              >
                <div>
                  <h2
                    style={{
                      fontSize: "clamp(36px,4.2vw,56px)",
                      lineHeight: "1.02",
                      fontWeight: "500",
                      letterSpacing: "-.035em",
                      color: "var(--ink2)",
                      textWrap: "balance",
                    }}
                  >
                    Try a payment before the agent does.
                  </h2>
                  <p style={{ marginTop: "20px", fontSize: "18px", lineHeight: "28px", color: "var(--sub)", maxWidth: "480px" }}>
                    Pick a payment. Arche shows which rule decides, in the same words the receipt will use. The same check runs in
                    the app as dry run.
                  </p>
                  <div style={{ marginTop: "32px", display: "flex", flexDirection: "column", gap: "10px", maxWidth: "480px" }}>
                    <button type="button" className={v.clsA} onClick={v.pickA} aria-pressed={v.aOn}>
                      <span style={{ fontSize: "16px", fontWeight: "500", color: "var(--ink2)" }}>Pay Chainlens $0.40</span>
                      <span style={{ fontSize: "14px", color: "var(--sub)" }}>A normal purchase inside the mandate</span>
                    </button>
                    <button type="button" className={v.clsB} onClick={v.pickB} aria-pressed={v.bOn}>
                      <span style={{ fontSize: "16px", fontWeight: "500", color: "var(--ink2)" }}>Pay Chainlens $2.40</span>
                      <span style={{ fontSize: "14px", color: "var(--sub)" }}>More than one payment is allowed to be</span>
                    </button>
                    <button type="button" className={v.clsC} onClick={v.pickC} aria-pressed={v.cOn}>
                      <span style={{ fontSize: "16px", fontWeight: "500", color: "var(--ink2)" }}>
                        Pay Signalboard $0.30 after the deadline
                      </span>
                      <span style={{ fontSize: "14px", color: "var(--sub)" }}>The mandate has already ended</span>
                    </button>
                  </div>
                </div>
                <div
                  style={{
                    background: "#fff",
                    borderRadius: "24px",
                    padding: "28px",
                    boxShadow: "0 0 0 1px rgb(17 22 17/.06),0 24px 40px -28px rgb(17 22 17/.22)",
                    minHeight: "500px",
                  }}
                  aria-live="polite"
                >
                  {v.aOn && (
                    <>
                      <div className="pop">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                          <div>
                            <p style={{ fontSize: "13px", color: "var(--sub)" }}>Atlas pays Chainlens</p>
                            <p
                              className="num"
                              style={{
                                fontSize: "40px",
                                lineHeight: "44px",
                                fontWeight: "500",
                                letterSpacing: "-.03em",
                                color: "var(--ink2)",
                              }}
                            >
                              $0.40
                            </p>
                          </div>
                          <span className="badge b-ok">
                            <span className="dot" />
                            Allowed
                          </span>
                        </div>
                        <div style={{ marginTop: "20px", borderTop: "1px solid var(--line)" }}>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "0",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span>The mandate is active, 18h 24m left</span>
                          </div>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "1",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span>Chainlens is on the list of services</span>
                          </div>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "2",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span className="num">$0.40 is under the $1.00 per-payment max</span>
                          </div>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "3",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span className="num">$3.40 + $0.40 stays inside the $5.00 budget</span>
                          </div>
                        </div>
                        <div style={{ marginTop: "20px", background: "var(--s50)", borderRadius: "16px", padding: "16px 18px" }}>
                          <p style={{ fontSize: "13px", fontWeight: "500", color: "var(--s800)" }}>What the receipt will say</p>
                          <p style={{ marginTop: "4px", fontSize: "15px", lineHeight: "22px", color: "var(--ink)" }}>
                            Atlas paid Chainlens $0.40 for token emissions data. Mandate: Research 20 DePIN projects. Chainlens is
                            a verified service.
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                  {v.bOn && (
                    <>
                      <div className="pop">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                          <div>
                            <p style={{ fontSize: "13px", color: "var(--sub)" }}>Atlas pays Chainlens</p>
                            <p
                              className="num"
                              style={{
                                fontSize: "40px",
                                lineHeight: "44px",
                                fontWeight: "500",
                                letterSpacing: "-.03em",
                                color: "var(--ink2)",
                              }}
                            >
                              $2.40
                            </p>
                          </div>
                          <span className="badge b-warn">
                            <span className="dot" />
                            Needs your approval
                          </span>
                        </div>
                        <div style={{ marginTop: "20px", borderTop: "1px solid var(--line)" }}>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "0",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span>The mandate is active, 18h 24m left</span>
                          </div>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "1",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span>Chainlens is on the list of services</span>
                          </div>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "2",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                                color: "#B42318",
                                fontWeight: "500",
                              } as React.CSSProperties
                            }
                          >
                            <span aria-hidden="true">✕</span>
                            <span className="num">$2.40 is over the $1.00 per-payment max. This rule decides.</span>
                          </div>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "3",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span className="num">$3.40 + $2.40 stays inside the $5.00 budget</span>
                          </div>
                        </div>
                        <div style={{ marginTop: "20px", background: "#FFF1D6", borderRadius: "16px", padding: "16px 18px" }}>
                          <p style={{ fontSize: "13px", fontWeight: "500", color: "#8A4B00" }}>What happens next</p>
                          <p style={{ marginTop: "4px", fontSize: "15px", lineHeight: "22px", color: "var(--ink)" }}>
                            The contract refuses it. Arche files a request and sends you a one-time link. Approving adds a one-off
                            rule for exactly this payment.
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                  {v.cOn && (
                    <>
                      <div className="pop">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                          <div>
                            <p style={{ fontSize: "13px", color: "var(--sub)" }}>Atlas pays Signalboard</p>
                            <p
                              className="num"
                              style={{
                                fontSize: "40px",
                                lineHeight: "44px",
                                fontWeight: "500",
                                letterSpacing: "-.03em",
                                color: "var(--ink2)",
                              }}
                            >
                              $0.30
                            </p>
                          </div>
                          <span className="badge b-bad">
                            <span className="dot" />
                            Blocked
                          </span>
                        </div>
                        <div style={{ marginTop: "20px", borderTop: "1px solid var(--line)" }}>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "0",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                                color: "#B42318",
                                fontWeight: "500",
                              } as React.CSSProperties
                            }
                          >
                            <span aria-hidden="true">✕</span>
                            <span>The mandate ended 2 minutes ago. This rule decides.</span>
                          </div>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "1",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span>Signalboard is on the list of services</span>
                          </div>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "2",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span className="num">$0.30 is under the $1.00 per-payment max</span>
                          </div>
                          <div
                            className="rl"
                            style={
                              {
                                "--i": "3",
                                display: "flex",
                                gap: "10px",
                                padding: "14px 0",
                                borderBottom: "1px solid var(--line)",
                                fontSize: "15px",
                                lineHeight: "22px",
                              } as React.CSSProperties
                            }
                          >
                            <span style={{ color: "var(--s700)" }} aria-hidden="true">
                              ✓
                            </span>
                            <span className="num">$3.40 + $0.30 stays inside the $5.00 budget</span>
                          </div>
                        </div>
                        <div style={{ marginTop: "20px", background: "#FFE8E6", borderRadius: "16px", padding: "16px 18px" }}>
                          <p style={{ fontSize: "13px", fontWeight: "500", color: "#B42318" }}>What happens next</p>
                          <p style={{ marginTop: "4px", fontSize: "15px", lineHeight: "22px", color: "var(--ink)" }}>
                            Nothing can pay from an ended mandate, and there is nothing to approve. The attempt is saved as a
                            blocked receipt so you can see it.
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </section>
            <section id="how" style={{ maxWidth: "1280px", margin: "0 auto", padding: "128px 24px 112px" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))",
                  gap: "24px 64px",
                  alignItems: "end",
                  marginBottom: "56px",
                }}
              >
                <h2
                  style={{
                    fontSize: "clamp(36px,4.2vw,56px)",
                    lineHeight: "1.02",
                    fontWeight: "500",
                    letterSpacing: "-.035em",
                    color: "var(--ink2)",
                    textWrap: "balance",
                  }}
                >
                  {"Authorize the task. "}
                  <span style={{ color: "#7A8678" }}>Then see what it did.</span>
                </h2>
                <p style={{ fontSize: "18px", lineHeight: "28px", color: "var(--sub)", maxWidth: "520px" }}>
                  Most agent wallets hand over a budget. Arche hands over a purpose: a budget, a list of services and an end time
                  for one job, tracked on its own.
                </p>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(380px,100%),1fr))", gap: "16px" }}>
                <div
                  className="tile"
                  style={{
                    gridColumn: "span 2",
                    minWidth: "0",
                    background: "var(--surf2)",
                    borderRadius: "28px",
                    padding: "32px",
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(min(280px,100%),1fr))",
                    gap: "28px",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <p className="badge b-n" style={{ background: "#fff" }}>
                      Authorize
                    </p>
                    <h3
                      style={{
                        marginTop: "16px",
                        fontSize: "28px",
                        lineHeight: "34px",
                        fontWeight: "500",
                        letterSpacing: "-.025em",
                        color: "var(--ink2)",
                      }}
                    >
                      A mandate has a budget, a list and a deadline.
                    </h3>
                    <p style={{ marginTop: "12px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" }}>
                      Set it once for the job. Arche writes it as one rule on your smart account, so the limits live on-chain and
                      not in our backend.
                    </p>
                  </div>
                  <div
                    style={{
                      background: "#fff",
                      borderRadius: "20px",
                      padding: "20px",
                      boxShadow: "0 0 0 1px rgb(17 22 17/.06)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "10px 0",
                        borderBottom: "1px solid var(--line)",
                        fontSize: "14px",
                      }}
                    >
                      <span style={{ color: "var(--sub)" }}>Budget</span>
                      <span className="num" style={{ fontWeight: "500", color: "var(--ink2)" }}>
                        $5.00
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "10px 0",
                        borderBottom: "1px solid var(--line)",
                        fontSize: "14px",
                      }}
                    >
                      <span style={{ color: "var(--sub)" }}>Per payment</span>
                      <span className="num" style={{ fontWeight: "500", color: "var(--ink2)" }}>
                        up to $1.00
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "10px 0",
                        borderBottom: "1px solid var(--line)",
                        fontSize: "14px",
                      }}
                    >
                      <span style={{ color: "var(--sub)" }}>Ends</span>
                      <span style={{ fontWeight: "500", color: "var(--ink2)" }}>in 24 hours</span>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", paddingTop: "12px" }}>
                      <span className="badge b-ok">Chainlens</span>
                      <span className="badge b-ok">Signalboard</span>
                      <span className="badge b-ok">Plainwire</span>
                      <span className="badge b-n">+ Mapfeed</span>
                    </div>
                    <p
                      style={{
                        marginTop: "14px",
                        fontSize: "13px",
                        lineHeight: "19px",
                        color: "var(--ink)",
                        background: "var(--s50)",
                        borderRadius: "12px",
                        padding: "10px 12px",
                      }}
                    >
                      Atlas can spend up to $5.00 on this task, $1.00 at a time, at these services only. Anything else needs you.
                    </p>
                  </div>
                </div>
                <div
                  className="tile"
                  style={{ gridRow: "span 2", background: "var(--s100)", borderRadius: "28px", padding: "32px", minWidth: "0" }}
                >
                  <p className="badge b-n" style={{ background: "#fff" }}>
                    Observe
                  </p>
                  <h3
                    style={{
                      marginTop: "16px",
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "var(--ink2)",
                    }}
                  >
                    Receipts in plain words, blocked ones too.
                  </h3>
                  <div
                    style={{
                      marginTop: "20px",
                      background: "#fff",
                      borderRadius: "18px",
                      padding: "6px 16px",
                      boxShadow: "0 0 0 1px rgb(17 22 17/.05)",
                    }}
                  >
                    <div style={{ padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
                      <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>Paid Plainwire $0.15</p>
                      <p style={{ fontSize: "13px", lineHeight: "18px", color: "var(--sub)" }}>Headlines on 3 DePIN projects</p>
                    </div>
                    <div style={{ padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
                      <p style={{ fontSize: "14px", fontWeight: "500", color: "#B42318" }}>Refused quickstats.xyz $0.90</p>
                      <p style={{ fontSize: "13px", lineHeight: "18px", color: "var(--sub)" }}>Not on this mandate’s list</p>
                    </div>
                    <div style={{ padding: "12px 0" }}>
                      <span className="badge b-warn">Warning</span>
                      <p style={{ marginTop: "6px", fontSize: "13px", lineHeight: "18px", color: "var(--ink)" }}>
                        Chainlens was paid 3 times in 4 minutes for the same dataset.
                      </p>
                    </div>
                  </div>
                </div>
                <div
                  className="tile"
                  style={{
                    gridColumn: "span 2",
                    background: "var(--s900)",
                    borderRadius: "28px",
                    padding: "32px",
                    minWidth: "0",
                  }}
                >
                  <p className="badge" style={{ background: "rgb(255 255 255/.1)", color: "var(--s200)" }}>
                    Evaluate
                  </p>
                  <h3
                    style={{
                      marginTop: "16px",
                      fontSize: "24px",
                      lineHeight: "30px",
                      fontWeight: "500",
                      letterSpacing: "-.02em",
                      color: "#fff",
                    }}
                  >
                    A plain history for each agent.
                  </h3>
                  <p style={{ marginTop: "10px", fontSize: "15px", lineHeight: "22px", color: "var(--s300)" }}>
                    Payments, refusals and how much goes to recognized services. No trust scores.
                  </p>
                  <div
                    style={{
                      marginTop: "22px",
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "1px",
                      background: "rgb(255 255 255/.12)",
                      borderRadius: "16px",
                      overflow: "hidden",
                    }}
                  >
                    <div style={{ background: "var(--s900)", padding: "14px 16px" }}>
                      <p className="num" style={{ fontSize: "28px", lineHeight: "32px", fontWeight: "500", color: "#fff" }}>
                        23
                      </p>
                      <p style={{ fontSize: "12px", color: "var(--s300)" }}>payments</p>
                    </div>
                    <div style={{ background: "var(--s900)", padding: "14px 16px" }}>
                      <p className="num" style={{ fontSize: "28px", lineHeight: "32px", fontWeight: "500", color: "#fff" }}>
                        4
                      </p>
                      <p style={{ fontSize: "12px", color: "var(--s300)" }}>refused</p>
                    </div>
                    <div style={{ background: "var(--s900)", padding: "14px 16px" }}>
                      <p className="num" style={{ fontSize: "28px", lineHeight: "32px", fontWeight: "500", color: "#fff" }}>
                        $0.31
                      </p>
                      <p style={{ fontSize: "12px", color: "var(--s300)" }}>average payment</p>
                    </div>
                    <div style={{ background: "var(--s900)", padding: "14px 16px" }}>
                      <p className="num" style={{ fontSize: "28px", lineHeight: "32px", fontWeight: "500", color: "#fff" }}>
                        82%
                      </p>
                      <p style={{ fontSize: "12px", color: "var(--s300)" }}>to recognized services</p>
                    </div>
                  </div>
                  <p style={{ marginTop: "12px", fontSize: "12px", color: "var(--s400)" }}>Demo data from our test merchants.</p>
                </div>
              </div>
            </section>
            <section id="assistants" style={{ background: "var(--surf)", borderBlock: "1px solid var(--line)" }}>
              <div
                style={{
                  maxWidth: "1280px",
                  margin: "0 auto",
                  padding: "112px 24px",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(min(440px,100%),1fr))",
                  gap: "64px",
                  alignItems: "center",
                }}
              >
                <div>
                  <span className="badge b-ok" style={{ marginBottom: "20px" }}>
                    Works with Claude Code
                  </span>
                  <h2
                    style={{
                      fontSize: "clamp(36px,4.2vw,56px)",
                      lineHeight: "1.02",
                      fontWeight: "500",
                      letterSpacing: "-.035em",
                      color: "var(--ink2)",
                      textWrap: "balance",
                    }}
                  >
                    Ask in plain words. It can only spend inside the mandate.
                  </h2>
                  <p style={{ marginTop: "20px", fontSize: "18px", lineHeight: "28px", color: "var(--sub)", maxWidth: "500px" }}>
                    An assistant like Claude connects through MCP and you authorize it with OAuth. It can propose a mandate, but a
                    proposal does nothing until you approve it in the app.
                  </p>
                  <a className="btn btn-s" href="#safe" style={{ marginTop: "28px" }}>
                    See what it can never do
                  </a>
                </div>
                <div
                  style={{
                    background: "#fff",
                    borderRadius: "28px",
                    padding: "20px",
                    boxShadow: "0 0 0 1px rgb(17 22 17/.06),0 28px 48px -32px rgb(17 22 17/.28)",
                  }}
                >
                  <div
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 8px 16px" }}
                  >
                    <p style={{ fontSize: "15px", fontWeight: "500", color: "var(--ink2)" }}>Claude</p>
                    <span className="badge b-ok">
                      <span className="dot" />
                      Arche connected
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <p
                      style={{
                        alignSelf: "flex-end",
                        maxWidth: "84%",
                        background: "var(--surf2)",
                        borderRadius: "18px 18px 6px 18px",
                        padding: "12px 16px",
                        fontSize: "15px",
                        lineHeight: "22px",
                      }}
                    >
                      Get the full emissions history from Chainlens for the DePIN report.
                    </p>
                    <p
                      style={{ alignSelf: "flex-start", maxWidth: "88%", fontSize: "15px", lineHeight: "22px", padding: "0 4px" }}
                    >
                      Trying it with your Research mandate.
                    </p>
                    <div style={{ border: "1px solid var(--line)", borderRadius: "18px", padding: "16px", background: "#fff" }}>
                      <p
                        className="mono"
                        style={{
                          fontSize: "12px",
                          lineHeight: "16px",
                          color: "var(--sub)",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <span
                          style={{
                            width: "16px",
                            height: "16px",
                            borderRadius: "5px",
                            background: "var(--s700)",
                            display: "inline-block",
                          }}
                        />
                        Arche MCP · pay
                      </p>
                      <div style={{ marginTop: "12px", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                        <span style={{ color: "var(--sub)" }}>To</span>
                        <strong style={{ fontWeight: "500", color: "var(--ink2)" }}>Chainlens</strong>
                      </div>
                      <div style={{ marginTop: "8px", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                        <span style={{ color: "var(--sub)" }}>Amount</span>
                        <strong className="num" style={{ fontWeight: "500", color: "var(--ink2)" }}>
                          $2.40
                        </strong>
                      </div>
                      <div style={{ marginTop: "8px", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                        <span style={{ color: "var(--sub)" }}>Mandate</span>
                        <strong style={{ fontWeight: "500", color: "var(--ink2)" }}>Research 20 DePIN projects</strong>
                      </div>
                      <div
                        style={{
                          marginTop: "14px",
                          background: "#FFE8E6",
                          borderRadius: "12px",
                          padding: "10px 12px",
                          fontSize: "13px",
                          lineHeight: "18px",
                          color: "#B42318",
                          fontWeight: "500",
                        }}
                      >
                        Blocked: over the $1.00 per-payment max
                      </div>
                    </div>
                    <p
                      style={{ alignSelf: "flex-start", maxWidth: "90%", fontSize: "15px", lineHeight: "22px", padding: "0 4px" }}
                    >
                      That is above what I am allowed to pay at once. I asked you to approve it. I can keep working with cheaper
                      sources meanwhile.
                    </p>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        border: "1px solid #F1D9A8",
                        background: "#FFF8E8",
                        borderRadius: "16px",
                        padding: "12px 14px",
                      }}
                    >
                      <div>
                        <p style={{ fontSize: "14px", fontWeight: "500", color: "#8A4B00" }}>Approval requested</p>
                        <p style={{ fontSize: "12px", color: "var(--sub)" }}>One-time link waiting in your app</p>
                      </div>
                      <a className="btn btn-s" href="/approve" style={{ height: "36px", padding: "0 14px", fontSize: "14px" }}>
                        Open link
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </section>
            <section
              id="safe"
              style={{
                maxWidth: "1280px",
                margin: "0 auto",
                padding: "128px 24px 112px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(min(440px,100%),1fr))",
                gap: "64px",
                alignItems: "start",
              }}
            >
              <div>
                <h2
                  style={{
                    fontSize: "clamp(36px,4.2vw,56px)",
                    lineHeight: "1.02",
                    fontWeight: "500",
                    letterSpacing: "-.035em",
                    color: "var(--ink2)",
                    textWrap: "balance",
                  }}
                >
                  Safe at every step.
                </h2>
                <p style={{ marginTop: "20px", fontSize: "18px", lineHeight: "28px", color: "var(--sub)", maxWidth: "480px" }}>
                  The agent never holds your owner key, and the limits do not depend on our servers being up.
                </p>
                <div style={{ marginTop: "36px", display: "flex", flexDirection: "column" }}>
                  <div style={{ display: "flex", gap: "16px", padding: "20px 0", borderTop: "1px solid var(--line)" }}>
                    <div
                      className="ic"
                      style={{ background: "var(--s100)", width: "36px", height: "36px", borderRadius: "12px" }}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="#2E402C"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <rect x="4" y="9" width="12" height="8" rx="2" />
                        <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
                      </svg>
                    </div>
                    <div>
                      <p style={{ fontSize: "17px", fontWeight: "500", color: "var(--ink2)" }}>Limits live on-chain</p>
                      <p style={{ marginTop: "4px", fontSize: "15px", lineHeight: "22px", color: "var(--sub)" }}>
                        Budget, per-payment max, allowed services and expiry are enforced by contracts. If our backend is down,
                        they still hold.
                      </p>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "16px", padding: "20px 0", borderTop: "1px solid var(--line)" }}>
                    <div
                      className="ic"
                      style={{ background: "var(--s100)", width: "36px", height: "36px", borderRadius: "12px" }}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="#2E402C"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <circle cx="10" cy="7" r="3" />
                        <path d="M4 17c.8-3 3-4.5 6-4.5s5.2 1.500 6 4.500" />
                      </svg>
                    </div>
                    <div>
                      <p style={{ fontSize: "17px", fontWeight: "500", color: "var(--ink2)" }}>You hold the owner key</p>
                      <p style={{ marginTop: "4px", fontSize: "15px", lineHeight: "22px", color: "var(--sub)" }}>
                        The agent signs with a scoped key that can only spend inside its mandate. It can never raise its own
                        limit.
                      </p>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "16px", padding: "20px 0", borderTop: "1px solid var(--line)" }}>
                    <div
                      className="ic"
                      style={{ background: "var(--s100)", width: "36px", height: "36px", borderRadius: "12px" }}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="#2E402C"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M4 10.5l4 4L16 6" />
                      </svg>
                    </div>
                    <div>
                      <p style={{ fontSize: "17px", fontWeight: "500", color: "var(--ink2)" }}>An approval works once</p>
                      <p style={{ marginTop: "4px", fontSize: "15px", lineHeight: "22px", color: "var(--sub)" }}>
                        Approving adds a one-off rule for that exact payment: one recipient, one amount, once, with a short
                        expiry. A replayed link does nothing.
                      </p>
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "16px",
                      padding: "20px 0",
                      borderTop: "1px solid var(--line)",
                      borderBottom: "1px solid var(--line)",
                    }}
                  >
                    <div
                      className="ic"
                      style={{ background: "var(--s100)", width: "36px", height: "36px", borderRadius: "12px" }}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="#2E402C"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <rect x="5" y="4" width="3.500" height="12" rx="1" />
                        <rect x="11.500" y="4" width="3.500" height="12" rx="1" />
                      </svg>
                    </div>
                    <div>
                      <p style={{ fontSize: "17px", fontWeight: "500", color: "var(--ink2)" }}>One button stops everything</p>
                      <p style={{ marginTop: "4px", fontSize: "15px", lineHeight: "22px", color: "var(--sub)" }}>
                        Freeze one agent, end one mandate or pause all spending. Pausing works whatever any assistant token says.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div
                style={{
                  background: "var(--s900)",
                  borderRadius: "28px",
                  padding: "28px",
                  color: "#fff",
                  boxShadow: "0 28px 48px -32px rgb(26 40 24/.5)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                  <div>
                    <p style={{ fontSize: "18px", fontWeight: "500", letterSpacing: "-.01em" }}>Atlas’s mandate</p>
                    <p style={{ fontSize: "14px", color: "var(--s300)" }}>What this agent can do with your money</p>
                  </div>
                  <span className="badge" style={{ background: "var(--s100)", color: "var(--s900)" }}>
                    Ends in 24h
                  </span>
                </div>
                <p style={{ marginTop: "28px", fontSize: "12px", color: "var(--s400)" }} className="mono">
                  LIMITS
                </p>
                <div style={{ marginTop: "8px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "16px",
                      padding: "14px 0",
                      borderTop: "1px solid rgb(255 255 255/.12)",
                    }}
                  >
                    <span style={{ fontSize: "15px", fontWeight: "500" }}>Budget</span>
                    <span className="num" style={{ fontSize: "15px", color: "var(--s200)" }}>
                      Up to $5.00 on this task
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "16px",
                      padding: "14px 0",
                      borderTop: "1px solid rgb(255 255 255/.12)",
                    }}
                  >
                    <span style={{ fontSize: "15px", fontWeight: "500" }}>Each payment</span>
                    <span className="num" style={{ fontSize: "15px", color: "var(--s200)" }}>
                      Up to $1.00
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "16px",
                      padding: "14px 0",
                      borderTop: "1px solid rgb(255 255 255/.12)",
                    }}
                  >
                    <span style={{ fontSize: "15px", fontWeight: "500" }}>Services</span>
                    <span style={{ fontSize: "15px", color: "var(--s200)" }}>Only the 4 you chose</span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "16px",
                      padding: "14px 0",
                      borderTop: "1px solid rgb(255 255 255/.12)",
                    }}
                  >
                    <span style={{ fontSize: "15px", fontWeight: "500" }}>Ends on its own</span>
                    <span style={{ fontSize: "15px", color: "var(--s200)" }}>After 24 hours, or when you say done</span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "16px",
                      padding: "14px 0",
                      borderTop: "1px solid rgb(255 255 255/.12)",
                    }}
                  >
                    <span style={{ fontSize: "15px", fontWeight: "500" }}>Change its own limits</span>
                    <span style={{ fontSize: "15px", color: "var(--s200)" }}>Only you, with your passkey or wallet</span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "16px",
                      padding: "14px 0",
                      borderTop: "1px solid rgb(255 255 255/.12)",
                    }}
                  >
                    <div>
                      <p style={{ fontSize: "15px", fontWeight: "500" }}>Freeze</p>
                      <p style={{ fontSize: "14px", color: "var(--s200)" }}>Any time, from your app</p>
                    </div>
                    <a
                      href="/app"
                      className="btn"
                      style={{ height: "36px", padding: "0 16px", fontSize: "14px", background: "#fff", color: "var(--s900)" }}
                    >
                      Freeze
                    </a>
                  </div>
                </div>
              </div>
            </section>
            <section style={{ background: "var(--surf)", borderBlock: "1px solid var(--line)" }}>
              <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "112px 24px" }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))",
                    gap: "24px 64px",
                    alignItems: "end",
                    marginBottom: "48px",
                  }}
                >
                  <h2
                    style={{
                      fontSize: "clamp(36px,4.2vw,56px)",
                      lineHeight: "1.02",
                      fontWeight: "500",
                      letterSpacing: "-.035em",
                      color: "var(--ink2)",
                      textWrap: "balance",
                    }}
                  >
                    What the contract enforces, and what only warns.
                  </h2>
                  <p style={{ fontSize: "18px", lineHeight: "28px", color: "var(--sub)", maxWidth: "520px" }}>
                    We say plainly which limits are on-chain and which are a warning from our backend. Warnings never stop a
                    payment on their own.
                  </p>
                </div>
                <div
                  style={{
                    background: "#fff",
                    borderRadius: "24px",
                    padding: "8px 28px",
                    boxShadow: "0 0 0 1px rgb(17 22 17/.06)",
                    overflowX: "auto",
                  }}
                >
                  <div style={{ minWidth: "680px" }}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1.6fr 1.2fr",
                        gap: "16px",
                        padding: "16px 0",
                        fontSize: "13px",
                        fontWeight: "500",
                        color: "var(--sub)",
                        borderBottom: "1px solid var(--line)",
                      }}
                    >
                      <span>Rule</span>
                      <span>Where it lives</span>
                      <span>If it is broken</span>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1.6fr 1.2fr",
                        gap: "16px",
                        padding: "16px 0",
                        fontSize: "15px",
                        borderBottom: "1px solid var(--line)",
                        alignItems: "center",
                      }}
                    >
                      <span style={{ fontWeight: "500", color: "var(--ink2)" }}>Budget</span>
                      <span>
                        <span className="badge b-ok">On-chain</span>{" "}
                        <span style={{ color: "var(--sub)", marginLeft: "6px" }}>spending-limit policy</span>
                      </span>
                      <span>Payment refused</span>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1.6fr 1.2fr",
                        gap: "16px",
                        padding: "16px 0",
                        fontSize: "15px",
                        borderBottom: "1px solid var(--line)",
                        alignItems: "center",
                      }}
                    >
                      <span style={{ fontWeight: "500", color: "var(--ink2)" }}>Per-payment max</span>
                      <span>
                        <span className="badge b-ok">On-chain</span>{" "}
                        <span style={{ color: "var(--sub)", marginLeft: "6px" }}>our small policy contract</span>
                      </span>
                      <span>Payment refused</span>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1.6fr 1.2fr",
                        gap: "16px",
                        padding: "16px 0",
                        fontSize: "15px",
                        borderBottom: "1px solid var(--line)",
                        alignItems: "center",
                      }}
                    >
                      <span style={{ fontWeight: "500", color: "var(--ink2)" }}>Allowed services</span>
                      <span>
                        <span className="badge b-ok">On-chain</span>{" "}
                        <span style={{ color: "var(--sub)", marginLeft: "6px" }}>recipient allowlist policy</span>
                      </span>
                      <span>Payment refused</span>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1.6fr 1.2fr",
                        gap: "16px",
                        padding: "16px 0",
                        fontSize: "15px",
                        borderBottom: "1px solid var(--line)",
                        alignItems: "center",
                      }}
                    >
                      <span style={{ fontWeight: "500", color: "var(--ink2)" }}>Expiry</span>
                      <span>
                        <span className="badge b-ok">On-chain</span>{" "}
                        <span style={{ color: "var(--sub)", marginLeft: "6px" }}>the rule’s valid-until time</span>
                      </span>
                      <span>Payment refused</span>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1.6fr 1.2fr",
                        gap: "16px",
                        padding: "16px 0",
                        fontSize: "15px",
                        borderBottom: "1px solid var(--line)",
                        alignItems: "center",
                      }}
                    >
                      <span style={{ fontWeight: "500", color: "var(--ink2)" }}>Freeze and global pause</span>
                      <span>
                        <span className="badge b-n">Owner transaction</span>{" "}
                        <span style={{ color: "var(--sub)", marginLeft: "6px" }}>a switch on your account</span>
                      </span>
                      <span>Next payment refused</span>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1.6fr 1.2fr",
                        gap: "16px",
                        padding: "16px 0",
                        fontSize: "15px",
                        borderBottom: "1px solid var(--line)",
                        alignItems: "center",
                      }}
                    >
                      <span style={{ fontWeight: "500", color: "var(--ink2)" }}>Anomaly warnings</span>
                      <span>
                        <span className="badge b-warn">Warning only</span>{" "}
                        <span style={{ color: "var(--sub)", marginLeft: "6px" }}>fixed rules in our backend</span>
                      </span>
                      <span>You get a heads-up</span>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1.6fr 1.2fr",
                        gap: "16px",
                        padding: "16px 0",
                        fontSize: "15px",
                        alignItems: "center",
                      }}
                    >
                      <span style={{ fontWeight: "500", color: "var(--ink2)" }}>Receipt wording</span>
                      <span>
                        <span className="badge b-n">Our registry</span>{" "}
                        <span style={{ color: "var(--sub)", marginLeft: "6px" }}>merchants we list ourselves</span>
                      </span>
                      <span>Says “unrecognized”</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
            <section
              id="faq"
              style={{
                maxWidth: "1280px",
                margin: "0 auto",
                padding: "128px 24px 112px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(min(380px,100%),1fr))",
                gap: "48px 80px",
                alignItems: "start",
              }}
            >
              <div>
                <h2
                  style={{
                    fontSize: "clamp(36px,4.2vw,56px)",
                    lineHeight: "1.02",
                    fontWeight: "500",
                    letterSpacing: "-.035em",
                    color: "var(--ink2)",
                  }}
                >
                  Questions
                </h2>
                <p style={{ marginTop: "16px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)", maxWidth: "340px" }}>
                  Straight answers, including the limits of what a contract can know.
                </p>
              </div>
              <div className="faq">
                <details>
                  <summary>What is a mandate?</summary>
                  <p>
                    One rule on your smart account for one task: a budget, a per-payment max, a list of services and an end time.
                    The agent signs against that rule and can spend nowhere else.
                  </p>
                </details>
                <details>
                  <summary>Can an agent raise its own limit?</summary>
                  <p>
                    No. Only the owner key can add, change or remove a rule. The agent only holds a scoped key, and an assistant
                    can propose a mandate but cannot approve it.
                  </p>
                </details>
                <details>
                  <summary>What if Arche’s servers go down?</summary>
                  <p>
                    The limits still hold because contracts enforce them. Freeze and pause are switches on your account, so they
                    take effect on-chain whether or not our servers are up.
                  </p>
                </details>
                <details>
                  <summary>Does the contract know when the task is done?</summary>
                  <p>
                    No, a contract cannot judge that. You mark a mandate as done and Arche removes the rule. Otherwise it ends at
                    its deadline.
                  </p>
                </details>
                <details>
                  <summary>Is this real money?</summary>
                  <p>
                    Not yet. Everything runs on Stellar testnet with test USDC, against our own test merchants. Numbers on this
                    page are sample data, not real usage.
                  </p>
                </details>
                <details>
                  <summary>Which assistants can connect?</summary>
                  <p>
                    Clients that speak MCP over HTTP with OAuth. We have tested Claude, in the chat app and in Claude Code. It can pay inside mandates you give
                    it, ask you to approve a payment and propose mandates. It never gets your key.
                  </p>
                </details>
              </div>
            </section>
            <section style={{ padding: "0 24px 112px" }}>
              <div
                style={{
                  maxWidth: "1280px",
                  margin: "0 auto",
                  background: "var(--s900)",
                  borderRadius: "36px",
                  padding: "96px 32px",
                  textAlign: "center",
                  color: "#fff",
                }}
              >
                <h2
                  style={{
                    fontSize: "clamp(40px,5.6vw,76px)",
                    lineHeight: "1",
                    fontWeight: "500",
                    letterSpacing: "-.04em",
                    textWrap: "balance",
                  }}
                >
                  Authorize your first task.
                </h2>
                <p
                  style={{ margin: "20px auto 0", fontSize: "18px", lineHeight: "28px", color: "var(--s300)", maxWidth: "480px" }}
                >
                  Create a mandate, hand it to an agent and watch the receipts come in. Testnet only.
                </p>
                <div style={{ marginTop: "36px", display: "flex", flexWrap: "wrap", gap: "12px", justifyContent: "center" }}>
                  <AppLink className="btn btn-l" style={{ background: "#fff", color: "var(--s900)" }} />
                  <a className="btn" href="#how" style={{ borderColor: "rgb(255 255 255/.3)", color: "#fff" }}>
                    See how it works
                  </a>
                </div>
              </div>
            </section>
          </main>
          <footer style={{ borderTop: "1px solid var(--line)" }}>
            <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "64px 24px 48px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(180px,100%),1fr))", gap: "40px" }}>
                <div style={{ gridColumn: "span 2", minWidth: "0" }}>
                  <p
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      font: "500 20px/24px Inter,sans-serif",
                      letterSpacing: "-.03em",
                      color: "var(--ink2)",
                    }}
                  >
                    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
                      <rect width="26" height="26" rx="8" fill="#445941" />
                      <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.2" strokeLinecap="round" />
                      <circle cx="13" cy="13" r="1.8" fill="#EBFDE8" />
                    </svg>
                    arche
                  </p>
                  <p style={{ marginTop: "14px", fontSize: "14px", lineHeight: "22px", color: "var(--sub)", maxWidth: "400px" }}>
                    Arche is Greek for origin or rule. Money authorized for a purpose, on Stellar testnet. Merchants shown are our
                    own test endpoints.
                  </p>
                </div>
                <div>
                  <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>Product</p>
                  <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                    <a className="lnk" href="/app">
                      Mandates
                    </a>
                    <a className="lnk" href="/app">
                      Activity
                    </a>
                    <a className="lnk" href="/app">
                      Dry run
                    </a>
                  </div>
                </div>
                <div>
                  <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>Honesty</p>
                  <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                    <a className="lnk" href="#safe">
                      What is on-chain
                    </a>
                    <a className="lnk" href="/docs#real">
                      What is real and what is not
                    </a>
                    <a className="lnk" href="/docs#contracts">
                      Contract IDs
                    </a>
                  </div>
                </div>
                <div>
                  <p style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink2)" }}>Built on</p>
                  <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                    <span className="lnk">OpenZeppelin stellar-contracts</span>
                    <span className="lnk">x402</span>
                    <span className="lnk">Model Context Protocol</span>
                  </div>
                </div>
              </div>
              <p className="mono" style={{ marginTop: "48px", fontSize: "12px", lineHeight: "18px", color: "var(--sub)" }}>
                Testnet only · no real funds · dollars can be shown in other currencies at an indicative rate
              </p>
            </div>
          </footer>
        </div>
      </>
    );
  }
}
