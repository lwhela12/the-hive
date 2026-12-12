import { readFileSync, readdirSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';

const base = '/hive/members';
const dir = 'dist/studio-zone';
const page = dir + '/index.html';
let html = readFileSync(page, 'utf8')
  .replaceAll('href="/manifest.json"', 'href="' + base + '/manifest.webmanifest"')
  .replace(/href="\/(favicon\.ico|icon-192\.png|apple-touch-icon\.png)/g, 'href="' + base + '/$1')
  .replace('var path = window.location.pathname;', 'var path = window.location.pathname.slice(' + base.length + ');');
const refs = [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map(match => match[1].split('?')[0]);
if (!refs.some(ref => ref.startsWith(base + '/_expo/static/js/'))) throw Error('Missing Studio bundle');
for (const ref of refs) {
  // Studio serves its own copy at the origin root. The standalone
  // installation still needs a complete, independently deployable copy.
  if (ref === '/site-count-v1.js' && existsSync('dist' + ref)) continue;
  if (ref === base + '/manifest.webmanifest') continue;
  if (!ref.startsWith(base + '/') || !existsSync(dir + ref.slice(base.length))) {
    throw Error('Invalid Studio asset ' + ref);
  }
}
const { buildId } = JSON.parse(readFileSync('dist/version.json', 'utf8'));
if (process.env.EXPO_PUBLIC_BUILD_ID) {
  for (const root of ['dist', dir]) {
    const bundleDir = root + '/_expo/static/js/web/';
    const bundles = readdirSync(bundleDir).filter(file => file.endsWith('.js'));
    if (!bundles.some(file => readFileSync(bundleDir + file, 'utf8').includes(buildId))) {
      throw Error('Stale HIVE build ID in ' + root);
    }
  }
}
// A Studio shortcut opens the member workspace. Keep the original shortcut ID.
const manifest = JSON.parse(readFileSync(dir + '/manifest.json', 'utf8'));
manifest.scope = '/hive';
manifest.id ??= base + '/branches';
manifest.start_url = '/hive';
manifest.theme_color = manifest.background_color = '#090D1E';
manifest.icons = manifest.icons.map(icon => {
  if (!existsSync(dir + icon.src)) throw Error('Missing HIVE install icon');
  return { ...icon, src: base + icon.src };
});
writeFileSync(dir + '/manifest.webmanifest', JSON.stringify(manifest));
writeFileSync(page, html);
// Next trims trailing slashes. Give the separate clothing tool a directory
// base so its relative fonts, photos and ES modules all stay inside HIVE.
const clothing = dir + '/hoodie-studio/index.html';
const clothingHtml = readFileSync(clothing, 'utf8')
  .replace('<head>', '<head>\n  <base href="' + base + '/hoodie-studio/">')
  .replace('href="/hive"', 'href="' + base + '/branches"')
  .replace('href="#screen-title"', 'href="' + base + '/hoodie-studio#screen-title"');
writeFileSync(clothing, clothingHtml);
copyFileSync('dist/version.json', dir + '/version.json');
console.log('Verified Studio mount and version', refs.length);
