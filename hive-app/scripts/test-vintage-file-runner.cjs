const {test}=require('node:test');const assert=require('node:assert/strict');const {configuration}=require('./run-vintage-file-copy.cjs');
const ref='abcdefghijklmnopqrst',id='11111111-1111-4111-8111-111111111111';
const env={HIVE_COPY_PROJECT_REF:ref,HIVE_COPY_SERVICE_KEY:'synthetic',HIVE_COPY_SUPABASE_URL:`https://${ref}.supabase.co`};
test('requires one explicit job and exact project hostname',()=>{assert.equal(configuration(env,[id]).id,id);assert.throws(()=>configuration({...env,HIVE_COPY_SUPABASE_URL:'https://other.supabase.co'},[id]));assert.throws(()=>configuration(env,[]));assert.throws(()=>configuration({...env,HIVE_COPY_SERVICE_KEY:''},[id]));assert.throws(()=>configuration(env,[id,id]));});
