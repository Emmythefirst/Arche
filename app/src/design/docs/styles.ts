// The docs, in the landing page's green and type.
export const css = `:root{--s50:#EBFDE8;--s100:#DEF2DB;--s200:#CADFC6;--s300:#AEC5AB;--s700:#445941;--s800:#2E402C;--s900:#1A2818;--ink:#2B332A;--ink2:#111611;--sub:#5F6B5E;--line:#E4E8E1;--surf:#F6F8F5;--surf2:#EDF1EA;--ease:cubic-bezier(.23,1,.32,1)}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:var(--ink);background:#fff;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}h1,h2,h3,p,ul,ol{margin:0;padding:0}button{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--s700);outline-offset:2px}
.num{font-variant-numeric:tabular-nums}
.top{position:sticky;top:0;z-index:20;background:rgb(255 255 255/.85);-webkit-backdrop-filter:blur(16px) saturate(180%);backdrop-filter:blur(16px) saturate(180%);border-bottom:1px solid var(--line)}
.top>div{display:flex;align-items:center;justify-content:space-between;gap:16px;max-width:1120px;height:64px;margin:0 auto;padding:0 24px}
.mark{display:flex;align-items:center;gap:10px;font-size:20px;font-weight:500;letter-spacing:-.03em;color:var(--ink2)}
.mark em{padding-left:10px;border-left:1px solid var(--line);font-style:normal;font-size:15px;letter-spacing:0;color:var(--sub)}
.btn{display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 18px;border-radius:999px;font-size:15px;font-weight:500;background:var(--s700);color:#fff}
.page{display:grid;grid-template-columns:220px minmax(0,1fr);gap:72px;max-width:1120px;margin:0 auto;padding:40px 24px 120px}
.toc{position:sticky;top:104px;align-self:start;max-height:calc(100vh - 128px);overflow:auto;overscroll-behavior:contain}
.toc-b{display:none}
.toc-l>div+div{margin-top:24px}.toc-l p{margin-bottom:6px;font-size:13px;font-weight:600;color:var(--ink2)}
.toc-l a{display:block;padding:6px 0 6px 14px;border-left:2px solid var(--line);font-size:14px;line-height:20px;color:var(--sub);transition:color 150ms,border-color 150ms}
.toc-l a:hover{color:var(--ink2)}.toc-l a.on{border-left-color:var(--s700);color:var(--ink2);font-weight:500}
article{max-width:680px;font-size:16px;line-height:27px}
article h1{font-size:clamp(34px,4.4vw,46px);line-height:1.08;font-weight:500;letter-spacing:-.035em;color:var(--ink2);text-wrap:balance}
.intro{margin-top:14px;font-size:19px;line-height:30px;color:var(--sub)}
article section{scroll-margin-top:88px;padding-top:56px}
article h2{font-size:28px;line-height:34px;font-weight:500;letter-spacing:-.025em;color:var(--ink2);text-wrap:balance}
article h3{margin-top:28px;font-size:18px;line-height:26px;font-weight:500;letter-spacing:-.01em;color:var(--ink2)}
article p,article ul,article ol,.tablewrap,pre,.ticket,.note{margin-top:14px}
article ul,article ol{padding-left:22px}article li+li{margin-top:6px}article li::marker{color:var(--sub)}
article a{color:var(--s700);text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--s300)}article a:hover{text-decoration-color:var(--s700)}
article strong{font-weight:600;color:var(--ink2)}
code{padding:1px 6px;border-radius:6px;background:var(--surf2);font-family:'Geist Mono',ui-monospace,monospace;font-size:13.5px;overflow-wrap:anywhere}
pre{overflow-x:auto;padding:16px 18px;border-radius:14px;background:var(--s900);color:var(--s50);font-family:'Geist Mono',ui-monospace,monospace;font-size:13.5px;line-height:22px}
pre code{padding:0;background:none;overflow-wrap:normal}
.tablewrap{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:14px;line-height:21px}
th{text-align:left;font-weight:600;color:var(--ink2)}th,td{padding:10px 16px 10px 0;border-bottom:1px solid var(--line);vertical-align:top}th:last-child,td:last-child{padding-right:0}
.note{padding:14px 18px;border-radius:14px;background:var(--s50);border:1px solid var(--s200)}
/* A mandate, drawn as the pass the app shows, with what each part means. */
.ticket{display:grid;grid-template-columns:minmax(0,1fr) 190px;overflow:hidden;border-radius:20px;box-shadow:0 0 0 1px rgb(17 22 17/.08),0 18px 34px -24px rgb(26 40 24/.35);font-size:14px;line-height:20px}
.ticket-a{padding:18px 20px}.ticket-b{padding:18px 20px;border-left:2px dashed var(--s200);background:var(--surf)}
.ticket-t{font-size:18px;line-height:24px;font-weight:500;color:var(--ink2)}
.ticket dl{display:flex;flex-wrap:wrap;gap:14px 28px;margin:16px 0 0}.ticket dt{font-size:12px;color:var(--sub)}.ticket dd{margin:0;font-size:16px;font-weight:500;color:var(--ink2)}
.ticket-b dl{margin:0;flex-direction:column;gap:14px}.ticket-b dd{font-size:14px}
.faq details{border-top:1px solid var(--line);padding:14px 0}.faq details:last-child{border-bottom:1px solid var(--line)}
.faq summary{cursor:pointer;font-weight:500;color:var(--ink2)}.faq details p{margin-top:8px}
@media(max-width:860px){
.page{display:block;padding:0 20px 96px}
.toc{top:64px;z-index:10;max-height:none;overflow:visible;margin:0 -20px 28px;background:#fff;border-bottom:1px solid var(--line)}
.toc-b{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;border:0;background:none;font-size:15px;font-weight:500;cursor:pointer}
.toc-b svg{transition:rotate 200ms var(--ease)}.toc.open .toc-b svg{rotate:180deg}
.toc-l{display:none}.toc.open .toc-l{display:block;max-height:60vh;overflow:auto;overscroll-behavior:contain;padding:4px 20px 20px}
article section{scroll-margin-top:124px;padding-top:44px}article h2{font-size:24px;line-height:30px}
}
@media(max-width:560px){.ticket{grid-template-columns:1fr}.ticket-b{border-left:0;border-top:2px dashed var(--s200)}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.toc-l a,.toc-b svg{transition:none}}`;
