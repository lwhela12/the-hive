// The host supplies the Studio rail and one navigation row. The same branch
// artwork continues around the work surface, with opaque cards above it.
export const dashboardCss = `
.hs-board {
  --edge:#b57729; --ink:#372416; --paper:#fff9eb; --gold:#ffdf99;
  --accent:#452714; --line:#815119; --gap:clamp(10px,1.5vw,22px);
  --scene:url('/world/scenes/hive-legacy-2027.webp');
  --honey:linear-gradient(128deg,#f5d698 6%,#e4af5c);
  --shadow:0 3px 15px #4d270d33;
  display:flex; flex:1; flex-direction:column; min-height:0; min-width:0; overflow:hidden;
  padding:clamp(10px,2.2vw,34px) clamp(12px,3vw,60px) max(10px,env(safe-area-inset-bottom));
  font:15px/1.42 Lato_400Regular,system-ui,sans-serif; color:var(--ink);
  background:linear-gradient(126deg,#ffebb4eb,#e4ad50a1 50%,#9c52052b),var(--scene) center 57% / cover #d9a457
}
.hs-board[data-tech=true] { --accent:#22364b; --edge:#334f69; --scene:url('/world/scenes/hive-tech-2027.webp') }
.hs-board[data-docked=true] { padding:0; background:transparent }
.hs-board * { box-sizing:border-box }
.hs-board button { cursor:pointer; color:inherit; background:none; border:0; padding:0; font:inherit; text-align:left }
.hs-board button:disabled { opacity:.66; cursor:default }
.hs-board [hidden] { display:none }
.hs-board :focus-visible { outline:3px solid #8a3a00; outline-offset:2px; box-shadow:0 0 0 2px #fff6cb }
.hs-board h2,.hs-board p { margin:0 }
.hs-board :is(button,summary,h2) { overflow-wrap:anywhere }
.hs-board h2,.hs-board strong { font:inherit; font-family:Lato_700Bold,system-ui,sans-serif }
.hs-board h2 { font-size:17px }
.hs-board .hs-retry { background:var(--paper); color:var(--ink); border-radius:10px; padding:8px 12px; min-height:44px; font-size:14px; text-decoration:underline; margin-bottom:10px }
.hs-tools,.hs-lane header,.hs-agenda header,.hs-month header {
  display:flex; flex-wrap:wrap; align-items:center; gap:7px
}
.hs-board :is(.hs-tools,header) button {
  font:14px Lato_700Bold,system-ui,sans-serif; min-height:44px; min-width:44px; padding:6px 12px;
  background:var(--paper); color:var(--accent); border:1px solid var(--line); border-radius:10px; text-align:center
}
.hs-board :is(.hs-tools,header) button:is(:hover,[aria-pressed=true]),.hs-board :is(.hs-tools,header) button.hs-new {
  background:var(--accent); color:#fff9eb; border-color:var(--accent)
}
.hs-tools .hs-new { margin-left:auto }
.hs-board :is(.hs-tools,header) button.hs-new:hover { background:#724114 }
.hs-board header { margin-bottom:12px }
.hs-board header h2 { margin-right:auto }
.hs-lanes {
  display:flex; flex:1; gap:var(--gap); min-height:0; width:100%; max-width:1040px; margin-inline:auto
}
.hs-month,.hs-agenda,.hs-lane,.hs-wishes {
  display:flex; flex-direction:column; min-width:0; min-height:0;
  border-radius:16px; border:1px solid #97602d; background:var(--honey);
  padding:14px; box-shadow:var(--shadow),inset 0 0 0 2px #fff4cf85
}
.hs-lane { flex:1; overflow:hidden }
.hs-lanes[data-single=false] article[draggable=true] { cursor:grab }
.hs-lane[data-drop=true] { outline:3px solid var(--accent); outline-offset:-4px }
.hs-lane header { justify-content:space-between; min-height:44px; border-bottom:1px solid #8e552370; padding-bottom:8px }
.hs-lane header h2 { margin-right:0 }
.hs-lane header button { margin-left:auto }
.hs-lane>.hs-tools { margin-bottom:10px }
.hs-count { min-width:28px; text-align:center; background:var(--accent); color:var(--paper); border-radius:99px; padding:4px 8px; font:13px Lato_700Bold,system-ui,sans-serif }
.hs-lane .hs-add,.hs-board .hs-empty { min-height:44px; padding:10px; text-align:center; color:#503010; border:1px dashed #8e5523; border-radius:10px }
.hs-lane .hs-add { flex:none; margin-top:8px; font-family:Lato_700Bold,system-ui,sans-serif; background:var(--accent); color:var(--paper) }
.hs-lane .hs-add:hover { background:#603713 }
.hs-board .hs-cards { flex:1; overflow-y:auto; min-height:0; margin:0 -5px; padding:4px 5px 6px; scrollbar-width:thin; scrollbar-color:#7545227a transparent; overscroll-behavior-y:contain }
.hs-cards .hs-card,.hs-cards button.hs-card,.hs-cards .hs-wish>div,.hs-cards .hs-events>div>div {
  display:block; width:100%; padding:13px 14px; margin:0 0 11px; text-align:left; color:var(--ink);
  border:1px solid #a87432; border-left:4px solid var(--edge); border-radius:12px; background:var(--paper);
  box-shadow:0 3px 6px #6c3a111c; overflow-wrap:anywhere; font-size:15px; line-height:1.45
}
.hs-cards .hs-wish>div,.hs-cards .hs-events>div>div { display:flex; background:var(--paper)!important; border-left:4px solid var(--edge)!important }
.hs-cards .hs-events>div { background:none!important; overflow:visible }
.hs-cards .hs-events .text-gold { color:#7a511a }
.hs-cards .hs-card:hover { border-color:#66350e }
.hs-card[data-read=true] { border-left-color:#ae9e88 }
.hs-card[data-done=true] .hs-title { text-decoration:line-through; color:#655448 }
.hs-card .hs-title { flex:1; overflow-wrap:anywhere; font:15px/1.4 Lato_700Bold,system-ui,sans-serif; min-width:0 }
.hs-task { display:flex; gap:4px; align-items:flex-start }
.hs-task .hs-check { display:grid; place-items:center; width:44px; height:44px; margin:-10px 0 -8px -10px; position:relative; flex-shrink:0 }
.hs-task .hs-check::before { content:''; position:absolute; width:21px; height:21px; border:1.5px solid #825f34; border-radius:50%; background:#fffefa }
.hs-task .hs-check[aria-pressed=true]::before { background:#29643a; border-color:#29643a }
.hs-task .hs-check>* { position:relative }
.hs-task .hs-check:hover::before { box-shadow:0 0 0 4px #916b2333 }
.hs-foot { display:flex; align-items:center; flex-wrap:wrap; color:#58473c; gap:6px; font:13px/1.4 Lato_400Regular,system-ui,sans-serif; border-top:1px solid #73411d33; margin-top:9px; padding-top:8px }
.hs-foot time { margin-left:auto }
.hs-foot .hs-tag { font:12px Lato_700Bold,system-ui,sans-serif; border-radius:6px; background:#f0cf91; color:#482615; padding:4px 7px }
.hs-foot .hs-cta { margin:-7px -7px -7px auto; min-width:44px; min-height:44px; text-align:center; font:13px Lato_700Bold,system-ui,sans-serif; color:#4a2a18; text-decoration:underline; text-underline-offset:3px; padding:6px }
.hs-wishes { flex:1; width:min(100%,1150px); margin-inline:auto }
.hs-wishes>.hs-tools { margin:10px 0 }
.hs-wishes>.hs-cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr)); column-gap:14px; align-content:start }
.hs-members { min-width:0; flex:none; background:var(--accent); color:var(--paper); border-radius:12px; padding:6px }
.hs-faces { display:flex; gap:5px; align-items:start; padding:3px; overflow-x:auto; scrollbar-width:thin; overscroll-behavior-x:contain }
.hs-faces button { flex:none; width:64px; padding:2px; border-radius:9px; font:13px/1.3 Lato_700Bold,system-ui,sans-serif }
.hs-faces button>span:first-child { display:flex; width:44px; height:44px; padding:2px; border:2px solid #efc775; border-radius:50%; margin:0 auto 4px; overflow:hidden }
.hs-faces button>span:last-child { display:block; text-align:center; white-space:nowrap; text-overflow:ellipsis; overflow:hidden }
.hs-faces button:is(:hover,[aria-expanded=true]) { color:var(--ink); background:#f9d380 }
#hs-ask { background:var(--paper); color:var(--ink); padding:6px 12px; border-radius:8px; margin-top:5px; display:flex; align-items:center; justify-content:space-between; gap:6px; overflow-y:auto; max-height:24dvh }
#hs-ask strong { margin-right:12px }
#hs-ask button { min-height:44px; text-decoration:underline; text-underline-offset:3px }
#hs-ask>button { flex:none; padding:0 6px }
.hs-activity { flex:none; background:var(--accent); color:var(--paper); padding:0 14px; margin-top:12px; border-radius:12px }
.hs-activity .hs-toggle { display:flex; justify-content:space-between; align-items:center; width:100%; min-height:44px; font:14px Lato_700Bold,system-ui,sans-serif }
.hs-activity .hs-toggle[aria-expanded=true] svg { transform:rotate(180deg) }
.hs-activity .hs-tools { margin-block:6px 8px }
.hs-activity .hs-tools button[aria-pressed=true] { background:var(--gold); color:var(--ink) }
.hs-activity .hs-tools button[title] { display:grid; place-items:center; padding:0; background:#54331c }
.hs-activity .hs-cards { max-height:min(32dvh,285px); padding-bottom:4px }
.hs-activity .hs-card { padding:10px 12px; margin-bottom:7px }
.hs-activity .hs-empty { color:var(--paper) }
.hs-calendar { flex:1; display:grid; grid-template-columns:minmax(0,1.45fr) minmax(300px,1fr); gap:var(--gap); overflow:auto; min-height:0; align-items:start }
.hs-month { min-height:max-content }
.hs-agenda { max-height:100% }
.hs-month,.hs-agenda { padding:clamp(12px,1.55vw,22px) }
.hs-board .hs-month h2 { font:20px/1.35 LibreBaskerville_700Bold,Georgia,serif }
.hs-month .hs-tools button[aria-label] { font-size:22px }
.hs-month .hs-focus { font:16px/1.4 Lato_700Bold,system-ui,sans-serif; padding:12px 15px; border-radius:10px; background:var(--accent); color:var(--paper) }
.hs-grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:5px; margin:14px 0; text-align:center; font:13px/1.3 Lato_700Bold,system-ui,sans-serif }
.hs-grid button { position:relative; padding:6px; min-width:0; min-height:clamp(48px,7.4dvh,96px); text-align:left; border-radius:8px; border:1px solid #a5743a; background:var(--paper); display:flex; flex-direction:column; gap:5px }
.hs-grid button[aria-current=date] span { text-decoration:underline 2px; text-underline-offset:3px }
.hs-grid button:hover { border-color:var(--accent) }
.hs-grid button[aria-pressed=true] { color:var(--paper); background:var(--accent) }
.hs-grid button small { width:100%; font-size:12px; white-space:nowrap; text-overflow:ellipsis; overflow:hidden }
.hs-grid button b { position:absolute; right:4px; top:4px; font-size:11px; text-align:center; border-radius:99px; min-width:17px; background:var(--accent); color:var(--paper); padding:2px }
.hs-grid button[aria-pressed=true] b { color:var(--ink); background:#ffdb8e }
.hs-agenda .hs-cards summary { cursor:pointer; padding:14px 0; font-family:Lato_700Bold,system-ui,sans-serif }
@media (max-width:940px) {
  .hs-calendar { display:flex; flex-direction:column; align-items:stretch }
  .hs-month,.hs-agenda { flex:none; max-height:none }
  .hs-agenda .hs-cards { overflow:visible }
}
@media (max-width:660px) {
  .hs-board:not([data-docked=true]) { padding:10px; --gap:10px }
  .hs-wishes,.hs-lane { padding:10px }
  .hs-faces button { width:54px }
  .hs-board .hs-month h2 { font-size:16px }
  .hs-board .hs-tools button { font-size:13px; padding:6px 9px }
  .hs-month .hs-tools { gap:4px }
  .hs-board .hs-month header { row-gap:6px }
  .hs-board .hs-month h2 { flex:none }
  .hs-month header { margin-bottom:8px }
  .hs-month .hs-focus { padding:10px; font-size:14px }
  .hs-grid { gap:2px; margin:8px 0 }
  .hs-grid button { min-height:44px; padding:3px; align-items:center }
  .hs-grid button b { position:static; font-size:10px }
  .hs-grid button small { display:none }
}
@media (max-height:515px) {
  .hs-board,.hs-wishes { overflow:auto }
  .hs-wishes { flex:none; height:max(440px,94%) }
  .hs-board .hs-lanes { flex:none; height:max(246px,calc(100% - 54px)) }
  .hs-board[data-view=calendar] .hs-calendar { flex:none; overflow:visible }
  .hs-activity { margin-top:8px; position:static }
  .hs-activity .hs-cards { max-height:38dvh }
}
`;
