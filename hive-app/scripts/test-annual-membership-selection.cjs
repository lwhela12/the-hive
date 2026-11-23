const fs=require('node:fs');const vm=require('node:vm');const ts=require('typescript');const assert=require('node:assert/strict');const m={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/annualMembershipSelection.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:m,exports:m.exports,Set});
const choose=m.exports.chooseAnnualMembership,a={community_id:'a',role:'member',community:{id:'a',name:'Legacy',slug:'legacy'}},b={community_id:'b',role:'admin',community:{id:'b',name:'Tech',slug:'tech'}};
assert.equal(choose([a,b],'b'),b);assert.equal(choose([a,b],'old-2026'),a);assert.equal(choose([],null),null);
assert.throws(()=>choose([{...a,role:'owner'}],null));assert.throws(()=>choose([a,a],null));assert.throws(()=>choose([{...a,community:{...a.community,id:'b'}}],null));
console.log('PASS: annual selection rejects old roles and invalid or duplicate memberships.');
