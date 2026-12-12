// Scoped to the Studio web canvas. Native sheets and full-screen member tools
// have their own styles and never inherit these rules.
export const dashboardCss = `
.hs-board {
  --edge:#CD9F45; --ink:#241e2a; --paper:linear-gradient(165deg,#fcf4e7,#eee2cb);
  --line:rgba(226,193,137,.24); --gold:#f6dcaa; --gap:14px;
  display:flex; flex-direction:column; flex:1; min-height:0; gap:0; color:#f8f0e1;
  font:14px/1.4 Lato_400Regular,system-ui,sans-serif;
  background:linear-gradient(135deg,#0e1021,#080a16 67%,#171423);
  padding:14px 20px max(16px,env(safe-area-inset-bottom)); overflow:hidden;
}
.hs-board[data-tech=true] { --edge:#2f82c2; --paper:linear-gradient(165deg,#fcf9f2,#e5ebf1) }
.hs-board * { box-sizing:border-box }
.hs-board button { cursor:pointer; color:inherit; background:none; border:0; padding:0; font:inherit; text-align:left }
.hs-board button:disabled { opacity:.65; cursor:default }
.hs-board button:focus-visible,.hs-board summary:focus-visible,.hs-cards:focus-visible { outline:3px solid #ffb950; outline-offset:2px }
.hs-board h2,.hs-board p { margin:0 }
.hs-board button,.hs-board summary,.hs-board h2 { overflow-wrap:anywhere }
.hs-board h2,.hs-board strong { font:inherit; font-family:Lato_700Bold,system-ui,sans-serif }
.hs-retry { background:var(--paper); color:var(--ink); border-radius:10px; padding:8px 12px; min-height:44px; font-size:14px; text-decoration:underline; margin-bottom:8px }
.hs-members { min-width:0; flex:none; margin-bottom:10px }
.hs-faces { display:flex; gap:6px; align-items:start; padding:3px; overflow-x:auto; scrollbar-width:thin; overscroll-behavior-x:contain }
.hs-faces button { flex:none; width:61px; padding:1px; border-radius:10px; color:#e8dfd0; font:12px/1.3 Lato_700Bold,system-ui,sans-serif }
.hs-faces button>span:first-child { display:flex; width:44px; height:44px; padding:2px; border:2px solid var(--edge); border-radius:50%; margin:0 auto 4px }
.hs-faces button>span:last-child { display:block; text-align:center; white-space:nowrap; text-overflow:ellipsis; overflow:hidden }
.hs-faces button:hover,.hs-faces button[aria-expanded=true] { color:var(--gold); background:#e8bf7121 }
.hs-faces button[aria-expanded=true]>span:first-child { border-color:white }
#hs-ask { background:var(--paper); color:var(--ink); padding:8px 12px; border-radius:12px; margin-top:5px; display:flex; align-items:center; justify-content:space-between; gap:12px; font-size:14px; max-height:25vh; overflow:auto }
#hs-ask strong { margin-right:12px }
#hs-ask button { min-height:40px; text-decoration:underline; text-underline-offset:3px }
#hs-ask>button { flex:none; padding:0 6px }
.hs-tools,.hs-overflow,.hs-jump { display:flex; align-items:center; gap:6px }
.hs-tools { flex-wrap:wrap }
.hs-tools button,.hs-overflow button {
  white-space:nowrap; font:12px Lato_700Bold,system-ui,sans-serif; color:#e4d9c8;
  min-height:30px; padding:4px 10px; border:1px solid var(--line); border-radius:99px; text-align:center }
.hs-tools button:hover,.hs-tools [aria-pressed=true],.hs-overflow button:hover,.hs-overflow [aria-pressed=true] { background:#f6dcaa21; border-color:#f6dcaa88; color:var(--gold) }
.hs-overflow { min-height:42px; font-size:12px; flex:none; overflow:auto; scrollbar-width:thin }
.hs-overflow button { border:0; color:var(--gold); min-height:34px }
.hs-overflow { display:none }
.hs-lanes { display:flex; flex:1; position:relative; min-height:0; gap:var(--gap); overflow-x:auto; overscroll-behavior-x:contain; scroll-snap-type:x proximity; scrollbar-width:thin }
.hs-lane { display:flex; flex-direction:column; flex:1 0 270px; min-height:0; overflow:hidden; padding:12px;
  background:linear-gradient(165deg,#141a34,#0b0f21 83%); border:1px solid var(--line); border-radius:18px; scroll-snap-align:start }
.hs-lane header { display:flex; align-items:center; gap:8px; padding:2px 4px 10px }
.hs-lane h2 { font-size:15px; margin-right:auto; letter-spacing:.12px }
.hs-count { min-width:29px; text-align:center; color:var(--gold); background:#f6dcaa22; border:1px solid #f6dcaa44; border-radius:99px; padding:2px 7px; font:12px/1.35 Lato_700Bold,system-ui,sans-serif }
.hs-lane>.hs-tools { margin:0 0 10px }
.hs-lane>.hs-tools button { min-height:32px }
.hs-cards { flex:1; overflow-y:auto; min-height:0; margin:0 -4px; padding:1px 4px 6px; scrollbar-width:thin; scrollbar-color:#f6dcaa44 transparent; overscroll-behavior-y:contain }
.hs-card,.hs-cards button.hs-card,.hs-cards .hs-wish>div,.hs-cards .hs-events>div>div {
  display:block; text-align:left; width:100%; padding:15px 14px; margin:0 0 11px; box-sizing:border-box; color:var(--ink);
  border:1px solid #e7d8bc; border-left:4px solid var(--edge); border-radius:16px; background:var(--paper);
  box-shadow:inset 0 1px 0 #fffd,0 6px 12px #0002; overflow-wrap:anywhere; font-size:14px; line-height:1.45 }
.hs-cards .hs-wish>div,.hs-cards .hs-events>div>div { display:flex; background:var(--paper)!important; border-left:4px solid var(--edge)!important }
.hs-cards .hs-events>div { background:none!important; overflow:visible }
.hs-cards .hs-events .text-gold { color:#7a511a }
.hs-cards .hs-card:hover { border-color:var(--edge) }
.hs-card[data-read=true] { border-left-color:#ae9e88 }
.hs-card[data-done=true] .hs-title { text-decoration:line-through; color:#635a60 }
.hs-card .hs-title { flex:1; font:14px/1.42 Lato_700Bold,system-ui,sans-serif; min-width:0 }
.hs-task { display:flex; gap:9px; align-items:flex-start }
.hs-task .hs-check { display:grid; place-items:center; width:22px; height:22px; flex-shrink:0; border:1.5px solid #6f6371; border-radius:50%; background:#fffefa }
.hs-task .hs-check[aria-pressed=true] { background:#29643a; border-color:#29643a; color:white }
.hs-task .hs-check:hover { box-shadow:0 0 0 4px #916b2333 }
.hs-foot { display:flex; align-items:center; flex-wrap:wrap; color:#5c515c; gap:7px; font:12px/1.45 Lato_400Regular,system-ui,sans-serif; border-top:1px solid #31263319; margin-top:10px; padding-top:9px }
.hs-foot time { margin-left:auto }
.hs-foot .hs-tag { font:11.5px Lato_700Bold,system-ui,sans-serif; border-radius:6px; background:#e9e1f4; color:#543674; padding:4px 7px }
.hs-foot .hs-due { background:#f6d9ac; color:#352634 }
.hs-foot .hs-cta { margin-left:auto; font:12px Lato_700Bold,system-ui,sans-serif; color:#282249; text-decoration:underline; text-underline-offset:3px; padding:5px }
.hs-empty,.hs-lane .hs-add { padding:18px 12px; text-align:center; color:#bac0d4; font-size:13px; border:1px dashed var(--line); border-radius:12px }
.hs-lane .hs-add { min-height:42px; display:flex; flex:none; align-items:center; gap:6px; justify-content:center; padding:6px; margin-top:10px; color:var(--gold); font-family:Lato_700Bold,system-ui,sans-serif }
.hs-lane .hs-add:hover { background:#f6dcaa15 }
.hs-add span { font:20px/1 system-ui }
.hs-cards details { color:#f6dcaa; margin-bottom:12px; font-size:13px }
.hs-cards summary { cursor:pointer; padding:6px 0 }
.hs-cards details button { display:block; padding:6px; white-space:normal }
.hs-cards details p { padding:6px 0 }
.hs-activity { flex:none; background:#151d34; border-top:1px solid var(--edge); padding:0 12px; margin-top:10px; border-radius:9px }
.hs-activity .hs-toggle { display:flex; justify-content:space-between; align-items:center; width:100%; min-height:44px; font:14px Lato_700Bold,system-ui,sans-serif; color:#ffedc4 }
.hs-activity .hs-toggle[aria-expanded=true] svg { transform:rotate(180deg) }
.hs-activity .hs-tools { margin-bottom:8px }
.hs-activity .hs-tools button { display:flex; align-items:center; justify-content:center; min-height:44px; min-width:44px }
.hs-activity .hs-cards { max-height:min(32dvh,285px); padding-bottom:4px }
.hs-activity .hs-card { padding:10px 12px; margin-bottom:7px }
@media(max-width:1160px) {
  .hs-board { padding:12px; --gap:10px }
  .hs-overflow { display:flex; margin-bottom:4px }
  .hs-lane { flex:0 0 calc((100% - 20px) / 3) }
  .hs-lanes { scroll-snap-type:x mandatory }
}
@media(min-width:761px) and (max-width:1160px) { .hs-lanes:after { content:''; flex:0 0 0; margin-left:-10px } }
@media(max-width:900px) { .hs-lane { flex-basis:calc((100% - 10px) / 2) } }
@media(max-width:660px) {
  .hs-board { padding:9px 10px max(9px,env(safe-area-inset-bottom)); --gap:9px }
  .hs-lane { flex-basis:100%; padding:10px }
  .hs-overflow { min-height:44px; gap:4px; flex-wrap:wrap; padding-block:2px }
  .hs-jump { gap:0; width:100%; justify-content:space-between }
  .hs-members { margin-bottom:2px }
  .hs-faces button { width:54px }
  .hs-overflow button { padding:4px 8px; font-size:12px; min-height:36px }
  .hs-lane header { padding-bottom:7px }
  .hs-lane .hs-add { margin-top:5px }
}
@media(max-width:360px) {
  .hs-overflow button { padding-inline:5px }
}
@media(max-height:490px) {
  .hs-board { overflow:auto; padding-top:6px }
  .hs-lanes { flex:none; height:max(300px,95%) }
  .hs-activity { position:sticky; bottom:0; z-index:1; box-shadow:0 -5px 12px #0b102090 }
  .hs-activity .hs-cards { max-height:38dvh }
}
`;
