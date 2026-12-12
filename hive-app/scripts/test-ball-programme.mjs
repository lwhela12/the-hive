import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { ballView, reveal } from '../api/ball.mjs';
const programme = {};
vm.runInNewContext(ts.transpileModule(readFileSync('lib/ballProgramme.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true }
}).outputText, { exports: programme, require(id) {
  assert.equal(id, './ballWins2026.json');
  return JSON.parse(readFileSync('lib/ballWins2026.json'));
}});
const { ballProgramme: slides, opensWithBall } = programme;
assert.equal(new Set(slides.map(s => s.key)).size, slides.length);
assert.equal(slides.filter(s => s.win !== undefined).length, 8);
assert.equal(slides.filter(s => s.sealed).length, 11);
assert.equal(slides.filter(s => s.reveal).length, 12);
for (const [i, s] of slides.entries()) {
  if (s.sealed) assert.ok(slides[i + 1].reveal);
  assert.equal(!!s.reveal, !!reveal(s.key));
  if (s.win !== undefined) assert.equal(s.key, 'ball-2026-' + (s.win + 1));
}
const order = ['welcome','memories','1','8','legacy','tech','studio','intermission','resin','award-11','tech-thanks','right','exchange','toast']
  .map(key => slides.findIndex(s => s.key === 'ball-2026-' + key));
assert.ok(order.every((i, n) => i >= 0 && (!n || i > order[n - 1])));
const dec = new Date(2026, 11, 15), jan = new Date(2027, 0, 5);
assert.ok(opensWithBall('default', undefined, dec));
assert.ok(!opensWithBall('tech', undefined, dec));
assert.ok(opensWithBall('tech', undefined, new Date(2026, 11, 20)));
const migration=readFileSync('supabase/migrations/20261212232453_shared_ball_slide_only.sql','utf8');
const allowed = new RegExp(migration.match(/d\.slide_key ~ '([^']+)'/)[1]);
assert.ok(slides.every(s => allowed.test(s.key)));
assert.equal(allowed.test('welcome'),false);
assert.equal(allowed.test('ball-2026-award-12'),false);
assert.ok(!opensWithBall('default', undefined, jan));
assert.ok(opensWithBall('default', '2026', jan));
assert.ok(!/BallWinsButton/.test(readFileSync('app/(app)/meetings.tsx','utf8')));
const key = 'ball-2026-award-1';
function client({ owner = false, member = true, driver = true, active = key, fail = false } = {}) {
  return { auth: { getUser: async token => ({ data: { user: token && { id: 'test' } } }) },
    async rpc(fn, args) {
      assert.equal(fn,'hive_ball_2026_live');
      assert.equal(args.p_room,'year-one');
      return { data: driver ? { key:active } : null };
    },
    from(table) {
      const match = {};
      return { select() { return this; }, eq(k,v){ match[k] = v; return this; }, lt(k) { assert.equal(k, 'created_at'); return this; },
        async maybeSingle() {
          if (fail) return { error: true };
          if (table === 'community_memberships') {
            assert.equal(match.user_id, 'test');
            assert.equal(match['communities.slug'], 'default');
            return { data: member ? { community_id: 'year-one', profile: { is_owner: owner } } : null };
          }
          throw new Error('Unexpected read');
        }
      };
    }
  };
}
const view = (data, requested = key) => ballView(client(data),'test','default',requested);
assert.equal((await ballView(client(), '', 'default',key)).status,401);
assert.equal((await view({member:false})).status,403);
assert.equal((await view({fail:true})).status,503);
assert.equal((await view({}, 'ball-2026-award-12')).status,400);
assert.equal((await view({driver:false})).body.sealed,true);
assert.equal((await view({}, 'ball-2026-award-2')).body.sealed,true);
assert.deepEqual((await view({})).body,reveal(key));
assert.deepEqual((await view({owner:true,active:null})).body,reveal(key));
console.log('PASS: ' + slides.length + ' linked Ball slides, all story keys, year boundaries and authenticated reveals.');
