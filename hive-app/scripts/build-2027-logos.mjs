import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const logosDir = path.join(root, 'public', 'logos');
const CHROME = process.env.HIVE_CHROMIUM_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CDP_PORT = 9235;

const ogB64 = fs.readFileSync(path.join(root, 'assets', 'og-bee-sunburst.png')).toString('base64');
const techB64 = fs.readFileSync(path.join(logosDir, 'tech-hive-formal.png')).toString('base64');
const serifFontB64 = fs
  .readFileSync(path.join(root, 'node_modules/@expo-google-fonts/libre-baskerville/700Bold/LibreBaskerville_700Bold.ttf'))
  .toString('base64');

function hexPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = ((i * 60) - 30) * (Math.PI / 180);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function honeyPotIcon(cx, cy, stroke, fill, accent) {
  return `
    <g transform="translate(${cx},${cy})">
      <ellipse cx="0" cy="4" rx="18" ry="16" fill="${fill}" stroke="${stroke}" stroke-width="3.2"/>
      <rect x="-12" y="-15" width="24" height="7" rx="3.5" fill="${accent}" stroke="${stroke}" stroke-width="2.8"/>
      <path d="M-11,-7 C-6,-1 6,-1 11,-7" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M-4,2 C-4,-2 4,-2 4,2 C4,6 0,9 0,9 C0,9 -4,6 -4,2 Z" fill="${stroke}" opacity="0.22"/>
    </g>
  `;
}

function crownJewel(cx, cy, stroke, fill, dotFill) {
  return `
    <g transform="translate(${cx},${cy})">
      <circle cx="0" cy="0" r="24" fill="${fill}" stroke="${stroke}" stroke-width="3.5"/>
      <path d="M-12,7 L-10,-6 L-4,0 L0,-9 L4,0 L10,-6 L12,7 Z" fill="${stroke}"/>
      <rect x="-12" y="8.5" width="24" height="3.2" rx="1.5" fill="${stroke}"/>
      <circle cx="0" cy="-11" r="2.2" fill="${dotFill}"/>
      <circle cx="-11" cy="-8" r="1.8" fill="${dotFill}"/>
      <circle cx="11" cy="-8" r="1.8" fill="${dotFill}"/>
    </g>
  `;
}

function renderBeadedRing(radius, count, dotR, color) {
  const items = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = 512 + radius * Math.cos(a);
    const y = 512 + radius * Math.sin(a);
    items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${dotR}" fill="${color}"/>`);
  }
  return items.join('\n');
}

