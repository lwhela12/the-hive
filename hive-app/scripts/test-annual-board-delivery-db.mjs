// Called only by the disposable PostgreSQL fixture. The transport is simulated.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {deliverAnnualBoardNotice} from '../supabase/functions/_shared/annualBoardDelivery.mjs';
const [psql,socket,id]=process.argv.slice(2);
if(!psql||!socket||!/^[a-f0-9-]{36}$/i.test(id??''))throw Error('Disposable fixture arguments required');
const lease='dddddddd-eeee-4ddd-8ddd-dddddddddddd';
function query(sql){const out=execFileSync(psql,['-X','-h',socket,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',`set role service_role; ${sql}`],{encoding:'utf8'}).trim().split('\n');return out.at(-1)}
const repo={
 claim:async(i,l)=>query(`select hive_claim_board_notice('${i}','${l}')`),
 candidate:async i=>{const value=query(`select coalesce((select row_to_json(c)::text from hive_board_notice_candidate('${i}') c),'null')`);return JSON.parse(value)},
 begin:async(i,l)=>query(`select hive_begin_board_notice_send('${i}','${l}')`),
 finish:async(i,l,receipt)=>{assert.equal(receipt,'fixture-receipt');return query(`select hive_finish_board_notice_send('${i}','${l}','fixture-receipt')`)},
 uncertain:async(i,l)=>query(`select hive_mark_board_notice_uncertain('${i}','${l}')`),
};
let sends=0,checkCount=0;
const options={id,lease,origin:'https://hive.example.invalid',repository:repo,resolveContact:async()=>{checkCount++;return {address:'member@example.invalid',verified:true}},provider:{send:async message=>{sends++;assert.equal(message.idempotencyKey,id);assert.match(message.url,/\/board\?communityId=.*&board=help&postId=/);return 'fixture-receipt'}}};
assert.equal((await deliverAnnualBoardNotice(options)).status,'accepted');
assert.equal(checkCount,2);assert.equal(sends,1);
assert.equal((await deliverAnnualBoardNotice(options)).status,'accepted');assert.equal(sends,1);
assert.equal(query(`select count(*) from hive_board_notice_candidate('${id}')`),'0');
console.log('PASS: local board write, queue, claim, verified-contact fixture, simulated provider and receipt work together once.');
