// How the signed-in app looks: soft grey ground, white rounded cards, black pill buttons, a bar across the top.
// Everything is scoped to .app, so the welcome screen and the landing page keep their own look.
export const appTheme = `
.app{--s50:#F4F4F4;--s100:#EDEDED;--s200:#E2E2E2;--s300:#CFCFCF;--s400:#A8A8A8;--s500:#7A7A7A;--s600:#4A4A4A;--s700:#1A1A1A;--s800:#111;--s900:#000;--ink:#2A2A2A;--ink2:#0D0D0D;--sub:#6E6E6E;--line:#E9E9E9;--surf:#F4F4F4;--surf2:#EDEDED;--ctl:#BDBDBD;--lift:0 0 0 1px rgb(0 0 0/.05),0 2px 8px -2px rgb(0 0 0/.06);--float:0 1px 2px rgb(0 0 0/.05),0 10px 28px -10px rgb(0 0 0/.18);min-height:100vh;background:var(--surf);letter-spacing:-.005em}
.app .btn{height:40px;padding:0 18px;border-radius:999px;font-size:14px}
.app .btn-p{background:linear-gradient(#2A2A2A,#0D0D0D);color:#fff;box-shadow:0 6px 14px -6px rgb(0 0 0/.45)}
.app .btn-s{background:#fff;color:var(--ink2);border-color:transparent;box-shadow:var(--lift)}
.app .btn-do{border-color:transparent;box-shadow:0 0 0 1px #F2B8B3}
.app .btn-xl{height:56px;font-size:16px}
.app .btn-g{height:32px;padding:0 12px}
.app .b-ok{background:#E3F4E8;color:#17653A}
.app .card,.app .pcard{border:0;border-radius:24px;box-shadow:var(--lift)}
.app .pcard.on{box-shadow:0 0 0 2px #111}
.app .meter{background:#E9E9E9}.app .meter i{background:#111}
.app .inp{height:44px;border-radius:14px;border-color:#D9D9D9}
.app .chip{border-color:#D9D9D9}.app .chip.on{background:#111;border-color:#111}
.app .seg{background:#EDEDED}.app .seg button.on{background:#fff;color:var(--ink2);box-shadow:0 1px 2px rgb(0 0 0/.08)}
.app .modal{border-radius:28px}
.app .toast{left:50%;right:auto;transform:translateX(-50%);bottom:28px;border-radius:999px;padding:12px 20px;animation:none}
.app .rbtn:hover,.app .btn-g:hover{background:#EDEDED}
.app .live-dot{background:#111}
.app .kbd{background:#fff}
.strip{padding:10px 24px;text-align:center;font-size:13px;color:var(--ink);background:#EDEDED}
.strip.warn{background:#FFF1D6;color:#8A4B00;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px;font-size:14px;font-weight:500}
.topbar{position:relative;z-index:30;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px;padding:16px 32px;max-width:1200px;margin:0 auto}
.brand{display:flex;align-items:center;gap:10px;font:500 20px/24px Inter,sans-serif;letter-spacing:-.03em;color:var(--ink2)}
.pillnav{display:flex;gap:2px;padding:5px;background:rgb(255 255 255/.72);border-radius:999px;box-shadow:var(--float);backdrop-filter:blur(10px)}
.pn{display:flex;align-items:center;gap:8px;height:42px;padding:0 16px;border:0;border-radius:999px;background:transparent;color:var(--sub);font-size:14px;font-weight:500;transition:background-color 150ms,color 150ms,box-shadow 200ms}
.pn.on{background:#fff;color:var(--ink2);box-shadow:0 1px 2px rgb(0 0 0/.06),0 4px 12px -4px rgb(0 0 0/.14)}
.pn-n{min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#8A4B00;color:#fff;font-size:11px;line-height:18px;text-align:center;font-weight:500}
.tb-right{display:flex;align-items:center;justify-content:flex-end;gap:10px}
.round{flex:none;width:46px;height:46px;border:0;border-radius:50%;display:grid;place-items:center;background:#fff;color:var(--ink2);box-shadow:var(--float);transition:scale 160ms var(--ease),box-shadow 200ms}
.round:active{scale:.95}.round.on{box-shadow:0 0 0 2px #111,var(--float)}
.round.sm{width:32px;height:32px;box-shadow:none;background:#F4F4F4}
.who{display:flex;align-items:center;gap:6px;color:var(--sub);font-size:15px}
.who-n{white-space:nowrap}
.who-q{border:0;background:transparent;display:grid;place-items:center;width:28px;height:28px;border-radius:8px;color:var(--sub)}
.who-q:hover{background:#E8E8E8;color:var(--ink2)}
.avatar{flex:none;width:46px;height:46px;border:0;border-radius:50%;display:grid;place-items:center;background:#111;color:#fff;font:500 17px/1 Inter,sans-serif;box-shadow:var(--float)}
.avatar.sm{width:38px;height:38px;font-size:15px;box-shadow:none}
.menu-wrap{position:relative}
.menu{position:absolute;right:0;top:calc(100% + 10px);width:300px;max-width:calc(100vw - 24px);padding:8px;background:#fff;border-radius:22px;box-shadow:0 24px 56px -14px rgb(0 0 0/.3),0 0 0 1px rgb(0 0 0/.05);animation:pop 180ms var(--ease);transform-origin:top right}
.menu-h{display:flex;align-items:center;gap:12px;padding:10px 12px 12px;border-bottom:1px solid var(--line);margin-bottom:6px}
.menu-t{font-size:15px;font-weight:500;color:var(--ink2)}.menu-s{font-size:12px;color:var(--sub)}
.mi{display:flex;align-items:center;gap:12px;width:100%;height:42px;padding:0 12px;border:0;border-radius:12px;background:transparent;text-align:left;font-size:14px;color:var(--ink);transition:background-color 120ms}
.mi svg{flex:none;color:var(--sub)}.mi:hover{background:#F4F4F4}.mi[disabled]{opacity:.5}
.mi .kbd{margin-left:auto}.mi.warn,.mi.warn svg{color:#B42318}
.menu-cur{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px;font-size:14px;color:var(--ink)}
.menu-f{margin-top:6px;padding-top:6px;border-top:1px solid var(--line)}
.menu-f>p{padding:4px 12px;font-size:12px;line-height:16px;color:var(--sub)}.menu-bad{color:#B42318!important}
.wrap{max-width:960px;margin:0 auto;padding:12px 24px 40px}
.foot{padding:0 24px 32px;text-align:center;font-size:12px;color:var(--sub)}
.page-act{display:flex;justify-content:flex-end;margin-bottom:4px}
.home{max-width:560px;margin:0 auto;display:flex;flex-direction:column;gap:32px}
.notices{display:flex;flex-direction:column;gap:12px}.notices:empty{display:none}
.hero{text-align:center;padding-top:8px}
.hero-l{font-size:16px;color:var(--sub)}
.hero-n{margin-top:4px;font-size:clamp(52px,12vw,84px);line-height:1.02;font-weight:500;letter-spacing:-.045em;color:var(--ink2)}
.hero-s{margin-top:8px;font-size:14px;color:var(--sub)}
.hero-b{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:28px}
.blk-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;padding:0 4px}
.blk-h h2{font-size:17px;font-weight:500;letter-spacing:-.015em;color:var(--ink2)}.blk-s{font-size:12px;color:var(--sub)}
.stack{display:flex;flex-direction:column;gap:12px}
.list{padding:6px 18px}.list>div:last-child{border-bottom:0!important}
.empty{text-align:center;padding:36px 20px}
.empty-t{font-size:16px;font-weight:500;color:var(--ink2)}.empty-s{max-width:320px;margin:6px auto 0;color:var(--sub)}.empty .btn{margin-top:16px}
.receive{width:min(400px,100%);padding:20px 24px 24px;display:flex;flex-direction:column}
.receive-h{display:flex;align-items:center;justify-content:space-between}.receive-h h2{font-size:19px;font-weight:500;color:var(--ink2)}
.receive-p{margin-top:6px;text-align:center;font-size:14px;line-height:20px;color:var(--sub)}
.receive-q{display:flex;justify-content:center;margin:18px 0}.receive-q svg{border-radius:20px;border:0!important;box-shadow:var(--lift);padding:10px}
.receive-a{margin-top:14px;text-align:center;font-size:11px;line-height:16px;color:var(--sub);overflow-wrap:anywhere}
.receive-n{margin-top:10px;text-align:center;font-size:12px;line-height:17px;color:var(--sub)}
@media(max-width:900px){.topbar{grid-template-columns:1fr auto;padding:12px 16px}.pillnav{grid-column:1/-1;grid-row:2;justify-content:space-between}.pn{flex:1;justify-content:center;padding:0 10px}.wrap{padding:8px 16px 32px}}
@media(max-width:640px){.who-n{display:none}.pn span{display:none}.pn.on span{display:inline}.app .btn-xl{padding:0 12px}}
@media(prefers-reduced-motion:reduce){.menu{animation:none}.pn,.round{transition:none}}
`;
