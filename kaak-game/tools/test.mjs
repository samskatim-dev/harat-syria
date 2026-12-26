// اختبار لعبة «عربة كعك على الكورنيش» على كروم headless (844×390 أفقي):
// تحميل → دورة كاملة بلمس/فأرة/كيبورد حقيقية → تطويرات → 3 دقائق لعب بوت → لقطات + تقرير
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.KAAK_ROOT || process.env.DEMO_ROOT || process.cwd();
const BASE = process.env.KAAK_URL || 'http://127.0.0.1:8123/kaak-game/';
const OUT = path.join(ROOT, 'kaak-game');
const SHOTS = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, timeout = 8000, every = 100) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { const v = await fn(); if (v) return v; } catch (e) {}
    await sleep(every);
  }
  return null;
}

const report = { when: new Date().toISOString(), url: BASE, viewport: '844x390 @1x (landscape, isMobile/hasTouch)', checks: {}, detail: {}, shots: [], errors: [] };
function check(name, cond, info) {
  report.checks[name] = !!cond;
  if (info !== undefined) report.detail[name] = info;
  if (!cond) console.log('CHECK FAIL', name, JSON.stringify(info));
  return !!cond;
}

const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'],
});

async function openPage(url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('requestfailed', r => { const u = r.url(); if (!/fonts\.g/.test(u)) errs.push('requestfailed: ' + u + ' ' + (r.failure() && r.failure().errorText)); });
  page.on('response', r => { if (r.status() >= 400) errs.push('http ' + r.status() + ': ' + r.url()); });
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.__kaak && window.__kaak.ready === true', { timeout: 120000 });
  await sleep(350);
  return { page, errs };
}
async function shot(page, name) {
  const p = path.join(SHOTS, name + '.jpg');
  await page.screenshot({ path: p, type: 'jpeg', quality: 84 });
  report.shots.push('kaak-game/shots/' + name + '.jpg');
}
const st = page => page.evaluate(() => window.__kaak.state());

