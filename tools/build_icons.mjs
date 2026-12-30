// Draws the app icons from the logo using the Edge that ships with Windows.  node tools/build_icons.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { logo, logoIcon } from './logo.mjs';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', dir = mkdtempSync(join(tmpdir(), 'icon-'));
for (const [name, n, w] of [['icon-192', 192, 92], ['icon-512', 512, 92], ['icon-mask-512', 512, 70], ['apple-touch-icon', 180, 90]]) {
  const page = join(dir, name + '.html');
  writeFileSync(page, `<body style="margin:0;width:${n}px;height:${n}px;background:#ffd23f;display:grid;place-items:center;overflow:hidden"><div style="width:${w}%">${logoIcon}</div>`);
  execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(dir, 'p')}`, `--window-size=${n},${n}`, `--screenshot=${resolve('static', name + '.png')}`, pathToFileURL(page).href], { stdio: 'ignore', timeout: 20000 });
}
writeFileSync('static/logo.svg', logo);
