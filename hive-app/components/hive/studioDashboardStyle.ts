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
.hs-question { position:relative; flex:none; display:flex; align-items:center; gap:20px; padding:12px 18px;
  background:var(--paper); border-radius:16px; border-left:5px solid var(--edge); color:var(--ink);
  box-shadow:inset 0 1px 0 white,0 5px 16px #0002; max-height:38%; overflow:auto }
.hs-prompt { flex:1 0 39%; align-self:flex-start; min-width:0 }
.hs-question h2 { font:15px/1.4 LibreBaskerville_700Bold,Georgia,serif; margin:4px 0 8px; max-width:52ch }
.hs-label { font:11px Lato_700Bold,system-ui,sans-serif; color:#81551a; letter-spacing:1.4px; text-transform:uppercase }
.hs-board[data-tech=true] .hs-label { color:#164e78 }
.hs-tools,.hs-overflow,.hs-jump,.hs-shortcuts { display:flex; align-items:center; gap:6px }
.hs-tools { flex-wrap:wrap }
.hs-tools button,.hs-overflow button,.hs-response button {
  white-space:nowrap; font:12px Lato_700Bold,system-ui,sans-serif; color:#e4d9c8;
  min-height:30px; padding:4px 10px; border:1px solid var(--line); border-radius:99px; text-align:center }
.hs-tools button:hover,.hs-tools [aria-pressed=true],.hs-overflow button:hover,.hs-overflow [aria-pressed=true] { background:#f6dcaa21; border-color:#f6dcaa88; color:var(--gold) }
.hs-question .hs-tools button,.hs-response button { background:#fff9ee; border-color:#33261b44; color:#403345 }
.hs-question .hs-tools .hs-primary,.hs-question .hs-tools button:hover { color:#fff7e6; background:#161c36 }
.hs-replies { flex:1 1 58%; min-width:0; border-left:1px solid #2e243125; padding-left:16px }
.hs-people { display:flex; align-items:center; overflow-x:auto; gap:6px; padding:5px 0 }
.hs-people .hs-person { display:flex; flex:none; flex-direction:column; align-items:center; gap:5px; width:62px; font:12px Lato_700Bold,system-ui,sans-serif }
.hs-person>span:last-child { width:100%; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.hs-face { padding:2px; border-radius:50%; display:flex; border:2px solid #9d948744; background:white }
.hs-person[data-replied=true] .hs-face,.hs-person:hover .hs-face { border-color:var(--edge) }
.hs-person[aria-expanded=true] .hs-face { box-shadow:0 0 0 2px #282434 }
.hs-response { line-height:1.5; overflow-wrap:anywhere; white-space:pre-line; font-size:14px }
.hs-response button { margin-right:6px }
.hs-response .hs-close { margin-left:6px }
.hs-overflow { min-height:42px; font-size:12px; flex:none; overflow:auto; scrollbar-width:thin }
.hs-overflow button { border:0; color:var(--gold); min-height:34px }
.hs-overflow .hs-shortcuts { margin-right:auto; min-width:0; overflow-x:auto }
.hs-shortcuts:empty { display:none }
.hs-overflow>button { margin-left:auto; flex:none }
.hs-board .hs-phone,.hs-jump { display:none }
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
@media(max-width:1160px) {
  .hs-board { padding:12px; --gap:10px }
  .hs-jump { display:flex }
  .hs-lane { flex:0 0 calc((100% - 20px) / 3) }
  .hs-lanes { scroll-snap-type:x mandatory }
}
@media(min-width:761px) and (max-width:1160px) { .hs-lanes:after { content:''; flex:0 0 0; margin-left:-10px } }
@media(max-width:900px) { .hs-lane { flex-basis:calc((100% - 10px) / 2) } }
@media(max-width:660px) {
  .hs-board { padding:9px 10px max(9px,env(safe-area-inset-bottom)); --gap:9px }
  .hs-board .hs-phone { display:inline-block }
  .hs-question { display:block; padding:10px 12px; max-height:42% }
  .hs-question h2 { font-size:14px; margin:4px 0 7px }
  .hs-question .hs-tools { gap:4px }
  .hs-question .hs-tools button { padding:4px 8px; min-height:34px }
  .hs-replies { display:none; border:0; padding:5px 0 0 }
  .hs-replies[data-expanded=true] { display:block }
  .hs-lane { flex-basis:100%; padding:10px }
  .hs-overflow { min-height:44px; gap:4px; flex-wrap:wrap; padding-block:2px }
  .hs-overflow .hs-shortcuts { order:3; width:100%; scrollbar-width:thin }
  .hs-overflow>button { margin-left:auto }
  .hs-jump { gap:0 }
  .hs-overflow button { padding:4px 8px; font-size:12px; min-height:36px }
  .hs-lane header { padding-bottom:7px }
  .hs-lane .hs-add { margin-top:5px }
}
@media(max-width:360px) {
  .hs-overflow button,.hs-question .hs-tools button { padding-inline:5px }
}
@media(max-height:490px) {
  .hs-board { overflow:auto; padding-top:6px }
  .hs-lanes { flex:none; height:max(300px,95%) }
  .hs-question { max-height:none; padding:8px 12px }
}
`;