let exitCode = 0;
try {
  // ============================== 1) load + menu
  const { page, errs } = await openPage(BASE + '?seed=7');
  let s = await st(page);
  check('ready', s.ready === true);
  check('glb_loaded', s.glb === 'gltf', s.glb);
  check('load_progress_100', s.loadProgress === 100, s.loadProgress);
  const menuVisible = await page.$eval('#menu', el => !el.classList.contains('hidden'));
  const loaderHidden = await page.$eval('#loader', el => el.classList.contains('hidden'));
  check('menu_shown', menuVisible && loaderHidden);
  await shot(page, '00_menu');

  // ============================== 2) start
  await page.click('#bStart');
  await sleep(600);
  s = await st(page);
  check('phase_play', s.phase === 'play', s.phase);
  const hudVisible = await page.$eval('#hud', el => getComputedStyle(el).display !== 'none');
  check('hud_visible', hudVisible);
  await page.evaluate(() => window.__kaak.advance(0.1, false)); // settle intro camera + HUD
  await sleep(120);
  // button sizes for one-hand touch
  const btns = await page.evaluate(() => {
    const r = id => { const b = document.getElementById(id).getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom), right: Math.round(b.right) }; };
    return { bake: r('bBake'), wrap: r('bWrap'), z: r('bTop-zaatar'), l: r('bTop-labneh'), c: r('bTop-cheese'), vw: window.innerWidth, vh: window.innerHeight };
  });
  report.buttons = btns;
  check('buttons_big_enough', btns.bake.h >= 64 && btns.bake.w >= 64 && btns.wrap.h >= 64 && btns.z.h >= 56, { bake: btns.bake, wrap: btns.wrap, top: btns.z });
  check('buttons_inside_viewport', btns.bake.bottom <= 390 && btns.wrap.right <= 844 && btns.c.x >= 0 && btns.z.bottom <= 390, btns);
  await shot(page, '01_korniche');

  // ============================== 3) full cycle: customer → bake → top → wrap → money
  await page.evaluate(() => { window.__kaak.game.spawnTimer = 999; });
  await page.evaluate(() => window.__kaak.debugSpawn('zaatar', false));
  await page.evaluate(() => window.__kaak.advance(0.9, false));
  await shot(page, '02_customer_walk');
  await page.evaluate(() => window.__kaak.advance(1.7, false));
  s = await st(page);
  const c0 = s.customers.find(c => c.state === 'waiting');
  check('customer_waiting', !!c0 && c0.order === 'zaatar', s.customers);

  // press & hold with the mouse on the real button
  const bakeC = { x: btns.bake.x + btns.bake.w / 2, y: btns.bake.y + btns.bake.h / 2 };
  await page.mouse.move(bakeC.x, bakeC.y);
  await page.mouse.down();
  await sleep(60);
  s = await st(page);
  check('bake_started_by_pointer', s.hold === true && s.kaaks.some(k => k.state === 'baking'), s.kaaks);
  await page.evaluate(() => window.__kaak.advance(1.7, false)); // 1.7 / 2.6 = 0.654
  const bakeDownCls = await page.$eval('#bBake', el => el.classList.contains('down'));
  check('bake_button_down_state', bakeDownCls === true);
  await shot(page, '03_baking');
  s = await st(page);
  const bk = s.kaaks.find(k => k.state === 'baking');
  check('bake_progress_in_zone', !!bk && bk.progress >= s.zone.lo && bk.progress <= s.zone.hi, bk && { p: bk.progress, zone: s.zone });
  const markerPct = await page.$eval('#barMarker', el => parseFloat(el.style.left));
  check('bar_marker_in_zone', markerPct >= s.zone.lo * 100 && markerPct <= s.zone.hi * 100, markerPct);
  await page.mouse.up();
  await sleep(90);
  s = await st(page);
  check('golden_after_release', s.kaaks.some(k => k.state === 'golden'), s.kaaks);

  // touch tap topping
  await page.tap('#bTop-zaatar');
  await sleep(90);
  s = await st(page);
  check('topping_applied_by_touch', s.kaaks.some(k => k.state === 'topped' && k.topping === 'zaatar'), s.kaaks);
  await shot(page, '04_topped');

  // touch tap wrap & serve
  await page.tap('#bWrap');
  await sleep(60);
  await page.evaluate(() => window.__kaak.advance(0.28, false));
  s = await st(page);
  check('wrap_flight_visible', s.wrappedVisible >= 1, s.wrappedVisible);
  await shot(page, '05_wrapping');
  // let the live frame loop finish the wrap so the money popup / coin fx fire
  const gotServed = await waitFor(async () => { const x = await st(page); return x.served >= 1 ? x : null; }, 9000, 120);
  if (!gotServed) { await page.evaluate(() => window.__kaak.advance(0.4, false)); await sleep(120); }
  s = await st(page);
  check('served', s.served === 1, s.served);
  check('money_paid', s.money >= 100000, s.money);
  check('satisfaction_up', s.satisfaction > 60, s.satisfaction);
  check('customer_happy', s.customers.some(c => c.state === 'happy') || s.customers.length === 0, s.customers);
  report.cycle = { served: s.served, money: s.money, usd: s.usd, satisfaction: s.satisfaction, paid: (s.customers[0] || {}).paid };
  await shot(page, '06_served');

  // ============================== 4) keyboard bake + burn rule
  await page.evaluate(() => window.__kaak.advance(0.4, false));
  await page.keyboard.down('Space');
  await sleep(80);
  s = await st(page);
  check('kbd_bake_started', s.kaaks.some(k => k.state === 'baking'), s.kaaks);
  await page.evaluate(() => window.__kaak.advance(1.7, false));
  await page.keyboard.up('Space');
  await sleep(80);
  s = await st(page);
  check('kbd_golden', s.kaaks.some(k => k.state === 'golden'), s.kaaks);

  // hold too long → burnt
  await page.mouse.move(bakeC.x, bakeC.y);
  await page.mouse.down();
  await sleep(50);
  await page.evaluate(() => window.__kaak.advance(2.45, false)); // 0.94 > zone.hi → burnt
  await sleep(50);
  await page.mouse.up();
  s = await st(page);
  check('burnt_when_overheld', s.burnt >= 1 && s.kaaks.some(k => k.state === 'burnt'), { burnt: s.burnt, kaaks: s.kaaks });
  await page.evaluate(() => window.__kaak.advance(1.7, false));
  s = await st(page);
  check('burnt_cleared', !s.kaaks.some(k => k.state === 'burnt'), s.kaaks);

  // ============================== 5) upgrades
  await page.evaluate(() => window.__kaak.debugAddMoney(3000000));
  await page.click('#bUpgrades');
  await sleep(300);
  s = await st(page);
  check('panel_open_pauses', s.panel === true && s.paused === true, { panel: s.panel, paused: s.paused });
  await shot(page, '07_upgrades');
  const mBefore = s.money;
  let ups = {};
  for (const id of ['oven', 'sesame', 'sign', 'helper']) {
    await page.click('#up-' + id);
    await sleep(90);
    s = await st(page);
    ups[id] = s.upgrades[id];
  }
  check('upgrades_bought', Object.values(ups).every(Boolean), ups);
  check('upgrade_cost_deducted', s.money === mBefore - 2400000, { before: mBefore, after: s.money });
  await page.click('#bClosePanel');
  await sleep(150);
  await page.evaluate(() => window.__kaak.render());
  s = await st(page);
  check('panel_closed_resumes', s.panel === false && s.paused === false, { panel: s.panel, paused: s.paused });
  check('upgrade_visuals', s.upVisual.sign && s.upVisual.sesame && s.upVisual.helper, s.upVisual);
  check('oven_zone_wider', s.zone.lo < 0.5 && s.zone.hi > 0.82, s.zone);
  await shot(page, '08_after_upgrades');

  // ============================== 6) 3-minute continuous bot run (fixed-step, same game loop)
  await page.evaluate(() => { const g = window.__kaak.game; g.spawnTimer = 0.3; window.__kaak.setBot(true); });
  const before = await st(page);
  await page.evaluate(() => window.__kaak.advance(180, true));
  await sleep(200);
  const after = await st(page);
  const dServed = after.served - before.served;
  const dEarned = after.stats.earned - before.stats.earned;
  const dSpawned = after.stats.spawned - before.stats.spawned;
  const dBurnt = after.stats.burnt - before.stats.burnt;
  const dTime = after.time - before.time;
  report.soak = { dTime, dServed, dEarned, dSpawned, dBurnt, missed: after.missed, wrong: after.wrong, satisfaction: after.satisfaction, money: after.money, usd: after.usd, level: after.level, stats: after.stats };
  check('soak_180s_clock', dTime >= 179 && dTime <= 181, dTime);
  check('soak_served', dServed >= 20, dServed);
  check('soak_earned', dEarned > 0, dEarned);
  check('soak_spawned', dSpawned >= 20, dSpawned);
  check('soak_sat_valid', after.satisfaction >= 0 && after.satisfaction <= 100, after.satisfaction);
  check('soak_money_valid', Number.isFinite(after.money) && after.money >= 0, after.money);
  check('soak_max_waiting', after.stats.maxWaiting <= 3, after.stats.maxWaiting);
  check('soak_few_burnt', dBurnt <= 3, dBurnt);
  await shot(page, '09_after3min');
  await page.evaluate(() => window.__kaak.setBot(false));

  // ============================== 7) realtime rAF loop still alive + perf numbers
  const f0 = (await st(page)).frames;
  await sleep(3000);
  s = await st(page);
  report.perf = { framesIn3s: s.frames - f0, fps: s.fps, calls: s.calls, tris: s.tris };
  check('raf_loop_running', s.frames - f0 >= 3, s.frames - f0);

  report.errors.push(...errs);
  check('no_console_errors', errs.length === 0, errs.slice(0, 6));
  check('no_page_errors', s.errors.length === 0, s.errors.slice(0, 6));
  await page.close();

  // ============================== 8) fallback path: model request skipped/failed → game still runs
  const { page: fp, errs: ferrs } = await openPage(BASE + '?noglb=1&seed=3');
  let fs1 = await st(fp);
  check('fallback_glb', fs1.glb === 'fallback', fs1.glb);
  check('fallback_ready', fs1.ready === true);
  await fp.click('#bStart');
  await sleep(500);
  await fp.evaluate(() => window.__kaak.advance(22, true));
  await sleep(250);
  fs1 = await st(fp);
  check('fallback_playable', fs1.phase === 'play' && fs1.served >= 2 && fs1.money > 0, { served: fs1.served, money: fs1.money });
  await shot(fp, '10_fallback');
  report.errors.push(...ferrs);
  check('fallback_no_errors', ferrs.length === 0 && fs1.errors.length === 0, ferrs.concat(fs1.errors).slice(0, 6));
  await fp.close();
} catch (e) {
  report.fatal = String(e && e.stack || e);
  console.log('TEST FATAL', report.fatal);
  exitCode = 2;
}

const failed = Object.keys(report.checks).filter(k => !report.checks[k]);
report.ok = exitCode === 0 && failed.length === 0;
report.failed = failed;
fs.writeFileSync(path.join(OUT, 'test_report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(OUT, 'test_summary.json'), JSON.stringify({
  when: report.when, ok: report.ok, checks: Object.keys(report.checks).length, failed,
  version: report.version || null, cycle: report.cycle || null, soak: report.soak || null, perf: report.perf || null,
  buttons: report.buttons || null, shots: report.shots, errors: report.errors.slice(0, 8), fatal: report.fatal || null,
}, null, 2));
console.log('KAAK TEST ok=' + report.ok + ' checks=' + Object.keys(report.checks).length + ' failed=' + JSON.stringify(failed));
await browser.close();
process.exit(exitCode || (report.ok ? 0 : 1));
