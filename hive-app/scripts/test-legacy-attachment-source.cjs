const {test} = require('node:test');
const assert = require('node:assert/strict');
const {legacyAttachmentSource} = require('./lib/legacy-attachment-source.cjs');
const projectRef='abcdefghijklmnopqrst';
const user='00000000-0000-4000-8000-000000000001';
const id='11111111-1111-4111-8111-111111111111';
const url=`https://${projectRef}.supabase.co/storage/v1/object/public/attachments/${user}/${id}`;
test('resolves recorded image and document links to a private storage key',()=>{
 for(const suffix of ['.png','-my%20file.pdf']) {
  const result=legacyAttachmentSource({projectRef,attachment:{id,url:url+suffix+'?t=old'}});
  assert.equal(result.bucket,'attachments'); assert.equal(result.key,`${user}/${id}${decodeURIComponent(suffix)}`);
 }
});
test('rejects foreign origins, buckets, paths, and mismatched IDs',()=>{
 for(const bad of [url.replace(projectRef,'evilproject'),url.replace('/attachments/','/other/'),url.replace(id,'22222222-2222-4222-8222-222222222222'),url+'%2fother.png',url+'%00.png',`https://${projectRef}.supabase.co.evil.example/storage/v1/object/public/attachments/${user}/${id}.png`]) {
  assert.throws(()=>legacyAttachmentSource({projectRef,attachment:{id,url:bad}}));
 }
});
