import { readFileSync, readdirSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';

const base = '/hive/members';
const dir = 'dist/studio-zone';
const page = dir + '/index.html';
let html = readFileSync(page, 'utf8')
  .replaceAll('href="/manifest.json"', 'href="/manifest.webmanifest"')
  .replace(/href="\/(favicon\.ico|icon-192\.png|apple-touch-icon\.png)/g, 'href="' + base + '/$1')
  .replace('var path = window.location.pathname;', 'var path = window.location.pathname.slice(' + base.length + ');');
const refs = [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map(match => match[1].split('?')[0]);
if (!refs.some(ref => ref.startsWith(base + '/_expo/static/js/'))) throw Error('Missing Studio bundle');
for (const ref of refs) {
  if (ref === '/manifest.webmanifest') continue;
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
writeFileSync(page, html);
copyFileSync('dist/version.json', dir + '/version.json');
console.log('Verified Studio mount and version', refs.length);
