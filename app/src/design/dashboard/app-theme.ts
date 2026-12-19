// How the signed-in app looks: soft grey ground, white rounded cards, black pill buttons, a bar across the top.
// Everything is scoped to .app, so the welcome screen and the landing page keep their own look.
export const appTheme = `
.app{--card:#fff;--lift:0 0 0 1px rgb(17 22 17/.06),0 2px 8px -2px rgb(17 22 17/.07);--float:0 1px 2px rgb(17 22 17/.06),0 10px 28px -10px rgb(26 40 24/.25);min-height:100vh;background:var(--surf);color:var(--ink);letter-spacing:-.005em}
.app h1{color:var(--ink2)}
.app .btn{height:40px;padding:0 18px;border-radius:999px;font-size:14px}
.app .btn-p{box-shadow:0 6px 14px -6px rgb(46 64 44/.5)}
.app .btn-s{background:#fff;color:var(--ink2);border-color:transparent;box-shadow:var(--lift)}
.app .btn-do{border-color:transparent;box-shadow:0 0 0 1px #F2B8B3}
.app .btn-xl{height:56px;font-size:16px}
.app .btn-g{height:32px;padding:0 12px}
.app .card,.app .pcard{border:0;border-radius:24px;box-shadow:var(--lift)}
.app .pcard.on{box-shadow:0 0 0 2px var(--s700)}
.app .inp{height:44px;border-radius:14px;border-color:var(--s200)}
.app .seg button.on{box-shadow:0 1px 2px rgb(17 22 17/.1)}
.app .modal{border-radius:28px}
.app .toast{left:50%;right:auto;transform:translateX(-50%);bottom:28px;border-radius:999px;padding:12px 20px;animation:none}
.app .rbtn:hover,.app .btn-g:hover{background:var(--surf2)}
.app .kbd{background:#fff}
.strip{padding:10px 24px;text-align:center;font-size:13px;color:var(--ink);background:var(--surf2)}
.strip.warn{background:#FFF1D6;color:#8A4B00;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px;font-size:14px;font-weight:500}
.topbar{position:sticky;top:0;z-index:40;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(max-content,1fr);align-items:center;gap:16px;padding:14px max(32px,calc((100% - 1136px)/2));background:rgb(246 248 245/.82);-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2)}
.brand{display:flex;align-items:center;gap:10px;font:500 20px/24px Inter,sans-serif;letter-spacing:-.03em;color:var(--ink2)}
.pillnav{display:flex;gap:2px;padding:5px;background:rgb(255 255 255/.8);border-radius:999px;box-shadow:var(--float);backdrop-filter:blur(10px)}
.pn{display:flex;align-items:center;gap:8px;height:42px;padding:0 16px;border:0;border-radius:999px;background:transparent;color:var(--sub);font-size:14px;font-weight:500;transition:background-color 150ms,color 150ms,box-shadow 200ms}
.pn.on{background:#fff;color:var(--ink2);box-shadow:0 1px 2px rgb(0 0 0/.06),0 4px 12px -4px rgb(0 0 0/.14)}
.pn-n{min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#8A4B00;color:#fff;font-size:11px;line-height:18px;text-align:center;font-weight:500}
.tb-right{display:flex;align-items:center;justify-content:flex-end;gap:10px}
.round{flex:none;width:46px;height:46px;border:0;border-radius:50%;display:grid;place-items:center;background:#fff;color:var(--ink2);box-shadow:var(--float);transition:scale 160ms var(--ease),box-shadow 200ms}
.round:active{scale:.95}.round.on{box-shadow:0 0 0 2px var(--s700),var(--float)}
.round.sm{width:32px;height:32px;box-shadow:none;background:var(--surf)}
.qa{display:flex;align-items:center;gap:10px;height:46px;padding:0 14px 0 16px;border:0;border-radius:999px;background:var(--card);box-shadow:var(--float);color:var(--sub);font-size:14px;min-width:46px;justify-content:center}
.qa:hover{color:var(--ink2)}.qa-k{margin-left:10px}.qa-t{white-space:nowrap}
.avatar{flex:none;width:46px;height:46px;border:0;border-radius:50%;display:grid;place-items:center;background:var(--s700);color:var(--s50);font:500 17px/1 Inter,sans-serif;box-shadow:var(--float)}
.avatar.sm{width:38px;height:38px;font-size:15px;box-shadow:none}
.menu-wrap{position:relative}
.menu{position:absolute;right:0;top:calc(100% + 10px);width:300px;max-width:calc(100vw - 24px);padding:8px;background:#fff;border-radius:22px;box-shadow:0 24px 56px -14px rgb(26 40 24/.35),0 0 0 1px rgb(17 22 17/.06);animation:pop 180ms var(--ease);transform-origin:top right}
.menu-h{display:flex;align-items:center;gap:12px;padding:10px 12px 12px;border-bottom:1px solid var(--line);margin-bottom:6px}
.menu-t{font-size:15px;font-weight:500;color:var(--ink2)}.menu-s{font-size:12px;color:var(--sub)}
.mi{display:flex;align-items:center;gap:12px;width:100%;height:42px;padding:0 12px;border:0;border-radius:12px;background:transparent;text-align:left;font-size:14px;color:var(--ink);transition:background-color 120ms}
.mi svg{flex:none;color:var(--sub)}.mi:hover{background:var(--surf)}.mi[disabled]{opacity:.5}
.mi .kbd{margin-left:auto}.mi.warn,.mi.warn svg{color:#B42318}
.menu-cur{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px;font-size:14px;color:var(--ink)}
.menu-f{margin-top:6px;padding-top:6px;border-top:1px solid var(--line)}
.menu-f>p{padding:4px 12px;font-size:12px;line-height:16px;color:var(--sub)}.menu-bad{color:#B42318!important}
.wrap{max-width:960px;margin:0 auto;padding:12px 24px 40px}
.foot{padding:0 24px 32px;text-align:center;font-size:12px;color:var(--sub)}
.page-act{display:flex;justify-content:flex-end;margin-bottom:4px}
.home{max-width:560px;margin:0 auto;display:flex;flex-direction:column;gap:32px}
.notices{display:flex;flex-direction:column;gap:12px}.notices:empty{display:none}
.hero{text-align:center;padding-top:48px}
.hero-l{display:inline-flex;align-items:center;gap:6px;font-size:16px;color:var(--sub)}
.eye{display:grid;place-items:center;width:32px;height:32px;margin-right:-6px;border:0;border-radius:10px;background:transparent;color:var(--sub);transition:background-color 150ms,color 150ms}.eye:hover{background:var(--surf2);color:var(--ink2)}
.hero-n{margin-top:4px;font-size:clamp(52px,12vw,84px);line-height:1.02;font-weight:500;letter-spacing:-.045em;color:var(--ink2)}
.hero-n.masked{font-size:clamp(34px,8vw,52px);line-height:1.4;letter-spacing:.18em;padding-top:10px}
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
.app h1{font-size:clamp(30px,4.4vw,42px)!important;line-height:1.08!important;font-weight:400!important;letter-spacing:-.035em!important}
.app h1+p{font-size:16px}
.app h1.pt{margin-top:26px}
.lead{margin-top:10px;font-size:16px;line-height:24px;color:var(--sub);max-width:640px}.lead strong{color:var(--ink2);font-weight:500}
.mrow{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-top:24px}
.empty.wide{padding:56px 24px}
.app .seg{background:transparent;padding:0;gap:8px;border-radius:0}
.app .seg button{height:40px;padding:0 16px;border-radius:999px;background:#fff;color:var(--ink);box-shadow:var(--lift)}
.app .seg button.on{background:var(--s800);color:#fff;box-shadow:none}
.avatar.big{width:64px;height:64px;font-size:24px}
.settings{max-width:640px;margin:0 auto}.settings h1{margin-bottom:20px}
.tkt{padding:0!important;overflow:hidden}
.tkt-top{display:flex;align-items:center;gap:16px;padding:24px 24px 8px}
.tkt-n{font-size:22px;font-weight:500;letter-spacing:-.02em;color:var(--ink2)}.tkt-s{margin-top:2px;font-size:14px;color:var(--sub)}
.tkt-btns{padding:10px 24px 22px}
.tkt-sep{position:relative;border-top:2px dashed var(--s200)}
.tkt-sep:before,.tkt-sep:after{content:"";position:absolute;top:-11px;width:20px;height:20px;border-radius:50%;background:var(--surf)}.tkt-sep:before{left:-10px}.tkt-sep:after{right:-10px}
.tkt-bot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 24px;background:var(--surf2)}
.tkt-l{font-size:13px;color:var(--sub)}.tkt-a{margin-top:2px;font-size:14px;color:var(--ink2)}
.sgroup{margin-top:28px}.sgroup-t{margin:0 0 8px 6px;font-size:14px;line-height:20px;font-weight:400;color:var(--sub)}
.sgroup-n{margin:10px 6px 0;font-size:13px;line-height:19px;color:var(--sub)}
.slist{padding:4px 0!important}
.srow{display:flex;align-items:center;gap:14px;width:100%;padding:14px 20px;border:0;background:transparent;text-align:left;color:var(--ink2)}
.srow+.srow{border-top:1px solid var(--line)}
button.srow:hover,a.srow:hover{background:var(--surf)}
.sic{flex:none;width:38px;height:38px;border-radius:50%;background:var(--surf2);display:grid;place-items:center;color:var(--ink2);font-size:15px}
.srow-t{flex:1;min-width:0;display:flex;flex-direction:column}.srow-a{font-size:15px;line-height:21px;color:var(--ink2)}.srow-b{font-size:13px;line-height:18px;color:var(--sub)}
.srow-v{font-size:15px;color:var(--sub)}.srow>svg{flex:none;color:var(--sub)}
.signout{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:52px;margin-top:28px;border:0;border-radius:999px;background:#fff;box-shadow:var(--lift);font:500 16px/1 Inter,sans-serif;color:var(--ink2)}
.signout.out{color:#B42318}.signout-n{margin-top:8px;text-align:center;font-size:13px;color:var(--sub)}
.swin{width:min(440px,100%);padding:20px 24px 24px}
.cur{display:flex;align-items:center;gap:14px;width:100%;padding:10px 8px;border:0;border-radius:14px;background:transparent;text-align:left}.cur:hover{background:var(--surf)}
.tokenbox{margin:12px 0 16px;padding:12px 14px;background:var(--surf);border-radius:14px;overflow-wrap:anywhere;font-size:12px;line-height:18px}
.money{max-width:960px;margin:0 auto}
.sec{margin:34px 0 4px;font-size:22px!important;font-weight:400;letter-spacing:-.025em;color:var(--ink2)}.sec-s{margin-bottom:14px;font-size:14px;color:var(--sub)}
.money .lead+.sec{margin-top:28px}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.tile{display:flex;flex-direction:column;justify-content:space-between;gap:28px;min-height:200px;padding:20px;border:0;border-radius:24px;background:#fff;box-shadow:var(--lift);text-align:left;color:var(--ink2)}
button.tile{transition:transform 200ms var(--ease),box-shadow 200ms}button.tile:hover{transform:translateY(-2px);box-shadow:0 14px 30px -18px rgb(26 40 24/.4),var(--lift)}button.tile[disabled]{opacity:.6}
.tile-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.tile-go{color:var(--sub)}
.tile-who{display:flex;flex-direction:column;align-items:flex-end;font-size:14px;color:var(--ink2)}.tile-who .mono{font-size:12px;color:var(--sub)}
.tile-t{display:block;font-size:16px;font-weight:500;color:var(--ink2)}.tile-d{display:block;margin-top:4px;font-size:13px;line-height:18px;color:var(--sub)}
.tile-b{display:flex;gap:8px;margin-top:14px}
.sendcard{max-width:640px}
.sendconfirm{margin-top:14px;padding:14px 16px;border-radius:16px;background:var(--surf);font-size:14px;line-height:20px;color:var(--ink2)}
.switch{flex:none;position:relative;width:52px;height:30px;padding:0;border:0;border-radius:999px;background:var(--s200);transition:background-color 180ms}
.switch span{position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgb(0 0 0/.25);transition:transform 200ms var(--ease)}
.switch.on{background:var(--s700)}.switch.on span{transform:translateX(22px)}
.textbtn{border:0;background:none;padding:0;font-size:13px;color:var(--sub);text-decoration:underline;text-underline-offset:3px}.textbtn:hover{color:#B42318}
.delwarn{margin-top:16px;padding:14px 16px;border-radius:16px;background:#FFF1D6;color:#8A4B00;font-size:14px;line-height:20px}.delwarn .btn{margin-top:10px}
.app .btn-d{background:#D92D20;color:#fff}
/* Dark: the same app on a dark ground. The greens turn into light tints for text and into mid greens for buttons. */
.app.dark{--card:#171F16;--surf:#0F140E;--surf2:#1C241B;--line:#283226;--ink:#D3DCD1;--ink2:#F1F5EF;--sub:#93A18F;--ctl:#4A584A;--s50:#1B281A;--s100:#233421;--s200:#2F4530;--s300:#415C42;--s400:#6E8A6A;--s500:#8CA888;--s600:#7DAE78;--s700:#A8D3A3;--s800:#C2E6BD;--s900:#E1F4DE;--lift:0 0 0 1px rgb(255 255 255/.06),0 2px 8px -2px rgb(0 0 0/.5);--float:0 1px 2px rgb(0 0 0/.4),0 10px 28px -10px rgb(0 0 0/.7);color-scheme:dark}
.app.dark .card,.app.dark .pcard,.app.dark .tile,.app.dark .btn-s,.app.dark .round,.app.dark .modal,.app.dark .menu,.app.dark .signout,.app.dark .seg button,.app.dark .chip,.app.dark .inp,.app.dark .kbd,.app.dark .pn.on{background:var(--card)}
.app.dark .receive-q svg{background:#fff}
.app.dark .btn-p{background:#4F7B4C;color:#fff;box-shadow:0 6px 14px -6px rgb(0 0 0/.6)}.app.dark .btn-p:hover{background:#5C8A58}
.app.dark .btn-s{color:var(--ink2)}
.app.dark .chip.on,.app.dark .seg button.on{background:#4F7B4C;color:#fff}
.app.dark .avatar{background:#4F7B4C;color:#fff}
.app.dark .topbar{background:rgb(15 20 14/.82)}
.app.dark .pillnav{background:rgb(23 31 22/.8)}
.app.dark .pn.on{color:var(--ink2);box-shadow:0 1px 2px rgb(0 0 0/.4)}
.app.dark .mi:hover,.app.dark button.srow:hover,.app.dark a.srow:hover,.app.dark .cur:hover{background:var(--surf2)}
.app.dark .strip.warn,.app.dark .delwarn,.app.dark [style*="background: rgb(255, 241, 214)"],.app.dark [style*="background: rgb(255, 248, 232)"]{background:#33290F!important;border-color:#5A4515!important}
.app.dark [style*="color: rgb(138, 75, 0)"],.app.dark .strip.warn,.app.dark .delwarn{color:#F2C27B!important}
.app.dark [style*="color: rgb(180, 35, 24)"],.app.dark .signout.out,.app.dark .mi.warn,.app.dark .mi.warn svg{color:#FF8F85!important}
.app.dark .b-bad{background:#3A1B18;color:#FF9A90}.app.dark .b-warn{background:#33290F;color:#F2C27B}.app.dark .b-info{background:#16283E;color:#8CC2FF}.app.dark .b-ok{background:var(--s100);color:var(--s800)}
.app.dark .btn-do{background:var(--card);color:#FF8F85;box-shadow:0 0 0 1px #5A2A26}
.app.dark .tkt-bot{background:var(--surf2)}
.app.dark .switch{background:#34413A}.app.dark .switch.on{background:#4F7B4C}
.app.dark .meter{background:#243023}.app.dark .meter i{background:#6FA86A}
.app.dark [style*="background: rgb(255, 232, 230)"]{background:#3A1B18!important}
.app.dark .ic[style*="background"]{filter:brightness(.8)}
.app.dark [style*="background: rgb(255, 255, 255)"]:not(svg):not(.avatar){background:var(--card)!important;color:var(--ink)!important}
.sel{position:relative;min-width:0}.sel.auto{display:inline-block}
.sel-b{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;height:44px;padding:0 14px 0 18px;border:1px solid var(--s200);border-radius:999px;background:var(--card);color:var(--ink2);font:400 14px/1 Inter,sans-serif;text-align:left;transition:border-color 150ms,box-shadow 150ms}
.sel-b span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sel-b svg{flex:none;color:var(--sub);transition:transform 200ms var(--ease)}
.sel-b[aria-expanded="true"]{border-color:var(--s600);box-shadow:0 0 0 3px rgb(88 116 87/.18)}.sel-b[aria-expanded="true"] svg{transform:rotate(180deg)}
.sel-m{position:absolute;z-index:60;left:0;min-width:100%;top:calc(100% + 8px);max-height:280px;overflow:auto;margin:0;padding:6px;list-style:none;background:var(--card);border-radius:18px;box-shadow:0 20px 48px -14px rgb(26 40 24/.35),0 0 0 1px rgb(17 22 17/.06);animation:pop 160ms var(--ease);transform-origin:top left}
.sel-o{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:40px;padding:0 12px;border-radius:12px;font-size:14px;color:var(--ink2);cursor:pointer;white-space:nowrap}
.sel-o.at{background:var(--s100)}.sel-o.on{font-weight:500;color:var(--s800)}.sel-o svg{flex:none;color:var(--s700)}.sel-o.off{opacity:.4;cursor:not-allowed}
.curlist{margin-top:10px;max-height:min(52vh,420px);overflow:auto;overscroll-behavior:contain;margin-right:-8px;padding-right:8px}.cur[disabled]{opacity:.45;cursor:not-allowed}.cur .sic{font-size:13px}
.app .page>*:has(.sel-b[aria-expanded="true"]),.app .modal :has(.sel-b[aria-expanded="true"]){position:relative;z-index:30}
html:has(.app){scrollbar-gutter:stable}
body:has(.app .scrim){overflow:hidden}
.app .modal,.sel-m{overscroll-behavior:contain}
.sic.flag{padding:0;object-fit:cover;border:1px solid var(--line);background:var(--card)}
.back{display:inline-flex;align-items:center;gap:8px;height:40px;margin:4px 0 8px -6px;padding:0 14px 0 10px;border:0;border-radius:999px;background:transparent;color:var(--sub);font:500 14px/1 Inter,sans-serif;transition:background-color 150ms,color 150ms}.back:hover{background:var(--surf2);color:var(--ink2)}
.bell-wrap .round{position:relative}
.bell-n{position:absolute;top:-3px;right:-3px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#B5530A;color:#fff;font-size:11px;line-height:20px;font-weight:500;text-align:center;box-shadow:0 0 0 2px var(--surf)}
.bellp{width:380px;max-height:min(70vh,560px);overflow:auto;overscroll-behavior:contain}
.bell-h{padding:10px 12px 8px}
.bn{display:flex;flex-direction:column;align-items:flex-start;gap:4px;width:100%;padding:12px;border:0;border-radius:14px;background:transparent;text-align:left;color:var(--ink2)}
button.bn:hover{background:var(--surf)}.bn+.bn{border-top:1px solid var(--line);border-radius:0 0 14px 14px}
.bn-t{font-size:14px;line-height:20px;color:var(--ink2)}.bn-s{font-size:12px;line-height:17px;color:var(--sub)}
.bn-x{align-self:flex-end;margin-top:2px}
.bell-empty{padding:18px 14px 20px;font-size:14px;line-height:20px;color:var(--sub);text-align:center}
.mandates{max-width:640px;margin:0 auto}
.mandates .mrow+div{margin-top:20px}
.pass-l{display:block;font-size:12px;line-height:16px;color:var(--sub)}.pass-sub{display:block;font-size:13px;line-height:18px;color:var(--sub)}
.sr-only{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
/* The running mandates, as boarding passes held in a fan. Each step back sits further right and leans a little more. */
.fan{--w:290px;--h:clamp(430px,calc(100vh - 330px),470px);--x1:52px;--x2:88px;--x3:98px;--r1:3deg;--r2:6deg;--r3:9deg;--reach:var(--x3);--tail:76px;--bx:var(--x3);--br:var(--r3);margin-top:24px}
.fan[data-n="1"]{--reach:0px;--tail:0px}
.fan[data-n="2"]{--reach:var(--x1);--tail:28px;--bx:var(--x1);--br:var(--r1)}
.fan[data-n="3"]{--reach:var(--x2);--tail:52px;--bx:var(--x2);--br:var(--r2)}
.fan-hand{position:relative;width:calc(var(--w) + var(--reach) + var(--tail));max-width:100%;height:calc(var(--h) + 34px);margin:0 auto;touch-action:pan-y}
.bp{position:absolute;left:0;top:6px;width:var(--w);height:var(--h);padding:0;border:0;border-radius:24px;background:transparent;text-align:left;color:var(--ink2);transform-origin:50% 100%;filter:drop-shadow(0 1px 1px rgb(17 22 17/.1)) drop-shadow(0 10px 14px rgb(26 40 24/.16));transition:transform 420ms var(--ease),opacity 300ms,translate 200ms var(--ease);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.bp[data-d="1"]{transform:translateX(var(--x1)) rotate(var(--r1))}
.bp[data-d="2"]{transform:translateX(var(--x2)) rotate(var(--r2))}
.bp[data-d="3"]{transform:translateX(var(--x3)) rotate(var(--r3))}
.bp[data-out]{opacity:0;pointer-events:none}
.bp:focus-visible{outline:none}.bp:focus-visible .bp-in{box-shadow:inset 0 0 0 3px #6FA86A}
@media(hover:hover){.bp:not([data-d="0"]):hover{translate:0 -10px}}
/* The notches are cut out of the card itself, so whatever is behind shows through them. */
.bp-in{--tear:136px;position:relative;display:flex;flex-direction:column;width:100%;height:100%;overflow:hidden;border-radius:24px;background:var(--card);-webkit-mask:radial-gradient(circle at 0 calc(100% - var(--tear)),#0000 11px,#000 11.5px) left/51% 100% no-repeat,radial-gradient(circle at 100% calc(100% - var(--tear)),#0000 11px,#000 11.5px) right/51% 100% no-repeat;mask:radial-gradient(circle at 0 calc(100% - var(--tear)),#0000 11px,#000 11.5px) left/51% 100% no-repeat,radial-gradient(circle at 100% calc(100% - var(--tear)),#0000 11px,#000 11.5px) right/51% 100% no-repeat}
.bp-band{display:flex;flex:none;justify-content:space-between;align-items:center;height:56px;padding:0 20px;background:#2E402C;color:#EBFDE8;transition:background 300ms}
.bp[data-d="1"] .bp-band{background:#4A6347}.bp[data-d="2"] .bp-band{background:#668262}.bp[data-d="3"] .bp-band{background:#819C7D}
.bp-brand{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;letter-spacing:-.02em}
.bp-status{height:24px;padding:0 10px;border-radius:999px;background:rgb(235 253 232/.16);font-size:12px;line-height:24px;transition:opacity 200ms}
.bp-body{display:flex;flex:1;min-height:0;flex-direction:column;justify-content:space-between;padding:16px 20px 16px;transition:opacity 260ms}
.bp-name{display:-webkit-box;min-height:48px;overflow:hidden;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:19px;line-height:24px;font-weight:500;letter-spacing:-.015em}
.bp-route{display:flex;align-items:flex-end;gap:12px}
.bp-route>span:not(.bp-path){display:block;min-width:0}.bp-route b{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:22px;line-height:28px;font-weight:500;letter-spacing:-.025em}
.bp-route>span:first-child{flex:none}.bp-route>.bp-to{text-align:right;max-width:62%}
.bp-path{display:flex;flex:1;min-width:34px;align-items:center;height:28px;color:var(--s700)}
.bp-path:before,.bp-path:after{content:"";flex:1;border-top:2px dotted var(--s200)}.bp-path svg{flex:none;margin:0 6px}
.bp-left{display:block;font-size:42px;line-height:48px;font-weight:500;letter-spacing:-.04em}
.bp-body .meter{display:block;height:8px;margin-top:6px}.bp-body .meter i{display:block}
.bp-figs{display:flex;justify-content:space-between;gap:8px;white-space:nowrap}.bp-figs>span>span{display:block}.bp-figs .num{font-size:15px;line-height:22px;font-weight:500}.bp-figs>span:last-child{text-align:right}
.bp-stub{display:flex;flex:none;flex-direction:column;justify-content:space-between;height:var(--tear);padding:14px 20px 16px;border-top:2px dashed var(--s200);background:var(--surf2)}
.bp-where,.bp-bars{transition:opacity 260ms}.bp-where>span:last-child{display:-webkit-box;overflow:hidden;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:13px;line-height:18px}
.bp-bars{display:flex;justify-content:space-between;height:36px;overflow:hidden}.bp-bars i{flex:none;height:100%;background:var(--ink2);opacity:.85}
.bp-spine{position:absolute;right:11px;top:70px;bottom:calc(var(--tear) + 14px);display:flex;gap:12px;overflow:hidden;writing-mode:vertical-rl;white-space:nowrap;font-size:14px;line-height:18px;opacity:0;transition:opacity 260ms}
.bp-spine>span{overflow:hidden;text-overflow:ellipsis;min-height:0}.bp-spine b{flex:none;font-weight:600}
.bp[data-d="1"] .bp-spine,.bp[data-d="2"] .bp-spine{opacity:1}
.app.dark .bp-in{box-shadow:inset 0 0 0 1px rgb(255 255 255/.11)}.app.dark .bp:focus-visible .bp-in{box-shadow:inset 0 0 0 3px #6FA86A}
.bp:not([data-d="0"]) .bp-body,.bp:not([data-d="0"]) .bp-where,.bp:not([data-d="0"]) .bp-bars,.bp:not([data-d="0"]) .bp-status{opacity:0}
.bp.fresh .bp-in{animation:flashbg 1800ms ease-out}
/* Turning the hand: the front pass lifts, slides out to the left and drops to the back; drawing round is the reverse. */
.bp.tuck{animation:tuck 460ms var(--ease)}
.bp.draw{animation:draw 460ms var(--ease)}
@keyframes tuck{0%{transform:translateX(var(--dx,0px));opacity:1;z-index:30}45%{transform:translate(-46%,-14px) rotate(-9deg);opacity:1;z-index:30}46%{z-index:0}}
@keyframes draw{0%{transform:translateX(var(--bx)) rotate(var(--br));z-index:0}50%{transform:translate(-46%,-14px) rotate(-9deg);opacity:1;z-index:0}51%{z-index:30}}
.fan-nav{display:flex;justify-content:center;align-items:center;gap:14px;margin-top:6px}
.app .fan-nav .round{width:38px;height:38px;background:var(--card);box-shadow:var(--lift)}
.fan-dots{display:flex;align-items:center}.fan-dots button{display:grid;place-items:center;width:18px;height:28px;padding:0;border:0;background:transparent}
.fan-dots button:before{content:"";width:7px;height:7px;border-radius:4px;background:var(--s200);transition:width 240ms var(--ease),background 240ms}.fan-dots button.on{width:30px}.fan-dots button.on:before{width:20px;background:var(--s700)}
.fan-count{min-width:64px;text-align:center;font-size:13px;color:var(--sub)}
.endl{margin-top:20px;padding:6px 20px!important}
.endl>button{display:flex;align-items:center;gap:16px;width:100%;padding:14px 0;border:0;background:transparent;text-align:left;font-size:14px;line-height:20px;color:var(--ink2)}.endl>button+button{border-top:1px solid var(--line)}
.endl .pw-t>span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.endl-n{display:flex;flex:none;flex-direction:column;align-items:flex-end}.endl-n small{font-size:12px;color:var(--sub)}
@media(max-width:640px){.fan{--w:clamp(236px,calc(100vw - 124px),268px);--x1:36px;--x2:60px;--x3:68px;--r1:2deg;--r2:4deg;--r3:6deg;--tail:46px;--h:440px}.bp-in{--tear:124px}.bp-bars{height:28px}.mandates .lead{font-size:14px;line-height:20px}.mandates .mrow{flex-wrap:nowrap;gap:8px;margin-top:16px}.mandates .seg{flex-wrap:nowrap}.app .mandates .seg button{padding:0 12px;white-space:nowrap}.mandates .mrow>.btn{flex:none;width:40px;height:40px;padding:0;font-size:0;justify-content:center;gap:0}.fan{margin-top:16px}.fan{margin-left:-16px;margin-right:-16px;overflow-x:clip}.fan[data-n="1"]{--w:min(320px,calc(100vw - 64px));--tail:0px}.fan[data-n="2"]{--w:clamp(236px,calc(100vw - 92px),300px);--tail:18px}.fan[data-n="3"]{--tail:32px}}
@media(prefers-reduced-motion:reduce){.bp,.bp.tuck,.bp.draw{animation:none;transition:none}}
.empty-i{display:grid;place-items:center;width:56px;height:56px;margin:0 auto 14px;border-radius:50%;background:var(--surf2);color:var(--ink2)}
.passwin{width:min(520px,100%);padding:22px 24px 24px}
.pw-head{display:flex;justify-content:space-between;align-items:center}
.pw-name{margin-top:12px;font-size:22px;line-height:28px;font-weight:500;letter-spacing:-.02em;color:var(--ink2)}
.pw-box{margin-top:16px;padding:18px;border-radius:20px;background:var(--surf)}.pw-n{font-size:40px;line-height:46px;font-weight:500;letter-spacing:-.035em;color:var(--ink2)}
.pw-h{margin:20px 0 2px;font-size:13px;color:var(--sub)}
.pw-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line);font-size:14px;color:var(--ink2)}
.pw-t{flex:1;min-width:0;display:flex;flex-direction:column}.pw-t small{font-size:12px;color:var(--sub)}
.pw-acts{display:flex;flex-direction:column;gap:10px;margin-top:22px}.pw-two{display:flex;gap:10px}.pw-two .btn{flex:1;height:44px}
.pw-confirm{margin-top:22px;padding:14px 16px;border-radius:16px;background:#FFF8E8;color:#2B332A;font-size:14px;line-height:20px}
.app.dark .pw-confirm{background:#33290F;color:var(--ink2)}
.pw-note{margin-top:12px;font-size:12px;line-height:18px;color:var(--sub);text-align:center}
.app .page>.scrim{animation:fadein 200ms var(--ease) both!important}
@media(max-width:1180px){.qa-t,.qa-k{display:none}.qa{padding:0;width:46px}}
@media(max-width:900px){.brand{display:none}.topbar{grid-template-columns:minmax(0,1fr) auto;padding:10px 16px;gap:10px}.pillnav{justify-self:start}.pn{justify-content:center;padding:0 14px}.wrap{padding:8px 16px 32px}}
@media(max-width:720px){.pn{padding:0 13px}.pn span{display:none}.pn.on span{display:inline}.app .btn-xl{padding:0 12px}.tb-right{gap:8px}}
/* Phone: the way Talise lays out its app. The avatar and search stay at the top; the four screens float in a bar at the
   bottom with the agents beside it, and windows rise from the bottom as sheets. */
@media(max-width:640px){
.topbar{grid-template-columns:auto 1fr auto auto;padding:calc(10px + env(safe-area-inset-top,0px)) 16px 10px;background:rgb(246 248 245/.94);-webkit-backdrop-filter:none;backdrop-filter:none}
.app.dark .topbar{background:rgb(15 20 14/.94)}
.tb-right{display:contents}
.menu-wrap{grid-column:1;grid-row:1;justify-self:start}
.qa{grid-column:3;grid-row:1}
.bell-wrap{grid-column:4;grid-row:1;margin-left:8px}
.menu.bellp{left:auto;right:0;transform-origin:top right;width:min(380px,calc(100vw - 32px))}
.menu{left:0;right:auto;transform-origin:top left;width:min(320px,calc(100vw - 32px))}
.pillnav{position:fixed;justify-self:stretch;width:auto;z-index:45;left:16px;right:92px;bottom:calc(14px + env(safe-area-inset-bottom,0px));gap:0;padding:6px;background:rgb(255 255 255/.9);box-shadow:0 12px 32px -8px rgb(26 40 24/.35),0 0 0 1px rgb(17 22 17/.05)}
.app.dark .pillnav{background:#1B241A;box-shadow:0 12px 32px -8px rgb(0 0 0/.7),0 0 0 1px rgb(255 255 255/.09)}
.app.dark .round.agent{box-shadow:0 12px 32px -8px rgb(0 0 0/.7),0 0 0 1px rgb(255 255 255/.09)}
.pn{position:relative;flex:1;height:54px;padding:0!important;justify-content:center;color:var(--sub)}
.pn svg{width:25px;height:25px}
.pn span{display:none!important}
.pn.on,.app.dark .pn.on{background:transparent;box-shadow:none;color:var(--ink2)}
.pn.on:before{content:"";position:absolute;top:3px;left:50%;margin-left:-2.5px;width:5px;height:5px;border-radius:50%;background:var(--ink2)}
.pn-n{position:absolute;top:8px;left:calc(50% + 6px)}
.round.agent{position:fixed;z-index:45;right:16px;bottom:calc(14px + env(safe-area-inset-bottom,0px));width:66px;height:66px}
.round.agent svg{width:28px;height:28px}
.wrap{padding:6px 16px 24px}
.foot{padding-bottom:calc(120px + env(safe-area-inset-bottom,0px))}
.app .toast{bottom:calc(98px + env(safe-area-inset-bottom,0px));max-width:calc(100vw - 32px)}
.hero{padding-top:32px}
.srow:has(.seg){flex-wrap:wrap}.srow:has(.seg) .seg{order:3;width:100%;margin-top:4px}.srow:has(.seg) .seg button{flex:1}
.settings h1,.money h1{margin-top:6px}
.app .scrim:not(.cmdk){align-items:flex-end!important;padding:0!important}
.app .scrim:not(.cmdk)>.modal{width:100%!important;max-width:100%!important;margin:0!important;border-radius:28px 28px 0 0!important;max-height:92dvh;padding-bottom:calc(22px + env(safe-area-inset-bottom,0px));animation:sheet 300ms var(--ease)}
.app .scrim:not(.cmdk)>.modal:before{content:"";display:block;width:40px;height:5px;margin:0 auto 14px;border-radius:3px;background:var(--s200)}
.app .scrim.cmdk{padding-left:12px!important;padding-right:12px!important}
}
@keyframes sheet{from{transform:translateY(48px);opacity:0}}
@media(prefers-reduced-motion:reduce){.menu{animation:none}.pn,.round{transition:none}}
`;
