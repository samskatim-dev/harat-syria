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

async function openPage(browser, url, globalName = '__demo', vw = 390, vh = 844) {
  const page = await browser.newPage();
  await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.' + globalName + ' && window.' + globalName + '.ready === true', { timeout: 120000 });
  return { page, errors };
}

let manifest = null;
try {
  manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'demo', 'assets_manifest.json'), 'utf8'));
} catch (e) { /* ما في manifest */ }

const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
});

const report = {
  when: new Date().toISOString(),
  viewport: '390x844 @2x (demo) / 844x390 @2x (street, landscape)',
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
      viewport: window.__demo.viewport, dpr: window.devicePixelRatio,
      gun: window.__demo.gun, gunParts: window.__demo.gunParts, rigChecks: window.__demo.rigChecks, soldier: window.__demo.soldier, soldierMeshes: window.__demo.soldierMeshes, stripped: window.__demo.stripped || 0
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
const shotList = [
  ['overview', 'shot=wide'],
  ['char_ak', 'shot=char&anim=idle&t=0.5'],
  ['char_walk', 'shot=char&anim=walk&t=0.35'],
  ['char_run', 'shot=char&anim=run&t=0.2'],
  ['gun', 'shot=gun'],
  ['char_close_idle', 'shot=close&anim=idle&t=0.5'],
  ['char_close_walk', 'shot=close&anim=walk&t=0.35'],
  ['char_close_run', 'shot=close&anim=run&t=0.2'],
  ['car', 'shot=car'],
  ['building', 'shot=building'],
  ['palm', 'shot=palm']
];
for (const [name, q] of shotList) {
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

if (manifest) {
  report.manifest = {
    generated_at: manifest.generated_at,
    total_mb: manifest.total_mb,
    total_raw_mb: manifest.total_raw_mb,
    ok: manifest.ok,
    checks: manifest.checks,
    draw_calls_estimate: manifest.draw_calls_estimate,
    assets: (manifest.assets || []).map(a => ({
      id: a.id, file: a.file, mb: a.mb, raw_mb: a.raw && a.raw.mb, triangles: a.triangles, primitives: a.primitives,
      materials: a.materials, textures: a.textures, optimized: a.optimized, status: a.status,
      extensionsUsed: a.extensionsUsed, errors: a.errors || a.optimize_error || null
    }))
  };
}
const m = report.settings.medium || {};
const rc = m.rigChecks || {};
const mc = (manifest && manifest.checks) || {};
report.checks = {
  each_model_under_2mb: manifest
    ? (mc['each_under_2.0_mb'] != null ? !!mc['each_under_2.0_mb'] : (manifest.assets || []).every(a => (a.mb || 99) < 2))
    : null,
  total_under_7mb: manifest
    ? (mc['total_under_7.0_mb'] != null ? !!mc['total_under_7.0_mb'] : (manifest.total_mb < 7))
    : null,
  draw_calls_under_40: m.calls ? m.calls < 40 : null,
  all_loaded: m.loaded ? (m.loaded.length === 5 && m.placeholder.length === 0 && m.errors.length === 0) : null,
  no_console_errors: m.consoleErrors ? m.consoleErrors.length === 0 : null,
  rig_ok: rc.anims ? !!rc.ok : null,
  gun_parts_ok: (m.gunParts && m.gunParts.length) ? m.gunParts.every(p => p.size[0] < 0.16 && p.size[1] < 0.34 && p.size[2] < 0.98) : null,
  street_ok: (report.street && report.street.bench && report.street.bench.loaded)
    ? (report.street.bench.loaded.length === 11 && (report.street.bench.errors || []).length === 0 && report.street.bench.shotsFired > 0 &&
       !!(report.street.bench.rigChecks && report.street.bench.rigChecks.ok) && (report.street.bench.consoleErrors || []).length === 0)
    : null
};


// ===== street scene test (demo/street.html) =====
if (fs.existsSync(path.join(ROOT, 'demo', 'street.html'))) {
  const SSHOTS = path.join(ROOT, 'demo', 'street_shots');
  fs.mkdirSync(SSHOTS, { recursive: true });
  report.street = { shots: [] };
  try {
    const { page, errors } = await openPage(browser, `${BASE}street.html?g=low&bench=1`, '__street', 844, 390);
    await page.waitForFunction('window.__street && window.__street.benchDone === true', { timeout: 180000 });
    const d = await page.evaluate(() => ({
      fpsAvg: window.__street.fpsAvg, calls: window.__street.calls, rendererTris: window.__street.rendererTris,
      loaded: window.__street.loaded, errors: window.__street.errors, shotsFired: window.__street.shotsFired,
      signs: window.__street.signs, buildings: window.__street.buildings, palms: window.__street.palms,
      rigChecks: window.__street.rigChecks, gun: window.__street.gun, x0: window.__street.x, tris: window.__street.tris
    }));
    report.street.bench = { ...d, consoleErrors: errors };
    console.log('STREET BENCH fps=', d.fpsAvg, 'calls=', d.calls, 'tris=', d.rendererTris, 'loaded=', d.loaded.length, 'errors=', JSON.stringify(d.errors), 'shots=', d.shotsFired, 'rig=', d.rigChecks && d.rigChecks.ok);
    await page.close();
  } catch (e) { report.street.bench = { error: String(e && e.message || e) }; console.log('STREET BENCH FAIL', e.message); }
  const sshots = [
    ['street_wide', 'shot=wide'],
    ['street_street', 'shot=street'],
    ['street_signs', 'shot=signs'],
    ['street_taxi', 'shot=taxi'],
    ['street_char', 'shot=char&t=0.5'],
    ['street_shoot', 'shot=shoot&t=0.95'],
    ['street_walk', 'shot=walk&t=4.6'],
    ['street_run', 'shot=run&t=9.4']
  ];
  for (const [name, q] of sshots) {
    try {
      const { page, errors } = await openPage(browser, `${BASE}street.html?g=medium&${q}`, '__street', 844, 390);
      await sleep(1500);
      const file = path.join(SSHOTS, name + '.jpg');
      await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
      report.street.shots.push({ name, file: 'demo/street_shots/' + name + '.jpg', errors });
      console.log('STREET SHOT', name, fs.statSync(file).size);
      await page.close();
    } catch (e) { report.street.shots.push({ name, error: String(e && e.message || e) }); console.log('STREET SHOT FAIL', name, e.message); }
  }
}

fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
try {
  const summ = {
    when: report.when, checks: report.checks,
    rig: rc.anims ? Object.fromEntries(Object.entries(rc.anims).map(([k, v]) => [k, { palmL: v.palmLToHandguardMax, palmR: v.palmRToGripMax, drift: v.gunPosDrift, rot: v.gunRotDriftDeg }])) : null,
    rig_fails: rc.fails || null,
    calls: m.calls, tris: m.rendererTris,
    fps: { low: (report.settings.low || {}).fpsAvg, medium: (report.settings.medium || {}).fpsAvg, high: (report.settings.high || {}).fpsAvg },
    manifest: report.manifest ? { total_mb: report.manifest.total_mb, ok: report.manifest.ok, assets: (report.manifest.assets || []).map(a => [a.id, a.mb]) } : null,
    shots: report.shots.map(x => x.name),
    street: report.street ? {
      bench: report.street.bench ? {
        fps: report.street.bench.fpsAvg, calls: report.street.bench.calls, tris: report.street.bench.rendererTris,
        loaded: (report.street.bench.loaded || []).length, errors: report.street.bench.errors,
        shotsFired: report.street.bench.shotsFired, signs: report.street.bench.signs, buildings: report.street.bench.buildings,
        palms: report.street.bench.palms, rigOk: report.street.bench.rigChecks ? report.street.bench.rigChecks.ok : null,
        rigFails: (report.street.bench.rigChecks && report.street.bench.rigChecks.fails) || null
      } : null,
      shots: (report.street.shots || []).map(x => x.name + ':' + (x.error ? 'FAIL' : 'ok'))
    } : null
  };
  fs.writeFileSync(path.join(ROOT, 'demo', 'test_summary.json'), JSON.stringify(summ, null, 1));
} catch (e) { console.log('summary fail', e.message); }
await browser.close();
console.log('REPORT', REPORT, 'CHECKS', JSON.stringify(report.checks));
