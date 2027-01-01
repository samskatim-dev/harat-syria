import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = 'http://127.0.0.1:9000/render.html';
const OUT = path.resolve('output');

function countPng() {
  if (!fs.existsSync(OUT)) return 0;
  let n = 0;
  const walk = d => {
    for (const f of fs.readdirSync(d, {withFileTypes: true})) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (f.name.endsWith('.png')) n++;
    }
  };
  walk(OUT);
  return n;
}

const browser = await chromium.launch({args: ['--no-sandbox']});
try {
  const page = await browser.newPage({viewport: {width: 1200, height: 800}});
  page.on('console', m => {
    const t = m.text();
    if (t) console.log('[page]', t.slice(0, 300));
  });
  page.on('pageerror', e => console.error('[pageerror]', String(e).slice(0, 800)));
  await page.goto(URL, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction('window.__ready === true', {timeout: 120000});
  console.log('page ready');
  const result = await page.evaluate(() => window.__render());
  console.log('render result:', result);
  let last = -1, stable = 0, n = 0;
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    n = countPng();
    if (n === last && n > 0) {
      stable++;
      if (stable >= 3) break;
    } else {
      stable = 0;
    }
    last = n;
    await new Promise(r => setTimeout(r, 1500));
  }
  console.log('frames on disk:', n);
  if (n < 30) {
    console.error('too few frames:', n);
    process.exitCode = 1;
  } else {
    console.log('RENDER_OK', n);
  }
} finally {
  await browser.close();
}
