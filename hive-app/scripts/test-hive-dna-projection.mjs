import {test} from 'node:test';import assert from 'node:assert/strict';import {projectHiveDnaGrid} from '../supabase/functions/_shared/hiveDnaProjection.mjs';
const h=['Project','Outcome / thought','Type','Status','Next step / dependency','Owner','Date / type','Context / verification','Source','Task ID','Effective Status','Focus','Date kind','Date','Checklist','Last detail operation','Creation operation'],id='a'.repeat(48),uid='00000000-0000-4000-8000-000000000001';
const row=['Tech HIVE','A task','Task','Waiting','','Nat','','','',''+id,'','','','','[]','',''];
const owners=new Map([['Nat',uid]]);
test('projects only the requested HIVE and maps an explicitly identified owner',async()=>{const result=await projectHiveDnaGrid([h,row,['Other','secret']], 'Tech HIVE',owners);assert.equal(result.length,1);assert.equal(result[0].ownerId,uid);assert.equal(result[0].status,'waiting');assert.match(result[0].revision,/^[a-f0-9]{64}$/)});
test('fails rather than guess owners, dates or task identity',async()=>{for(const bad of [[...row.slice(0,5),'Unknown',...row.slice(6)],[...row.slice(0,9),'',...row.slice(10)],[...row.slice(0,6),'Tomorrow',...row.slice(7)]])await assert.rejects(projectHiveDnaGrid([h,bad],'Tech HIVE',owners));await assert.rejects(projectHiveDnaGrid([h,row,row],'Tech HIVE',owners))});
test('status changes alter the revision',async()=>{const [one]=await projectHiveDnaGrid([h,row],'Tech HIVE',owners),copy=[...row];copy[3]='Done';const [two]=await projectHiveDnaGrid([h,copy],'Tech HIVE',owners);assert.notEqual(one.revision,two.revision)});

test('rejects a task ID reused in another project',async()=>{const other=[...row];other[0]='Other';await assert.rejects(projectHiveDnaGrid([h,row,other],'Tech HIVE',owners))});

test('preserves a planned DNA status',async()=>{const copy=[...row];copy[3]='Planned';assert.equal((await projectHiveDnaGrid([h,copy],'Tech HIVE',owners))[0].status,'planned')});
