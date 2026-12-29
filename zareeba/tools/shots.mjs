// zareeba preview QA shots — runs inside GitHub Action (puppeteer-core + Chrome)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = path.join(ROOT, 'zareeba', 'shots');
const REPORT = path.join(ROOT, 'zareeba', 'report.json');

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const SHOTS = [
  [1.5, 's01_barn'], [6.6, 's02_barn_oath'], [9.3, 's03_gate'],
  [11.6, 's04_palace'], [13.9, 's05_incense'], [16.4, 's06_day1_mud'], [18.9, 's07_day2_curtain'],
  [21.0, 's08_day3_sleep'], [22.4, 's09_fountain'], [25.4, 's10_talk'], [27.8, 's11_clean'],
  [30.2, 's12_blue_rug'], [31.75, 's13_mirror'], [33.2, 's14_furniture'], [35.0, 's15_ruin'],
  [40.8, 's16_trader_ruin'], [44.8, 's17_bull_ruin'], [46.2, 's18_ruin_ext'], [48.0, 's19_dusk_wide'],
  [50.5, 's20_office'], [53.4, 's21_platform'], [54.35, 's22_collapse'], [59.0, 's23_barn_solo'],
  [63.0, 's24_herd'], [65.8, 's25_end']
];
const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=4096']
});
const report = { when: new Date().toISOString(), browser: await browser.version(), shots: [], errors: [], diag: null };
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) { if (/\.(jpg|png|json)$/i.test(f)) try { fs.unlinkSync(path.join(OUT, f)); } catch (e) { } }
const page = await browser.newPage();
await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 400)));
const t0 = Date.now();
try {
  await page.goto(BASE + '/zareeba/index.html?render=1', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
} catch (e) { report.bootError = String(e && e.message || e).slice(0, 400); }
report.bootMs = Date.now() - t0;
try { report.diag = await page.evaluate(() => window.__diag && window.__diag()); } catch (e) { report.diagError = String(e); }
try {
  report.textWidths = await page.evaluate(() => {
    const c = document.createElement('canvas').getContext('2d');
    c.font = '900 58px Cairo';
    c.direction = 'rtl';
    const out = [];
    for (const T of window.ZB.lines) {
      const m = T.words.map(w => c.measureText(w.w).width);
      const sw = c.measureText(' ').width * 1.05;
      const total = m.reduce((a, b) => a + b, 0) + sw * (T.words.length - 1);
      out.push({ t0: T.t0, text: T.words.map(w => w.w).join(' '), w: Math.round(total) });
    }
    return out;
  });
} catch (e) { report.textError = String(e); }
for (const [tt, name] of SHOTS) {
  try {
    const data = await page.evaluate((t) => window.__seek(t), tt);
    const b64 = String(data).split(',')[1] || '';
    fs.writeFileSync(path.join(OUT, name + '.jpg'), Buffer.from(b64, 'base64'));
    report.shots.push({ t: tt, name, bytes: Math.round(b64.length * 0.75) });
  } catch (e) { errors.push('shot ' + name + ': ' + String(e && e.message || e).slice(0, 200)); }
}
report.errors = errors;
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
await browser.close();
console.log('zareeba shots done:', report.shots.length, 'errors:', errors.length);
if (errors.length) console.log(errors.join('\n'));
