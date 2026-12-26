// اختبار اللعبة demo/game.html — بينش + 10 لقطات (844x390 أفقي) — يشتغل داخل GitHub Actions (puppeteer-core + Chrome)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.DEMO_ROOT || process.cwd();
const BASE = process.env.DEMO_URL || 'http://127.0.0.1:8123/demo/';

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function openPage(browser, url, globalName, vw, vh) {
  const page = await browser.newPage();
  await page.setViewport({ width: vw || 844, height: vh || 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.' + globalName + ' && window.' + globalName + '.ready === true', { timeout: 120000 });
  return { page, errors };
}

const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
});
const report = { when: new Date().toISOString(), viewport: '844x390 @2x (landscape)', bench: null, shots: [], checks: {} };
const GSHOTS = path.join(ROOT, 'demo', 'game_shots');
fs.mkdirSync(GSHOTS, { recursive: true });

try {
  const { page, errors } = await openPage(browser, BASE + 'game.html?g=low&tier=syria&bench=1&skipmenu=1', '__game');
  await page.waitForFunction('window.__game && window.__game.benchDone === true', { timeout: 180000 });
  const d = await page.evaluate(() => ({
    fpsAvg: window.__game.fpsAvg, calls: window.__game.calls, rendererTris: window.__game.rendererTris,
    loaded: window.__game.loaded, errors: window.__game.errors, phase: window.__game.phase,
    alive: window.__game.alive, cities: window.__game.cities, buildings: window.__game.buildings,
    palms: window.__game.palms, signs: window.__game.signs, botPool: window.__game.botPool,
    rigOk: window.__game.rigChecks ? window.__game.rigChecks.ok : null, zoneOn: window.__game.zoneOn,
    gun: window.__game.gun ? { length: window.__game.gun.length, meshes: window.__game.gun.meshes } : null
  }));
  report.bench = { ...d, consoleErrors: errors };
  console.log('GAME BENCH fps=', d.fpsAvg, 'calls=', d.calls, 'tris=', d.rendererTris, 'loaded=', (d.loaded || []).length, 'err=', JSON.stringify(d.errors), 'cities=', d.cities, 'bld=', d.buildings);
  await page.close();
} catch (e) { report.bench = { error: String(e && e.message || e) }; console.log('GAME BENCH FAIL', e.message); }

const shots = [
  ['game_menu', ''],
  ['game_settings', 'shot=settings'],
  ['game_plane', 'shot=plane'],
  ['game_chute', 'shot=chute'],
  ['game_tps', 'shot=tps'],
  ['game_fps', 'shot=fps'],
  ['game_shoot', 'shot=fps_shoot'],
  ['game_city', 'shot=city'],
  ['game_district', 'shot=district'],
  ['game_map', 'shot=syria']
];
for (const [name, q] of shots) {
  try {
    const url = q ? (BASE + 'game.html?g=medium&' + q) : (BASE + 'game.html?g=medium');
    const { page, errors } = await openPage(browser, url, '__game');
    await sleep(1300);
    const file = path.join(GSHOTS, name + '.jpg');
    await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    report.shots.push({ name, size: fs.statSync(file).size, errors });
    console.log('GAME SHOT', name, fs.statSync(file).size, errors.length ? JSON.stringify(errors) : '');
    await page.close();
  } catch (e) { report.shots.push({ name, error: String(e && e.message || e) }); console.log('GAME SHOT FAIL', name, e.message); }
}
const b = report.bench || {};
report.checks = {
  all_loaded: (b.loaded || []).length === 11,
  no_js_errors: (b.errors || []).length === 0,
  no_console_errors: (b.consoleErrors || []).length === 0,
  rig_ok: b.rigOk === true,
  cities: b.cities,
  buildings: b.buildings,
  shots_ok: report.shots.filter(s => !s.error).length
};
fs.writeFileSync(path.join(ROOT, 'demo', 'game_report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ROOT, 'demo', 'game_summary.json'), JSON.stringify({ when: report.when, checks: report.checks, bench: b, shots: report.shots.map(s => s.name + ':' + (s.error ? 'FAIL' : 'ok')) }, null, 1));
await browser.close();
console.log('GAME REPORT done', JSON.stringify(report.checks));
