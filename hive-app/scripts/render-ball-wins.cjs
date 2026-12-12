'use strict';

// The app and its 2027 presentation use the same stories. The letter needs to
// work without scripts or a network request, so publish the two text fields only.
const fs = require('node:fs');
const path = require('node:path');
const chapters = require('../lib/ballWins2026.json');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const begin = '<!-- Begin 2026 wins -->';
const end = '<!-- End 2026 wins -->';

function renderLetter(html) {
  const first = html.indexOf(begin);
  const last = html.indexOf(end);
  if (first === -1 || last < first) throw new Error('Missing wins sheet markers');
  let count = 0;
  const sections = chapters.map(chapter => {
    const start = count + 1;
    count += chapter.wins.length;
    const stories = chapter.wins.map(win => `        <li>
          <h4>${escape(win.title)}</h4>
          <p>${escape(win.body)}</p>
        </li>`).join('\n');
    return `      <h3 class="win-chapter">${escape(chapter.title)}</h3>
      <ol class="wins" start="${start}">
${stories}
      </ol>`;
  }).join('\n');
  return html.slice(0, first + begin.length) + '\n' + sections + '\n      ' + html.slice(last);
}

if (require.main === module) {
  const file = path.join(__dirname, '../../site/index.html');
  fs.writeFileSync(file, renderLetter(fs.readFileSync(file, 'utf8')));
}
module.exports = { renderLetter };
