import {test} from 'node:test';import assert from 'node:assert/strict';import {orderVintageReplies} from '../lib/vintageReplyOrder.ts';
const r=(id,parent_reply_id=null)=>({id,parent_reply_id,post_id:'post',author_id:'user',content:id,created_at:'2027-01-01'});
test('keeps nested replies with their parent, despite chronological input',()=>{const ordered=orderVintageReplies([r('parent'),r('other'),r('child','parent'),r('grandchild','child')]);assert.deepEqual(ordered.map(x=>[x.reply.id,x.depth]),[['parent',0],['child',1],['grandchild',2],['other',0]])});
test('does not lose orphaned or cyclic replies',()=>{const ordered=orderVintageReplies([r('orphan','missing'),r('a','b'),r('b','a')]);assert.equal(ordered.length,3);assert.equal(new Set(ordered.map(x=>x.reply.id)).size,3)});
