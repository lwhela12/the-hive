const assert=require('node:assert/strict');
const fs=require('node:fs');const ts=require('typescript');const vm=require('node:vm');const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../lib/vintageBoardPagination.ts'),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const mod={exports:{}};vm.runInNewContext(js,{module:mod,exports:mod.exports});
const {readVintagePages,vintageCursorFilter}=mod.exports;
(async()=>{
 const rows=Array.from({length:1201},(_,i)=>({id:`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`,created_at:'2027-01-02T12:00:00+00:00'}));
 let calls=0;const actual=await readVintagePages(async cursor=>{calls++;return rows.filter(row=>!cursor||row.id>cursor.id).slice(0,500)});
 assert.equal(actual.length,1201);assert.equal(new Set(actual.map(row=>row.id)).size,1201);assert.equal(calls,3);
 assert.equal(vintageCursorFilter(rows[0],false),`created_at.gt."${rows[0].created_at}",and(created_at.eq."${rows[0].created_at}",id.gt.${rows[0].id})`);
 assert.match(vintageCursorFilter(rows[0],true),/created_at\.lt\./);
 await assert.rejects(readVintagePages(async()=>[rows[0],rows[0]],2));
 assert.throws(()=>vintageCursorFilter({id:rows[0].id,created_at:'x),id.not.is.null'},false));
 console.log('PASS: same-time posts page without duplicates, cursors are scoped and invalid cursors fail closed.');
})().catch(error=>{console.error(error);process.exitCode=1});
