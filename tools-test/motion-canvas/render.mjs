import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = 'http://127.0.0.1:9000/';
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
  const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
  page.on('console', m => {
    const t = m.text();
    if (t) console.log('[page]', t.slice(0, 300));
  });
  page.on('pageerror', e => console.error('[pageerror]', String(e).slice(0, 500)));
  await page.goto(URL, {waitUntil: 'networkidle', timeout: 120000});
  await page.waitForTimeout(6000);
  await page.waitForSelector('text=RENDER', {timeout: 90000});
  await page.waitForTimeout(1500);
  if (fs.existsSync(OUT)) fs.rmSync(OUT, {recursive: true, force: true});
  await page.getByText('RENDER', {exact: true}).first().click();
  console.log('clicked RENDER');
  let last = -1, stable = 0, n = 0;
  const deadline = Date.now() + 8 * 60 * 1000;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 4000));
    n = countPng();
    console.log('frames', n);
    if (n === last && n > 0) {
      stable++;
      if (stable >= 3) break;
    } else {
      stable = 0;
    }
    last = n;
  }
  if (n < 60) {
    console.error('too few frames:', n);
    process.exitCode = 1;
  } else {
    console.log('RENDER_OK', n);
  }
} finally {
  await browser.close();
}
