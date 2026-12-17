// The design's stylesheet for the approval link, unchanged.
export const css = `:root{--s50:#EBFDE8;--s100:#DEF2DB;--s200:#CADFC6;--s300:#AEC5AB;--s400:#90AA8D;--s500:#6E8A6A;--s600:#587457;--s700:#445941;--s800:#2E402C;--s900:#1A2818;--ink:#2B332A;--ink2:#111611;--sub:#5F6B5E;--line:#E4E8E1;--surf:#F6F8F5;--surf2:#EDF1EA;--ease:cubic-bezier(.23,1,.32,1)}
*{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:var(--ink);background:#fff;-webkit-font-smoothing:antialiased;font-size:15px;line-height:22px}
h1,h2,p{margin:0}button{font:inherit;color:inherit;cursor:pointer}a{color:inherit;text-decoration:none}
.mono{font-family:'Geist Mono',ui-monospace,monospace}.num{font-variant-numeric:tabular-nums}
:focus-visible{outline:2px solid var(--s700);outline-offset:2px}
.btn{display:flex;align-items:center;justify-content:center;gap:8px;height:48px;width:100%;border-radius:999px;font:500 15px/20px Inter,sans-serif;border:1px solid transparent;transition:scale 160ms var(--ease),background-color 150ms}
.btn:active{scale:.97}.btn-p{background:var(--s700);color:#fff}.btn-s{background:#fff;color:var(--ink2);border-color:#CDD4C9}.btn-g{background:transparent;color:var(--sub)}
.badge{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:6px;font:500 12px/16px Inter,sans-serif}
.b-ok{background:var(--s100);color:var(--s800)}.b-warn{background:#FFF1D6;color:#8A4B00}.b-bad{background:#FFE8E6;color:#B42318}.dot{width:6px;height:6px;border-radius:50%;background:currentColor}
.kv{display:flex;justify-content:space-between;gap:16px;padding:13px 0;border-top:1px solid var(--line);font-size:14px;line-height:20px}.kv span:first-child{color:var(--sub);flex:none}.kv span:last-child{color:var(--ink2);font-weight:500;text-align:right}
.slide{position:relative;height:60px;border-radius:999px;background:var(--surf2);overflow:hidden;user-select:none;touch-action:none}.slide .fill{position:absolute;left:0;top:0;bottom:0;background:var(--s200)}.slide .lbl{position:absolute;inset:0;display:grid;place-items:center;font-weight:500;font-size:16px;color:var(--s800);pointer-events:none}
.thumb{position:absolute;left:4px;top:4px;width:52px;height:52px;border-radius:50%;background:var(--s700);color:#fff;border:0;display:grid;place-items:center;cursor:grab;touch-action:none}
.spin{width:18px;height:18px;border-radius:50%;border:2px solid var(--s300);border-top-color:var(--s700);animation:spin 800ms linear infinite;display:inline-block}
.scr{animation:rise 320ms var(--ease)}
.medal{width:72px;height:72px;border-radius:50%;background:var(--s100);display:grid;place-items:center;animation:pop 420ms var(--ease)}
.tick{stroke-dasharray:40;stroke-dashoffset:0;animation:draw 520ms 160ms var(--ease) backwards}
@keyframes rise{
from{opacity:0;transform:translateY(10px)}
}
@keyframes pop{
from{opacity:0;transform:scale(.84)}
}
@keyframes draw{
from{stroke-dashoffset:40}
}
@keyframes spin{
to{transform:rotate(360deg)}
}
@media(hover:hover){.btn-p:hover{background:var(--s800)}.btn-s:hover{background:var(--surf2)}.btn-g:hover{color:var(--ink2)}}
@media(prefers-reduced-motion:reduce){.scr,.medal,.tick{animation:none}.spin{animation:none;border-top-color:var(--s300)}.btn{transition:none}}`;
