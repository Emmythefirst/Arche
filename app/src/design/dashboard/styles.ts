// The design's stylesheet for the app, unchanged.
export const css = `:root{--s50:#EBFDE8;--s100:#DEF2DB;--s200:#CADFC6;--s300:#AEC5AB;--s400:#90AA8D;--s500:#6E8A6A;--s600:#587457;--s700:#445941;--s800:#2E402C;--s900:#1A2818;--ink:#2B332A;--ink2:#111611;--sub:#5F6B5E;--line:#E4E8E1;--surf:#F6F8F5;--surf2:#EDF1EA;--ctl:#859083;--ease:cubic-bezier(.23,1,.32,1)}
*{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:var(--ink);background:#fff;-webkit-font-smoothing:antialiased;font-size:14px;line-height:20px}
h1,h2,h3,p{margin:0}button{font:inherit;color:inherit;cursor:pointer}a{color:inherit;text-decoration:none}
.mono{font-family:'Geist Mono',ui-monospace,monospace}.num{font-variant-numeric:tabular-nums}
:focus-visible{outline:2px solid var(--s700);outline-offset:2px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:36px;padding:0 14px;border-radius:10px;font:500 13px/16px Inter,sans-serif;border:1px solid transparent;transition:scale 160ms var(--ease),background-color 150ms,border-color 150ms;white-space:nowrap}
.btn:active{scale:.97}.btn[disabled]{opacity:.5;cursor:not-allowed}.btn:active[disabled]{scale:1}
.btn-p{background:var(--s700);color:#fff}.btn-s{background:#fff;color:var(--ink2);border-color:#CDD4C9}.btn-d{background:#D92D20;color:#fff}.btn-g{background:transparent;color:var(--ink)}.btn-do{background:#fff;color:#B42318;border-color:#F2B8B3}
.badge{display:inline-flex;align-items:center;gap:6px;height:22px;padding:0 8px;border-radius:6px;font:500 12px/16px Inter,sans-serif;white-space:nowrap}
.b-ok{background:var(--s100);color:var(--s800)}.b-bad{background:#FFE8E6;color:#B42318}.b-warn{background:#FFF1D6;color:#8A4B00}.b-n{background:var(--surf2);color:var(--ink)}.b-info{background:#E6F0FF;color:#0058B0}
.dot{width:6px;height:6px;border-radius:50%;background:currentColor}
.nav{display:flex;align-items:center;gap:10px;width:100%;height:36px;padding:0 10px;border-radius:8px;background:transparent;border:0;text-align:left;color:var(--ink);font-size:14px;transition:background-color 150ms}
.nav.on{background:var(--surf2);color:var(--ink2);font-weight:500}.nav svg{flex:none}
.cnt{margin-left:auto;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:#fff;border:1px solid var(--line);font-size:12px;line-height:18px;text-align:center;color:var(--sub)}.cnt.hot{background:#8A4B00;border-color:#8A4B00;color:#fff}
.seg{display:inline-flex;padding:3px;background:var(--surf2);border-radius:10px;gap:2px}.seg button{height:30px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:var(--sub);font-size:13px;font-weight:500;transition:background-color 150ms,color 150ms}.seg button.on{background:#fff;color:var(--ink2);box-shadow:0 0 0 1px rgb(17 22 17/.06),0 1px 2px rgb(17 22 17/.08)}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:20px}
.pcard{display:block;width:100%;text-align:left;background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px;transition:border-color 150ms,box-shadow 200ms var(--ease),scale 160ms var(--ease)}.pcard:active{scale:.985}.pcard.on{border-color:var(--ink2);box-shadow:0 0 0 1px var(--ink2)}
.meter{height:6px;border-radius:999px;background:var(--s100);overflow:hidden}.meter i{display:block;height:100%;border-radius:999px;background:var(--s600);transition:width 400ms var(--ease)}
.inp{width:100%;height:40px;border:1px solid var(--ctl);border-radius:10px;padding:0 12px;font:400 14px Inter,sans-serif;color:var(--ink2);background:#fff}
.lab{display:block;font-size:13px;font-weight:500;color:var(--ink2);margin-bottom:8px}
.chip{height:32px;padding:0 14px;border-radius:999px;border:1px solid #CDD4C9;background:#fff;font-size:13px;font-weight:500;transition:background-color 150ms,border-color 150ms}.chip.on{background:var(--s800);color:#fff;border-color:var(--s800)}
.kv{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid var(--line);font-size:14px}.kv span:first-child{color:var(--sub)}.kv span:last-child{color:var(--ink2);font-weight:500;text-align:right}
.rbtn{display:flex;align-items:center;gap:12px;width:100%;padding:12px 8px;background:transparent;border:0;text-align:left;border-radius:10px;transition:background-color 150ms}
.ic{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center}
.perf{position:relative;height:24px;margin:0 -20px}.perf:before{content:"";position:absolute;left:20px;right:20px;top:11px;border-top:1.5px dashed #CCD4C8}.notch{position:absolute;top:0;width:24px;height:24px;border-radius:50%;background:var(--surf);box-shadow:inset 0 0 0 1px var(--line)}
.slide{position:relative;height:56px;border-radius:999px;background:var(--surf2);overflow:hidden;user-select:none;touch-action:none}.slide .fill{position:absolute;left:0;top:0;bottom:0;background:var(--s200)}.slide .lbl{position:absolute;inset:0;display:grid;place-items:center;font-weight:500;font-size:15px;color:var(--s800);pointer-events:none}
.thumb{position:absolute;left:4px;top:4px;width:48px;height:48px;border-radius:50%;background:var(--s700);color:#fff;border:0;display:grid;place-items:center;cursor:grab;touch-action:none}.thumb:active{cursor:grabbing}
.scrim{position:fixed;inset:0;background:rgb(17 22 17/.4);backdrop-filter:blur(4px);z-index:50;display:flex;align-items:center;justify-content:center;padding:16px;animation:fadein 200ms var(--ease)}
.modal{background:#fff;border-radius:20px;box-shadow:0 24px 64px rgb(17 22 17/.28);max-height:calc(100vh - 32px);overflow:auto;animation:pop 260ms var(--ease)}
.toast{position:fixed;right:24px;bottom:24px;z-index:70;background:#111611;color:#fff;border-radius:12px;padding:12px 16px;font-size:14px;max-width:360px;box-shadow:0 12px 32px rgb(17 22 17/.3);animation:rise 220ms var(--ease)}
.spin{width:16px;height:16px;border-radius:50%;border:2px solid var(--s300);border-top-color:var(--s700);animation:spin 800ms linear infinite;display:inline-block}
.scr{animation:rise 260ms var(--ease)}
input[type=range]{width:100%;accent-color:var(--s700);height:28px;margin:0}
input[type=number]{-moz-appearance:textfield;appearance:textfield}input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
@keyframes rise{
from{opacity:0;transform:translateY(8px)}
}
@keyframes fadein{
from{opacity:0}
}
@keyframes pop{
from{opacity:0;transform:scale(.97)}
}
@keyframes spin{
to{transform:rotate(360deg)}
}
.page>*{animation:rise 560ms var(--ease) both}
.page>*:nth-child(2){animation-delay:70ms}.page>*:nth-child(3){animation-delay:140ms}.page>*:nth-child(4){animation-delay:210ms}.page>*:nth-child(5){animation-delay:280ms}.page>*:nth-child(6){animation-delay:350ms}.page>*:nth-child(n+7){animation-delay:420ms}
.nav{position:relative}.nav.on{background:transparent}
.navpill{position:absolute;left:0;right:0;top:0;height:36px;border-radius:8px;background:var(--surf2);transition:transform 360ms var(--ease);pointer-events:none}
.pcard.newrow,.newrow{animation:slidein 520ms var(--ease),flashbg 1800ms ease-out}
.shakerow{animation:slidein 420ms var(--ease),shake 460ms 100ms cubic-bezier(.36,.07,.19,.97),flashred 1800ms ease-out}
.live-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--s600);animation:pulse 1.4s ease-out infinite}.live-dot.idle{animation:none;background:var(--s400)}
.pausebar{position:fixed;top:0;left:0;right:0;height:3px;z-index:80;background:repeating-linear-gradient(45deg,#E0A33A 0 10px,#8A4B00 10px 20px);background-size:28px 100%;animation:stripes 700ms linear infinite}
.acc{display:grid;transition:grid-template-rows 340ms var(--ease)}.acc>div{overflow:hidden;min-height:0}
.chev{flex:none;transition:transform 280ms var(--ease);color:var(--sub)}
.spark{stroke-dasharray:1;stroke-dashoffset:1;animation:drawl 1400ms 250ms var(--ease) forwards}
.stampin{animation:stamp 460ms var(--ease) both}
.medal{width:56px;height:56px;border-radius:50%;background:var(--s100);display:grid;place-items:center}
.tick{stroke-dasharray:40;stroke-dashoffset:0;animation:draw 520ms 120ms var(--ease) backwards}
.cmdi{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;height:40px;padding:0 12px;border:0;border-radius:10px;background:transparent;text-align:left;font-size:14px;color:var(--ink2);transition:background-color 120ms}.cmdi.on{background:var(--surf2)}
.kbd{font-family:'Geist Mono',monospace;font-size:11px;color:var(--sub);border:1px solid var(--line);border-radius:6px;padding:1px 6px}
.pcard,.card{transition:border-color 150ms,box-shadow 240ms var(--ease),transform 240ms var(--ease),scale 160ms var(--ease)}
@keyframes grow{from{transform:scaleY(0)}}
@keyframes slidein{from{opacity:0;transform:translateY(-16px) scale(.98)}}
@keyframes flashbg{0%{background-color:var(--s200)}100%{background-color:transparent}}
@keyframes flashred{0%{background-color:#FFD3CE}100%{background-color:transparent}}
@keyframes shake{10%,90%{transform:translateX(-2px)}20%,80%{transform:translateX(4px)}30%,50%,70%{transform:translateX(-6px)}40%,60%{transform:translateX(6px)}}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgb(88 116 87/.55)}100%{box-shadow:0 0 0 9px rgb(88 116 87/0)}}
@keyframes stripes{to{background-position:28px 0}}
@keyframes drawl{to{stroke-dashoffset:0}}
@keyframes stamp{0%{opacity:0;transform:scale(1.7) rotate(-6deg)}60%{opacity:1;transform:scale(.95) rotate(-1deg)}100%{transform:none}}
@keyframes draw{from{stroke-dashoffset:40}}
@media(hover:hover){.pcard:hover{transform:translateY(-3px);box-shadow:0 14px 30px -18px rgb(17 22 17/.3)}.card:hover{border-color:#D3DACF}.nav:hover{background:var(--surf2)}.btn-p:hover{background:var(--s800)}.btn-s:hover{background:var(--surf2)}.btn-g:hover{background:var(--surf2)}.btn-d:hover{background:#B42318}.btn-do:hover{background:#FFE8E6}.pcard:hover{border-color:var(--s400)}.rbtn:hover{background:var(--surf)}.chip:hover{border-color:var(--s500)}.seg button:hover{color:var(--ink2)}}
@media(prefers-reduced-motion:reduce){.scr,.scrim,.modal,.toast,.page>*,.newrow,.shakerow,.pausebar,.live-dot,.spark,.stampin,.tick,.page .grow{animation:none}.spark{stroke-dashoffset:0}.navpill,.acc,.chev,.pcard,.card{transition:none}.spin{animation:none;border-top-color:var(--s300)}.btn,.pcard,.meter i{transition:none}}`;
