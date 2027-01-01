// Publish an explicit allowlist, never an Expo export or an old member bundle.
import { mkdirSync, copyFileSync, cpSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const root = 'closed-web';
const zone = root + '/studio-zone';
const buildId = process.env.VERCEL_GIT_COMMIT_SHA || 'retired-2026';
if (existsSync(root + '/_expo') || existsSync(zone + '/_expo')) throw Error('Unexpected legacy assets');
const manifest = JSON.parse(readFileSync('public/manifest.json', 'utf8'));
for (const dir of [root, zone]) {
  mkdirSync(dir + '/logos',{recursive:true});
  for (const path of ['favicon.ico','apple-touch-icon.png','icon-192.png','icon-512.png',
      'logos/legacy-hive-2027.png','logos/tech-hive-2027.png']) copyFileSync('public/'+path,dir+'/'+path);
  copyFileSync('retirement/index.html',dir+'/index.html');
  writeFileSync(dir+'/version.json',JSON.stringify({buildId,retired:true}));
  cpSync('public/hoodie-studio',dir+'/hoodie-studio',{recursive:true});
  const html = readFileSync(dir+'/hoodie-studio/index.html','utf8');
  writeFileSync(dir+'/hoodie-studio/index.html',html.replace('<head>', '<head><base href="'+
    (dir===root ? '/' : '/hive/members/')+'hoodie-studio/">').replace('href="/hive"','href="https://savedyouaseatstudios.com/hive"'));
}
copyFileSync('retirement/sw.js',root+'/sw.js');
writeFileSync(root+'/manifest.json',JSON.stringify(manifest));
writeFileSync(zone+'/manifest.webmanifest', JSON.stringify({...manifest,scope:'/hive',start_url:'/hive',
  icons:manifest.icons.map(icon=>({...icon,src:'/hive/members'+icon.src}))}));
