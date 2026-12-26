// يقيس FPS على 390×844 لكل إعداد غرافيك وياخد لقطات — يشتغل داخل GitHub Action (puppeteer-core + Chrome)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.DEMO_ROOT || process.cwd();
const BASE = process.env.DEMO_URL || 'http://127.0.0.1:8123/demo/';
const SHOTS = path.join(ROOT, 'demo', 'shots');
const REPORT = path.join(ROOT, 'demo', 'test_report.json');

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function openPage(browser, url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.__demo && window.__demo.ready === true', { timeout: 240000 });
  return { page, errors };
}

const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
});

const report = {
  when: new Date().toISOString(),
  viewport: '390x844 @2x (mobile)',
  browser: await browser.version(),
  renderer: null,
  settings: {},
  shots: [],
  notes: []
};

try {
  const p = await browser.newPage();
  await p.goto('about:blank');
  report.renderer = await p.evaluate(() => {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'no-webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  await p.close();
} catch (e) { report.renderer = 'unknown: ' + e.message; }

for (const g of ['low', 'medium', 'high']) {
  try {
    const { page, errors } = await openPage(browser, `${BASE}?g=${g}&bench=1`);
    await page.waitForFunction('window.__demo.benchDone === true', { timeout: 120000 });
    const d = await page.evaluate(() => ({
      fpsAvg: window.__demo.fpsAvg, frames: window.__demo.frames, elapsed: window.__demo.elapsed,
      loaded: window.__demo.loaded, placeholder: window.__demo.placeholder, errors: window.__demo.errors,
      tris: window.__demo.tris, sizes: window.__demo.sizes, rendererTris: window.__demo.rendererTris, calls: window.__demo.calls,
      viewport: window.__demo.viewport, dpr: window.devicePixelRatio
    }));
    report.settings[g] = { ...d, consoleErrors: errors };
    console.log('BENCH', g, 'fpsAvg=', d.fpsAvg, 'tris=', d.rendererTris, 'calls=', d.calls, 'loaded=', d.loaded.join(','), 'placeholder=', d.placeholder.join(','), 'sizes=', JSON.stringify(d.sizes));
    await page.close();
  } catch (e) {
    report.settings[g] = { error: String(e && e.message || e) };
    console.log('BENCH FAIL', g, e.message);
  }
}

fs.mkdirSync(SHOTS, { recursive: true });
for (const [name, q] of [['overview', 'shot=wide'], ['char_ak', 'shot=char'], ['car', 'shot=car'], ['building', 'shot=building'], ['palm', 'shot=palm']]) {
  try {
    const { page, errors } = await openPage(browser, `${BASE}?g=medium&${q}`);
    await sleep(1500);
    const file = path.join(SHOTS, name + '.jpg');
    await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    report.shots.push({ name, file: 'demo/shots/' + name + '.jpg', errors });
    console.log('SHOT', name, fs.statSync(file).size);
    await page.close();
  } catch (e) {
    report.shots.push({ name, error: String(e && e.message || e) });
    console.log('SHOT FAIL', name, e.message);
  }
}

fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
await browser.close();
console.log('REPORT', REPORT);
