// اختبار اللعبة demo/game.html — بينش + اختبار الأنظمة (systest) + 18 لقطة (844x390 أفقي)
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
  await page.goto(url, { waitUntil: 'load', timeout: 240000 });
  await page.waitForFunction('window.' + globalName + ' && window.' + globalName + '.ready === true', { timeout: 180000 });
  return { page, errors };
}

const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']
});
const report = { when: new Date().toISOString(), viewport: '844x390 @2x (landscape)', bench: null, sys: null, shots: [], checks: {} };
const GSHOTS = path.join(ROOT, 'demo', 'game_shots');
fs.mkdirSync(GSHOTS, { recursive: true });

try {
  const { page, errors } = await openPage(browser, BASE + 'game.html?g=low&tier=syria&bench=1&skipmenu=1', '__game');
  await page.waitForFunction('window.__game && window.__game.benchDone === true', { timeout: 240000 });
  const d = await page.evaluate(() => ({
    fpsAvg: window.__game.fpsAvg, calls: window.__game.calls, rendererTris: window.__game.rendererTris,
    loaded: window.__game.loaded, errors: window.__game.errors, phase: window.__game.phase,
    alive: window.__game.alive, cities: window.__game.cities, buildings: window.__game.buildings,
    palms: window.__game.palms, signs: window.__game.signs, botPool: window.__game.botPool,
    rigOk: window.__game.rigChecks ? window.__game.rigChecks.ok : null, zoneOn: window.__game.zoneOn,
    loot: window.__game.lootTotal, borderPts: window.__game.borderPts, roads: window.__game.roads, landmarks: window.__game.landmarks, prefabTris: window.__game.prefabTris, prefabInfo: window.__game.prefabInfo,
    roadSegs: window.__game.roadSegs, roadKm: window.__game.roadKm, roadClasses: window.__game.roadClasses,
    gasStations: window.__game.gasStations, prefabs: window.__game.prefabs, prefabTypes: window.__game.prefabTypes,
    fields: window.__game.fields, signsAtlas: window.__game.signsAtlas, ridges: window.__game.ridges,
    gun: window.__game.gun ? { length: window.__game.gun.length, meshes: window.__game.gun.meshes } : null
  }));
  report.bench = { ...d, consoleErrors: errors };
  console.log('GAME BENCH fps=', d.fpsAvg, 'calls=', d.calls, 'tris=', d.rendererTris, 'loaded=', (d.loaded || []).length, 'err=', JSON.stringify(d.errors), 'cities=', d.cities, 'bld=', d.prefabs, 'types=', d.prefabTypes, 'gas=', d.gasStations, 'fields=', d.fields, 'roadSegs=', d.roadSegs, 'roadKm=', d.roadKm, 'signs=', d.signsAtlas, 'ridges=', d.ridges);
  await page.close();
} catch (e) { report.bench = { error: String(e && e.message || e) }; console.log('GAME BENCH FAIL', e.message); }

try {
  const { page, errors } = await openPage(browser, BASE + 'game.html?g=low&tier=district&skipmenu=1&systest=1', '__game');
  await page.waitForFunction('window.__game && window.__game.sysDone === true', { timeout: 240000 });
  const s = await page.evaluate(() => window.__game.sys);
  report.sys = { ...(s || {}), consoleErrors: errors };
  const fails = Object.keys((s && s.checks) || {}).filter(k => !s.checks[k]);
  console.log('GAME SYS ok=', s && s.ok, 'checks=', Object.keys((s && s.checks) || {}).length, 'fails=', JSON.stringify(fails), s && s.error ? ('ERR ' + s.error) : '');
  await page.close();
} catch (e) { report.sys = { error: String(e && e.message || e), ok: false }; console.log('GAME SYS FAIL', e.message); }

const shots = [
  ['game_menu', '', 'district'],
  ['game_settings', 'shot=settings', 'district'],
  ['game_plane', 'shot=plane', 'syria'],
  ['game_chute', 'shot=chute', 'syria'],
  ['game_tps', 'shot=tps', 'syria'],
  ['game_fps', 'shot=fps', 'syria'],
  ['game_shoot', 'shot=fps_shoot', 'syria'],
  ['game_scope', 'shot=scope', 'syria'],
  ['game_loot', 'shot=loot', 'syria'],
  ['game_city', 'shot=city', 'city'],
  ['game_district', 'shot=district', 'district'],
  ['game_map', 'shot=syria', 'syria'],
  ['game_roads', 'shot=roads', 'syria'],
  ['game_gas', 'shot=gas', 'syria'],
  ['game_coast', 'shot=coast', 'syria'],
  ['game_ghab', 'shot=ghab', 'syria'],
  ['game_hauran', 'shot=hauran', 'syria'],
  ['game_biomes', 'shot=biomes', 'syria']
];
for (const [name, q, tier] of shots) {
  try {
    const url = BASE + 'game.html?g=medium&tier=' + tier + (q ? '&' + q : '');
    const { page, errors } = await openPage(browser, url, '__game');
    await sleep(1100);
    const file = path.join(GSHOTS, name + '.jpg');
    await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    report.shots.push({ name, size: fs.statSync(file).size, errors });
    console.log('GAME SHOT', name, fs.statSync(file).size, errors.length ? JSON.stringify(errors) : '');
    await page.close();
  } catch (e) { report.shots.push({ name, error: String(e && e.message || e) }); console.log('GAME SHOT FAIL', name, e.message); }
}
const b = report.bench || {};
const sc = (report.sys && report.sys.checks) || {};
report.checks = {
  all_loaded: (b.loaded || []).length === 11,
  no_js_errors: (b.errors || []).length === 0,
  no_console_errors: (b.consoleErrors || []).length === 0,
  rig_ok: b.rigOk === true,
  cities: b.cities,
  border_pts: b.borderPts,
  loot_total: b.loot,
  road_segs: b.roadSegs,
  road_km: b.roadKm,
  gas_stations: b.gasStations,
  prefab_buildings: b.prefabs,
  prefab_types: b.prefabTypes,
  fields: b.fields,
  signs_atlas: b.signsAtlas,
  ridges: b.ridges,
  prefab_tris: b.prefabTris,
  calls: b.calls,
  tris: b.rendererTris,
  sys_ok: !!(report.sys && report.sys.ok === true),
  sys_checks_pass: Object.keys(sc).filter(k => sc[k]).length,
  sys_checks_total: Object.keys(sc).length,
  sys_fails: Object.keys(sc).filter(k => !sc[k]),
  sys_error: (report.sys && report.sys.error) || null,
  shots_ok: report.shots.filter(s => !s.error).length,
  shots_total: report.shots.length
};
fs.writeFileSync(path.join(ROOT, 'demo', 'game_report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ROOT, 'demo', 'game_summary.json'), JSON.stringify({
  when: report.when, checks: report.checks, bench: b, sys: report.sys ? { ok: report.sys.ok, checks: report.sys.checks, nums: report.sys.nums, error: report.sys.error || null } : null,
  shots: report.shots.map(s => s.name + ':' + (s.error ? 'FAIL' : 'ok'))
}, null, 1));
await browser.close();
console.log('GAME REPORT done', JSON.stringify(report.checks));
