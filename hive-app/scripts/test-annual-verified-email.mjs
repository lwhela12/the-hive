import assert from 'node:assert/strict';import {createVerifiedEmailResolver} from '../supabase/functions/_shared/annualVerifiedEmail.mjs';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';let user={id,email:'member@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z'},error=null,calls=0;
const resolver=createVerifiedEmailResolver({auth:{admin:{getUserById:async()=>{calls++;return {data:{user},error}}}}},{now:()=>Date.parse('2027-01-01T00:00:00Z')});
assert.deepEqual(await resolver(id,'email'),{address:'member@example.invalid',verified:true});assert.equal(await resolver(id,'sms'),null);assert.equal(await resolver('bad','email'),null);assert.equal(calls,1);
for(const patch of [{email_confirmed_at:null},{id:'another'},{deleted_at:'2026-01-01'},{banned_until:'2028-01-01'},{banned_until:'invalid'},{email:'bad\n@example.invalid'},{email:'broken'}]){const original=user;user={...user,...patch};assert.equal(await resolver(id,'email'),null);user=original}
error={message:'unavailable'};await assert.rejects(()=>resolver(id,'email'));console.log('PASS: simulated Auth resolver requires current verified email, matching identity and no active ban; no network was used.');
