const {test}=require('node:test'); const assert=require('node:assert/strict');
const {processLegacyFile}=require('./lib/legacy-file-storage.cjs');
const id='11111111-1111-4111-8111-111111111111', user='00000000-0000-4000-8000-000000000001', ref='abcdefghijklmnopqrst';
function fixture(mismatch=false) {
 const map=new Map([['attachments/'+user+'/'+id+'.png',Buffer.from('original')]]); let calls=0;
 const client={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{id,source_attachment:{id,url:`https://${ref}.supabase.co/storage/v1/object/public/attachments/${user}/${id}.png`,filename:'photo.png'},destination_key:'dest'}})})})}),storage:{from:bucket=>({download:async key=>map.has(bucket+'/'+key)?{data:new Blob([map.get(bucket+'/'+key)])}:{error:{status:404}},upload:async(key,bytes)=>{map.set(bucket+'/'+key,mismatch?Buffer.from('wrong'):bytes);return {}}})},rpc:async()=>{calls++;return {data:'done'}}};
 return {client,get calls(){return calls}};
}
test('copies from the old bucket and verifies destination before completion',async()=>{const f=fixture();assert.equal(await processLegacyFile(f.client,id,ref),'done');assert.equal(f.calls,1)});
test('does not publish a mismatched copy',async()=>{const f=fixture(true);await assert.rejects(processLegacyFile(f.client,id,ref));assert.equal(f.calls,0)});
