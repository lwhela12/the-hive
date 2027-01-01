import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
for (const dir of ['closed-web','closed-web/studio-zone']) {
 const html=readFileSync(dir+'/index.html','utf8');
 assert(!existsSync(dir+'/_expo'));
 assert(!/supabase|getItem|setItem|\.clear\(|openWishId|_expo/.test(html));
 const href=html.match(/<a [^>]+href="([^"]+)"/)[1];
 assert.equal(href,'https://savedyouaseatstudios.com/hive?vintage=2027');
 for(const embedded of [true,false]) for(const locked of [false,true]){
   let landing;
   const cleared=[];
   const storage={removeItem:key=>{if(locked)throw Error('disabled');cleared.push(key)}};
   const location={origin:embedded?'https://savedyouaseatstudios.com':'https://app.the-hive.app',
     search:'?openWishId=stale',hash:'#obsolete',replace:v=>{landing=v}};
   const self={};
   runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],
    {localStorage:storage,sessionStorage:storage,document:{querySelector:()=>({href})},location,window:{top:embedded?{}:self},self,parent:{location}});
   assert.equal(landing,href);
   if(!locked)assert.deepEqual(cleared,['the-hive-auth','the-hive-auth-code-verifier','the-hive-auth-user','hive:workspace-entry','hive:after-google']);
 }
}
for(const path of ['sso/exchange','sso/continue','ball','studio-shell']){
 const {default:handler}=await import('../api/'+path+'.mjs');
 for(const method of ['GET','POST']){
  const response={setHeader(){},status(v){assert.equal(v,410);return this},json(v){assert.equal(v.error,'closed')}};
  handler({method},response);
 }
}
let handler;
runInNewContext(readFileSync('retirement/closed.ts','utf8'),{Deno:{serve:f=>handler=f},Response});
assert.equal((await handler()).status,410);
console.log('Standalone and embedded handoff, APIs, retired notification endpoint passed.');

const hooks = {};
const removed = [], visited = [];
let closed = 0, claimed = false;
const self = {
  addEventListener: (name, handler) => { hooks[name] = handler; },
  clients: {
    claim: () => { claimed = true; },
    matchAll: async () => ['/board', '/studio-zone/index.html', '/hoodie-studio/'].map(path => ({
      url: 'https://app.the-hive.app' + path,
      navigate: async value => visited.push(value),
    })),
    openWindow: async value => visited.push(value),
  },
  registration: { getNotifications: async () => [{ close: () => closed++ }] },
};
const caches = {
  keys: async () => ['hive-app-2026','hive-static-test','independent'],
  delete: async key => removed.push(key),
};
runInNewContext(readFileSync('closed-web/sw.js','utf8'), { self, caches, URL });
await hooks.activate({waitUntil: promise => promise});
assert.equal(claimed, true);
assert.equal(closed, 1);
assert.deepEqual(removed,['hive-app-2026','hive-static-test']);
assert.deepEqual(visited,['/hive','/hive']);
assert.equal(hooks.push,undefined);
await hooks.notificationclick({ notification: { close: () => closed++ }, waitUntil: promise => promise });
assert.equal(closed, 2);
assert.deepEqual(visited,['/hive','/hive','/hive']);

const disabled = [
  "add-to-calendar",
  "app-feedback",
  "apply-meeting-notes",
  "chat",
  "check-in-preview",
  "check-in-reminder",
  "connect-contact-email",
  "create-event",
  "daily-room",
  "delete-meeting",
  "distil-answers",
  "draft-newsletter",
  "generate-title",
  "import-meet-transcripts",
  "import-meeting-notes",
  "invite",
  "meeting-reminder",
  "notify-admin-activity",
  "notify-board-mention",
  "notify-board-reply",
  "notify-chat-mention",
  "notify-dm",
  "notify-wish-mention",
  "open-check-in",
  "post-meeting-recap",
  "request-email-code",
  "save-recording",
  "save-transcript",
  "schedule-meeting",
  "seal-meeting",
  "send-newsletter",
  "subscribe-welcome",
  "transcribe",
  "update-meeting",
  "verify-email-code",
  "worth-capturing"
];
const config = readFileSync('supabase/config.toml','utf8');
for (const name of disabled) {
  const code = readFileSync('supabase/functions/' + name + '/index.ts','utf8');
  assert.equal(code.trim(),readFileSync('retirement/closed.ts','utf8').trim(),name);
  assert(config.includes('[functions.'+ name +']\nverify_jwt = true'),name);
  let endpoint;
  runInNewContext(code,{Deno:{serve:f=>endpoint=f},Response});
  const response=await endpoint(new Proxy({}, { get() { throw Error('read body'); } }));
  assert.equal(response.status, 410);
  assert.match(response.headers.get('cache-control'), /no-store/);
}
const samples=readFileSync('supabase/functions/email-preview/index.ts','utf8');
assert(samples.includes('await isOwner(admin, auth.userId)'));
assert(!samples.includes("from('events')") && !samples.includes("from('community_memberships')"));
assert(!samples.includes('newsletter goes out tomorrow') && !samples.includes('app.the-hive.app/'));
console.log('Session cleanup, notification retirement, owner specimens and '+disabled.length+' service closures passed.');