function buildSealSvg({
  sourceB64,
  sourceCropR,
  sourceOffsetY = 0,
  topText,
  bottomText,
  topFontSize = 96,
  bottomFontSize = 68,
  ringBg,
  outerStroke,
  innerGoldStroke,
  textColor,
  vintageDotColor,
  isTech = false,
  isTreasurer = false,
}) {
  const clipId = `medallion-${Math.random().toString(36).slice(2, 8)}`;
  const topPathId = `top-arc-${clipId}`;
  const botPathId = `bot-arc-${clipId}`;

  // Treasurer seals get a regal coin-milled rim, golden honey-pot side marks, and a crown jewel crest.
  // Regular 2027 vintage seals get a subtle 2027 vintage hex-pip inner accent ring and crisp 2027 bottom arch.
  const outerDecor = isTreasurer
    ? `
      <circle cx="512" cy="512" r="494" fill="${outerStroke}"/>
      <circle cx="512" cy="512" r="478" fill="${innerGoldStroke}"/>
      ${renderBeadedRing(486, 72, 3.3, isTech ? '#F7E7B7' : '#FFF8E1')}
      <circle cx="512" cy="512" r="466" fill="${ringBg}" stroke="${outerStroke}" stroke-width="5"/>
      <circle cx="512" cy="512" r="451" fill="none" stroke="${innerGoldStroke}" stroke-width="4" stroke-dasharray="10 7"/>
    `
    : `
      <circle cx="512" cy="512" r="492" fill="${outerStroke}"/>
      <circle cx="512" cy="512" r="474" fill="${innerGoldStroke}"/>
      <circle cx="512" cy="512" r="462" fill="${ringBg}"/>
      <circle cx="512" cy="512" r="449" fill="none" stroke="${outerStroke}" stroke-width="4"/>
    `;

  const sideMarks = isTreasurer
    ? `
      <g transform="translate(118,514) scale(1.25) translate(-118,-514)">${honeyPotIcon(118, 514, isTech ? '#011F46' : '#5C3D0E', '#E3B65B', '#BD9348')}</g>
      <g transform="translate(906,514) scale(1.25) translate(-906,-514)">${honeyPotIcon(906, 514, isTech ? '#011F46' : '#5C3D0E', '#E3B65B', '#BD9348')}</g>
    `
    : `
      <polygon points="${hexPoints(118, 512, 18)}" fill="${vintageDotColor}" stroke="${outerStroke}" stroke-width="3"/>
      <polygon points="${hexPoints(906, 512, 18)}" fill="${vintageDotColor}" stroke="${outerStroke}" stroke-width="3"/>
    `;

  const innerFrame = isTreasurer
    ? `
      <circle cx="512" cy="512" r="306" fill="${outerStroke}"/>
      <circle cx="512" cy="512" r="295" fill="none" stroke="${innerGoldStroke}" stroke-width="7"/>
      ${renderBeadedRing(312, 48, 3.2, innerGoldStroke)}
      <g clip-path="url(#${clipId})">
        <image href="data:image/png;base64,${sourceB64}" x="${(512 - (512 * 288 / sourceCropR)).toFixed(1)}" y="${(512 - (512 * 288 / sourceCropR) + sourceOffsetY).toFixed(1)}" width="${(1024 * 288 / sourceCropR).toFixed(1)}" height="${(1024 * 288 / sourceCropR).toFixed(1)}" preserveAspectRatio="xMidYMid slice"/>
      </g>
      <circle cx="512" cy="512" r="289" fill="none" stroke="${innerGoldStroke}" stroke-width="6"/>
      ${crownJewel(512, 224, isTech ? '#011F46' : '#2D2417', '#F2C96B', isTech ? '#2F82C2' : '#FFF7DC')}
    `
    : `
      <circle cx="512" cy="512" r="304" fill="${outerStroke}"/>
      <circle cx="512" cy="512" r="294" fill="none" stroke="${innerGoldStroke}" stroke-width="6"/>
      ${isTech ? renderBeadedRing(311, 36, 2.8, '#2F82C2') : renderBeadedRing(311, 36, 2.8, '#C89B43')}
      <g clip-path="url(#${clipId})">
        <image href="data:image/png;base64,${sourceB64}" x="${(512 - (512 * 288 / sourceCropR)).toFixed(1)}" y="${(512 - (512 * 288 / sourceCropR) + sourceOffsetY).toFixed(1)}" width="${(1024 * 288 / sourceCropR).toFixed(1)}" height="${(1024 * 288 / sourceCropR).toFixed(1)}" preserveAspectRatio="xMidYMid slice"/>
      </g>
      <circle cx="512" cy="512" r="289" fill="none" stroke="${innerGoldStroke}" stroke-width="5"/>
    `;

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <style>
      @font-face {
        font-family: 'HiveSerif';
        src: url(data:font/ttf;base64,${serifFontB64}) format('truetype');
        font-weight: 700;
      }
    </style>
    <clipPath id="${clipId}">
      <circle cx="512" cy="512" r="287"/>
    </clipPath>
    <!-- Top arch: left-to-right clockwise across the upper half -->
    <path id="${topPathId}" d="M 152,512 A 360,360 0 1,1 872,512"/>
    <!-- Bottom arch: left-to-right counter-clockwise across the lower half so text reads upright -->
    <path id="${botPathId}" d="M 112,512 A 400,400 0 1,0 912,512"/>
  </defs>

  ${outerDecor}
  ${innerFrame}
  ${sideMarks}

  <text font-family="HiveSerif, Georgia, serif" font-size="${topFontSize}" font-weight="700" fill="${textColor}" letter-spacing="4">
    <textPath href="#${topPathId}" startOffset="50%" text-anchor="middle">${topText}</textPath>
  </text>

  <text font-family="HiveSerif, Georgia, serif" font-size="${bottomFontSize}" font-weight="700" fill="${textColor}" letter-spacing="${isTreasurer ? 4.5 : 8}">
    <textPath href="#${botPathId}" startOffset="50%" text-anchor="middle">${bottomText}</textPath>
  </text>
</svg>`;
}

const SPECS = [
  {
    slug: 'legacy-hive-2027',
    svg: buildSealSvg({
      sourceB64: ogB64,
      sourceCropR: 486,
      sourceOffsetY: 0,
      topText: 'LEGACY HIVE',
      bottomText: '• 2027 •',
      topFontSize: 80,
      bottomFontSize: 70,
      ringBg: '#F7F4E6',
      outerStroke: '#BD9348',
      innerGoldStroke: '#D2A64F',
      textColor: '#24221F',
      vintageDotColor: '#C5963E',
      isTech: false,
      isTreasurer: false,
    }),
  },
  {
    slug: 'tech-hive-2027',
    svg: buildSealSvg({
      sourceB64: techB64,
      sourceCropR: 292,
      sourceOffsetY: -1,
      topText: 'TECH HIVE',
      bottomText: '• 2027 •',
      topFontSize: 86,
      bottomFontSize: 70,
      ringBg: '#F8F7F1',
      outerStroke: '#011F46',
      innerGoldStroke: '#C89B43',
      textColor: '#011F46',
      vintageDotColor: '#C89B43',
      isTech: true,
      isTreasurer: false,
    }),
  },
  {
    slug: 'legacy-hive-treasurer-2027',
    svg: buildSealSvg({
      sourceB64: ogB64,
      sourceCropR: 486,
      sourceOffsetY: 0,
      topText: 'LEGACY HIVE',
      bottomText: 'TREASURER · 2027',
      topFontSize: 78,
      bottomFontSize: 52,
      ringBg: '#FBF5E2',
      outerStroke: '#8F6822',
      innerGoldStroke: '#D8AC4E',
      textColor: '#24221F',
      vintageDotColor: '#C5963E',
      isTech: false,
      isTreasurer: true,
    }),
  },
  {
    slug: 'tech-hive-treasurer-2027',
    svg: buildSealSvg({
      sourceB64: techB64,
      sourceCropR: 292,
      sourceOffsetY: -1,
      topText: 'TECH HIVE',
      bottomText: 'TREASURER · 2027',
      topFontSize: 84,
      bottomFontSize: 52,
      ringBg: '#FBF8EE',
      outerStroke: '#011F46',
      innerGoldStroke: '#D8AC4E',
      textColor: '#011F46',
      vintageDotColor: '#D8AC4E',
      isTech: true,
      isTreasurer: true,
    }),
  },
];

const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-logos-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${profileDir}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function waitForCdp() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      if (r.ok) {
        const list = await r.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Chrome CDP failed to start');
}

try {
  const wsUrl = await waitForCdp();
  const ws = new WebSocket(wsUrl);
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg.result);
      pending.delete(msg.id);
    }
  };
  await new Promise((r) => (ws.onopen = r));
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++seq;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });

  for (const spec of SPECS) {
    for (const [size, suffix] of [[1024, '-formal.png'], [256, '.png']]) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: size,
        height: size,
        deviceScaleFactor: 1,
        mobile: false,
      });
      const html = `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent;width:${size}px;height:${size}px;overflow:hidden;}svg{width:${size}px;height:${size}px;display:block;}</style></head><body>${spec.svg}</body></html>`;
      await send('Page.navigate', { url: `data:text/html;charset=utf-8,${encodeURIComponent(html)}` });
      await new Promise((r) => setTimeout(r, 350));
      const shot = await send('Page.captureScreenshot', { format: 'png', omitBackground: true });
      const outPath = path.join(logosDir, `${spec.slug}${suffix}`);
      fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
      console.log(`Generated ${path.relative(root, outPath)} (${size}x${size})`);
    }
  }
  ws.close();
} finally {
  chrome.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 250));
  try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
}
