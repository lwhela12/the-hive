import {test} from 'node:test';import assert from 'node:assert/strict';
import {visibleHiveTasks,groupHiveTasks,taskCalendarMonth} from '../lib/hiveTaskView.ts';
const tasks=[{taskId:'one',title:'One',status:'open',ownerId:'a',dueDay:'2027-04-04',revision:'x'},{taskId:'two',title:'Two',status:'done',ownerId:'b',dueDay:null,revision:'y'},{taskId:'three',title:'Three',status:'in_progress',ownerId:'a',dueDay:'2027-01-03',revision:'z'}];
test('Mine filters the shared tasks by member identity',()=>{assert.deepEqual(visibleHiveTasks(tasks,'mine','a').map(t=>t.taskId),['one','three']);assert.equal(visibleHiveTasks(tasks,'team','a').length,3)});
test('each view retains every task and calendar separates undated items',()=>{for(const view of ['board','list','calendar'])assert.deepEqual(groupHiveTasks(tasks,view).flatMap(g=>g.tasks.map(t=>t.taskId)).sort(),['one','three','two']);assert.deepEqual(groupHiveTasks(tasks,'calendar').map(g=>g.key),['2027-01-03','2027-04-04','unscheduled'])});

test('calendar places leap day and blanks on the correct weekdays',()=>{const feb=taskCalendarMonth(2028,1);assert.equal(feb.findIndex(c=>c.day==='2028-02-01'),2);assert.equal(feb.filter(c=>c.day).length,29);assert.equal(feb.at(-1).day,'2028-02-29')});

test('waiting and blocked tasks remain visible on the board',()=>{const extra=[{...tasks[0],taskId:'four',status:'waiting'},{...tasks[0],taskId:'five',status:'blocked'}];const grouped=groupHiveTasks(extra,'board');assert.deepEqual(grouped.filter(g=>g.tasks.length).map(g=>g.key),['waiting','blocked'])});
