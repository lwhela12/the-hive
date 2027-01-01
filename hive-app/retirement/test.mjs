import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
for (const dir of ['closed-web','closed-web/studio-zone']) {
 const html=readFileSync(dir+'/index.html','utf8');
 assert(!existsSync(dir+'/_expo'));
 assert(!/supabase|sessionStorage|localStorage|openWishId|_expo/.test(html));
 const href=html.match(/<a [^>]+href="([^"]+)"/)[1];
 assert.equal(href,'https://savedyouaseatstudios.com/hive?vintage=2027');
 for(const embedded of [true,false]){
   let landing;
   const location={origin:embedded?'https://savedyouaseatstudios.com':'https://app.the-hive.app',
     search:'?openWishId=stale',hash:'#obsolete',replace:v=>{landing=v}};
   const self={};
   runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],
    {document:{querySelector:()=>({href})},location,window:{top:embedded?{}:self},self,parent:{location}});
   assert.equal(landing,href);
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
