const fs=require('node:fs');const vm=require('node:vm');const ts=require('typescript');const assert=require('node:assert/strict');
function load(file,requireFn){const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:m,exports:m.exports,require:requireFn,Set});return m.exports;}
const nav=load('lib/navigation.ts',()=>({}));const route=load('lib/hiveSwitchRoute.ts',()=>nav);
assert.equal(nav.placeForRoute('/nat-feedback'),'either');assert.equal(route.routeAfterHiveSwitch('/nat-feedback','hive'),null);assert.equal(route.routeAfterHiveSwitch('/nat-feedback','wide'),null);
assert.equal(nav.placeForRoute('/og-party-planning'),'either');assert.equal(route.routeAfterHiveSwitch('/og-party-planning','hive'),null);
console.log('PASS: private feedback and OG planning links survive HIVE switching.');
const base={isAdmin:false,isOwner:false,wholeHive:false};
assert.equal(nav.destinationsForPlace(base).some(item=>item.key==='things-we-know'),false);
assert.equal(nav.destinationsForPlace({...base,vintage:2027}).some(item=>item.key==='things-we-know'),true);
assert.equal(nav.destinationsForPlace({...base,vintage:2027,wholeHive:true}).some(item=>item.key==='things-we-know'),false);
assert.equal(nav.activeKeyForPath('/things-we-know'),'things-we-know');
console.log('PASS: references navigation is visible only inside a 2027 HIVE.');

for(const path of ['/vintage-event','/vintage-meeting-guide']) { assert.equal(route.routeAfterHiveSwitch(path,'hive',2027),null); assert.equal(route.routeAfterHiveSwitch(path,'hive'),'/hive'); }
