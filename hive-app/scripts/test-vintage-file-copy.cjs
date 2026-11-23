const {test} = require('node:test');
const assert = require('node:assert/strict');
const {copyVerified} = require('./lib/vintage-file-copy.cjs');
const job={id:'job',source:'source',destination:'destination'};
test('copy is checked and a lost response does not duplicate it', async()=>{
 const files=new Map([['source',Buffer.from('hello')]]);let writes=0, completions=0;
 const adapters={read:async k=>files.get(k)??null,write:async(k,v)=>{writes++;files.set(k,Buffer.from(v));throw Error('response lost')},complete:async()=>{completions++;return 'verified'}};
 assert.equal(await copyVerified(job,adapters),'verified');assert.equal(await copyVerified(job,adapters),'verified');assert.equal(writes,1);assert.equal(completions,2);
});
test('different destination or missing source never completes',async()=>{
 let completed=false;const adapters={read:async k=>k==='source'?Buffer.from('source'):Buffer.from('different'),write:async()=>{},complete:async()=>{completed=true}};
 await assert.rejects(copyVerified(job,adapters));assert.equal(completed,false);
 await assert.rejects(copyVerified(job,{...adapters,read:async()=>null}));assert.equal(completed,false);
});
