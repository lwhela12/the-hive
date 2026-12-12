const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const stories = require('../lib/ballWins2026.json');

function loadModule(file, imports = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    fileName: file, compilerOptions: {
      target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
    },
  });
  const exports = {};
  vm.runInNewContext(outputText, {
    exports, require(id) {
      assert.ok(Object.hasOwn(imports, id), 'Unexpected dependency in Ball slides: ' + id);
      return imports[id];
    },
  });
  return exports;
}

// Render the actual slides with local fixtures. No profiles, session or network.
const { ballChapters, BallWinSlide } = loadModule('components/meetings/BallWins.tsx', {
  'react/jsx-runtime': require('react/jsx-runtime'),
  'react-native': require('react-native-web'),
  '../../lib/ballWins2026.json': stories,
});
assert.equal(ballChapters.length, 8);
let number = 1;
for (const [page, chapter] of ballChapters.entries()) {
  assert.equal(chapter.key, 'ball-2026-' + (page + 1));
  assert.equal(chapter.wins.length, 3);
  assert.match(chapter.prompt, /\?$/);
  for (const compact of [true, false]) {
    const html = renderToStaticMarkup(React.createElement(BallWinSlide, { page, compact }));
    const content = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    assert.ok(content.startsWith('BUMBLEBEE BALL ◆ 2026 ' + chapter.label));
    assert.ok(content.endsWith(chapter.prompt));
    for (const [i, win] of chapter.wins.entries()) {
      const n = String(number + i).padStart(2, '0');
      assert.ok(content.includes([n, win.title, win.body].join(' ')), 'Missing story ' + n);
    }
    assert.doesNotMatch(html, /<(?:a |img|iframe|input|script)|https?:\/\//i);
  }
  number += chapter.wins.length;
}
assert.equal(number, 25);
console.log('PASS: 24 stories, 8 stable room keys and discussion prompts, compact and large slides.');
// The full Ball program also has agenda shortcuts. Exercise the actual slide
// array without opening the app or snapshotting any of the awards.
const program = loadModule('lib/bumblebeeBall2026.ts');
const screen = fs.readFileSync(path.join(__dirname, '../app/(app)/bumblebee-ball.tsx'), 'utf8');
const ast = ts.createSourceFile('ball.tsx', screen, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const slides = ast.statements.filter(ts.isVariableStatement)
  .flatMap(node => [...node.declarationList.declarations])
  .find(node => node.name.getText(ast) === 'SLIDES');
assert.ok(slides?.initializer);
const js = ts.transpileModule(slides.initializer.getText(ast), {
  compilerOptions: { target: ts.ScriptTarget.ES2020 },
}).outputText;
const deck = vm.runInNewContext(js, { ballChapters, BALL_OG_AWARDS: program.BALL_OG_AWARDS });
const ids = Array.from(deck, s => s.id);
assert.equal(new Set(ids).size, deck.length);
assert.deepEqual(ids.slice(ids.indexOf('memories') + 1, ids.indexOf('help')), Array.from(ballChapters, c => c.key));
assert.deepEqual(program.BALL_AGENDA.map(row => ids.indexOf(row.slideId)).every(i => i >= 0), true);
assert.deepEqual(Array.from(program.BALL_AGENDA, row => deck[ids.indexOf(row.slideId)].kind),
  ['welcome', 'comedy', 'stats', 'preview2027', 'intermission', 'resin', 'tech']);
assert.equal(deck.filter(s => s.kind === 'award').length, program.BALL_OG_AWARDS.length);
assert.equal(deck.at(-1).kind, 'toast');
console.log('PASS: full Ball deck insert, agenda targets, awards and final toast.');
