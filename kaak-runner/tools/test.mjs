// اختبار «كعك رانر» على كروم headless (844×390 أفقي):
// تحميل → لمس/كيبورد حقيقي → جمع/تصادم/قفز/انزلاق/درع/موت/إعادة → تطويرات → سباق بوت 60 ثانية → حفظ → وضع بديل
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.KAAK_ROOT || process.cwd();
const BASE = process.env.KAAK_URL || 'http://127.0.0.1:8123/kaak-runner/';
const OUT = path.join(ROOT, 'kaak-runner');
const SHOTS = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, timeout = 10000, every = 150) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { const v = await fn(); if (v) return v; } catch (e) {}
    await sleep(every);
  }
  return null;
}

const report = { when: new Date().toISOString(), url: BASE, viewport: '844x390 @1x (landscape, isMobile/hasTouch)', checks: {}, detail: {}, shots: [], errors: [] };
let passN = 0, failN = 0;
function check(name, cond, info) {
  report.checks[name] = !!cond;
  if (info !== undefined) report.detail[name] = info;
  if (cond) passN++; else { failN++; console.log('CHECK FAIL', name, JSON.stringify(info)); }
  return !!cond;
}

const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'],
});

const allErrs = [];
async function openPage(url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('requestfailed', r => { const u = r.url(); if (!/fonts\.g/.test(u)) errs.push('requestfailed: ' + u + ' ' + (r.failure() && r.failure().errorText)); });
  page.on('response', r => { if (r.status() >= 400) errs.push('http ' + r.status() + ': ' + r.url()); });
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.__kaakRunner && window.__kaakRunner.state().ready === true', { timeout: 180000 });
  await sleep(400);
  allErrs.push(errs);
  return { page, errs };
}
async function shot(page, name) {
  const p = path.join(SHOTS, name + '.jpg');
  await page.screenshot({ path: p, type: 'jpeg', quality: 84 });
  report.shots.push('kaak-runner/shots/' + name + '.jpg');
}
const st = page => page.evaluate(() => window.__kaakRunner.state());
const adv = (page, sec, bot) => page.evaluate((s, b) => window.__kaakRunner.advance(s, { bot: !!b }), sec, bot);
async function touchSwipe(page, x1, y1, x2, y2) {
  const ts = page.touchscreen;
  if (ts && typeof ts.touchStart === 'function') {
    await ts.touchStart(x1, y1);
    await ts.touchMove((x1 + x2) / 2, (y1 + y2) / 2);
    await ts.touchMove(x2, y2);
    await ts.touchEnd();
  } else {
    const cdp = await page.createCDPSession();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: (x1 + x2) / 2, y: (y1 + y2) / 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x2, y: y2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await sleep(40);
}

let exitCode = 0;
try {
  // ===================================================== 1) تحميل + قائمة
  const { page, errs } = await openPage(BASE + '?seed=7');
  await page.evaluate(() => window.__kaakRunner.clearSave());
  let s = await st(page);
  check('ready', s.ready === true);
  check('kaak_glb_loaded', s.glb === 'gltf', s.glb);
  check('palm_glb_loaded', s.assets.palm === 'gltf', s.assets);
  check('building_glb_loaded', s.assets.building === 'gltf', s.assets);
  check('car_glb_loaded', s.assets.car === 'gltf', s.assets);
  check('loader_hidden', s.loaderHidden === true);
  check('menu_shown', s.menuVisible === true && s.mode === 'menu');
  check('render_calls', s.renderInfo && s.renderInfo.calls > 0 && s.renderInfo.calls < 400, s.renderInfo);
  await shot(page, '00_menu');
  const hd = await page.evaluate(() => window.__kaakRunner.heroDebug());
  report.detail.heroDebug = hd;
  check('hero_upright', !!hd && hd.size[1] > hd.size[2] * 1.5 && hd.size[1] >= hd.size[0], hd);
  check('hero_screen_big', !!hd && hd.screenH >= 0.3 && hd.screenW >= 0.15, hd);
  check('camera_close', !!hd && hd.cameraZ <= 5.2, hd && hd.cameraZ);
  check('hero_face_camera', !!hd && hd.faceDotCam >= 0.98, hd && hd.faceDotCam);
  check('hero_uniform_scale', !!hd && hd.uniformScale === true, hd && hd.scale);
  check('hero_original_ratio', !!hd && hd.aspectW >= 0.66 && hd.aspectW <= 0.80, hd && hd.aspectW);

  // ===================================================== 2) ابدأ بلمسة حقيقية
  await page.click('#bStart');
  await sleep(350);
  s = await st(page);
  check('start_click_runs', s.mode === 'running' && s.hearts === 3 && s.lane === 1 && s.menuVisible === false, s);
  await page.evaluate(() => window.__kaakRunner.setManual(true));

  // ===================================================== 3) كيبورد
  await page.evaluate(() => window.__kaakRunner.start());
  await page.keyboard.press('ArrowLeft');
  s = await st(page);
  check('key_left', s.lane === 0, s.lane);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  s = await st(page);
  check('key_right', s.lane === 2, s.lane);
  await page.keyboard.press('ArrowUp');
  s = await st(page);
  check('key_jump_started', s.onGround === false && s.y >= 0, { onGround: s.onGround, y: s.y });
  let r = await adv(page, 0.16, false);
  check('jump_rises', r.y > 0.9, r.y);
  await shot(page, '01_jump');
  r = await adv(page, 0.75, false);
  check('jump_lands', r.onGround === true && r.y === 0, { onGround: r.onGround, y: r.y });
  await page.keyboard.press('ArrowDown');
  s = await st(page);
  check('key_slide_started', s.slideT > 0.4, s.slideT);
  await shot(page, '02_slide');
  r = await adv(page, 0.9, false);
  check('slide_ends', r.slideT === 0, r.slideT);

  // ===================================================== 4) لمس حقيقي (سحب)
  await page.evaluate(() => window.__kaakRunner.start());
  await touchSwipe(page, 520, 200, 370, 205);
  s = await st(page);
  check('touch_swipe_left', s.lane === 0, s.lane);
  await touchSwipe(page, 360, 200, 520, 195);
  s = await st(page);
  check('touch_swipe_right', s.lane === 1, s.lane);
  await touchSwipe(page, 420, 260, 425, 120);
  s = await st(page);
  check('touch_swipe_up_jump', s.onGround === false, { onGround: s.onGround, y: s.y });
  await adv(page, 0.9, false);
  await touchSwipe(page, 420, 140, 418, 270);
  s = await st(page);
  check('touch_swipe_down_slide', s.slideT > 0.4, s.slideT);

  // ===================================================== 5) جمع السمسم والكعكة + لقطة عوائق
  await page.evaluate(() => window.__kaakRunner.start());
  s = await st(page);
  await page.evaluate(() => {
    const a = window.__kaakRunner;
    a.spawn('sesame', 1, -5);
    a.spawn('kaak', 1, -9);
  });
  r = await adv(page, 0.45, false);
  check('collect_sesame', r.runSesame >= 1, r.runSesame);
  r = await adv(page, 0.4, false);
  check('collect_kaak', r.runKaak === 1 && r.runSesame >= 11, { kaak: r.runKaak, sesame: r.runSesame });
  // جمع الجبنة: مكعب جبنة بيضا + شريحة جبنة + شرائح عشقوان + مثلث جبنة
  await page.evaluate(() => {
    const a = window.__kaakRunner;
    a.start();
    a.spawn('cheeseCube', 1, -5);
    a.spawn('cheeseSlice', 1, -8);
    a.spawn('akkawi', 1, -11);
    a.spawn('cheeseTri', 1, -14);
  });
  r = await adv(page, 1.2, false);
  check('collect_cheese_four_kinds', r.runCheese === 4 && r.runSesame === 8, { cheese: r.runCheese, sesame: r.runSesame });
  // الجبنة تطلع وتنشاف بالشوارع خلال اللعب العادي
  await page.evaluate(() => { const a = window.__kaakRunner; a.start(); a.setManual(true); });
  await adv(page, 6, true);
  const ps = await page.evaluate(() => window.__kaakRunner.pickupStats());
  report.detail.pickups = ps;
  check('cheese_visible_in_street', !!ps && (ps.cheeseCube + ps.cheeseSlice + ps.akkawi + ps.cheeseTri) >= 3, ps);
  // مشهد عوائق للقطة
  await page.evaluate(() => {
    const a = window.__kaakRunner;
    a.start();
    a.spawn('cart', 1, -11);
    a.spawn('barrier', 0, -9);
    a.spawn('container', 2, -24);
    a.spawn('palm', 0, -32);
    a.spawn('cheeseCube', 0, -13);
    a.spawn('cheeseSlice', 0, -16);
    a.spawn('akkawi', 2, -13);
    a.spawn('cheeseTri', 2, -16.5);
    a.spawn('kaak', 2, -19);
    a.spawn('sesame', 1, -15);
    a.spawn('sesame', 1, -17.2);
  });
  await adv(page, 0.25, false);
  await shot(page, '03_obstacles');
  // تصادم بعربة بالمسار
  r = await adv(page, 1.0, false);
  check('cart_collision_loses_heart', r.hearts === 2 && r.hits === 1, { hearts: r.hearts, hits: r.hits });
  check('collision_invuln', r.invuln > 0, r.invuln);
  await shot(page, '04_hit');

  // ===================================================== 6) قفز فوق صبة
  await page.evaluate(() => { const a = window.__kaakRunner; a.start(); a.setManual(true); a.spawn('barrier', 1, -5.4); });
  await adv(page, 0.02, false);
  await page.keyboard.press('ArrowUp');
  r = await adv(page, 0.95, false);
  check('jump_clears_barrier', r.hearts === 3 && r.hits === 0, { hearts: r.hearts, hits: r.hits });

  // 7) انزلاق تحت المظلة
  await page.evaluate(() => { const a = window.__kaakRunner; a.start(); a.setManual(true); a.spawn('bar', 1, -5.4); });
  await adv(page, 0.02, false);
  await page.keyboard.press('ArrowDown');
  r = await adv(page, 0.22, false);
  await shot(page, '05_slide_bar');
  r = await adv(page, 0.7, false);
  check('slide_clears_overhead', r.hearts === 3 && r.hits === 0, { hearts: r.hearts, hits: r.hits });
  // المظلة تضرب إذا واقف
  await page.evaluate(() => { const a = window.__kaakRunner; a.start(); a.setManual(true); a.spawn('bar', 1, -5); });
  r = await adv(page, 0.65, false);
  check('overhead_hits_standing', r.hearts === 2, r.hearts);

  // ===================================================== 8) درع من التطويرات
  await page.evaluate(() => window.__kaakRunner.setSesame(500));
  let bought = await page.evaluate(() => window.__kaakRunner.buy('shield'));
  check('buy_shield_api', bought === true);
  await page.evaluate(() => { const a = window.__kaakRunner; a.start(); a.setManual(true); a.spawn('cart', 1, -5); });
  r = await adv(page, 0.6, false);
  check('shield_absorbs_hit', r.hearts === 3 && r.shield === 0, { hearts: r.hearts, shield: r.shield });

  // ===================================================== 9) متجر الواجهة
  await page.evaluate(() => window.__kaakRunner.toMenu());
  await page.click('#bShop');
  await sleep(150);
  s = await st(page);
  check('shop_opens', s.shopVisible === true);
  const sesBefore = s.sesame;
  await page.click('#buy-magnet');
  await sleep(100);
  s = await st(page);
  check('shop_buy_magnet_click', s.upgrades.magnet === 1 && s.sesame === sesBefore - 20, { up: s.upgrades, ses: s.sesame, before: sesBefore });
  await shot(page, '06_shop');
  await page.click('#bCloseShop');
  await sleep(100);
  s = await st(page);
  check('shop_closes', s.shopVisible === false && s.menuVisible === true);

  // ===================================================== 10) موت + أفضل نتيجة + إعادة
  await page.evaluate(() => window.__kaakRunner.setManual(true));
  await page.evaluate(() => { const a = window.__kaakRunner; a.start(); a.setManual(true); });
  for (let i = 0; i < 12; i++) {
    s = await st(page);
    if (s.mode !== 'running') break;
    await adv(page, 1.9, false);
    await page.evaluate((lane) => window.__kaakRunner.spawn('cart', lane, -2.2), s.lane);
    await adv(page, 0.5, false);
  }
  s = await st(page);
  check('death_after_hits', s.mode === 'over' && s.hearts === 0 && s.gameoverVisible === true, { mode: s.mode, hearts: s.hearts, go: s.gameoverVisible });
  check('best_saved_on_death', s.best > 0 && s.best === s.score, { best: s.best, score: s.score });
  const savedRaw = await page.evaluate(() => localStorage.getItem('kaak_runner_v1'));
  let savedObj = null; try { savedObj = JSON.parse(savedRaw); } catch (e) {}
  check('localstorage_saved', !!savedObj && savedObj.best === s.best && savedObj.upgrades.magnet === 1, savedObj);
  await shot(page, '07_gameover');
  await page.click('#bRestart');
  await sleep(200);
  s = await st(page);
  check('restart_click', s.mode === 'running' && s.hearts === 3 && s.score === 0 && s.gameoverVisible === false, s);

  // ===================================================== 11) سباق بوت 60 ثانية
  await page.evaluate(() => { const a = window.__kaakRunner; a.start(); a.setManual(true); });
  const s60 = await adv(page, 60, true);
  report.detail.run60 = s60;
  check('run60_alive', s60.mode === 'running' && s60.hearts >= 1, { mode: s60.mode, hearts: s60.hearts });
  check('run60_elapsed', s60.elapsed >= 59.9, s60.elapsed);
  check('run60_distance', s60.distance > 900, s60.distance);
  check('run60_speed_up', s60.speed >= 30 && s60.maxSpeed >= 30 && s60.speed <= 34.01, { speed: s60.speed, max: s60.maxSpeed });
  check('run60_score', s60.score > 1500, s60.score);
  check('run60_collected', s60.runSesame >= 40, s60.runSesame);
  check('run60_cheese_collected', s60.runCheese >= 5, s60.runCheese);
  check('run60_entities_ok', s60.entities < 60, s60.entities);
  await shot(page, '08_after_60s');

  // ===================================================== 12) حفظ بعد إعادة تحميل
  const { page: page2 } = await openPage(BASE);
  const s2 = await st(page2);
  check('persist_best_after_reload', s2.best >= savedObj.best && s2.best > 0, { best: s2.best, saved: savedObj.best });
  check('persist_upgrades_after_reload', s2.upgrades.magnet === 1 && s2.upgrades.shield >= 1, s2.upgrades);
  const ls2 = JSON.parse(await page2.evaluate(() => localStorage.getItem('kaak_runner_v1')));
  check('persist_sesame_after_reload', s2.sesame >= 420 && s2.sesame === ls2.sesame, { s2: s2.sesame, ls: ls2.sesame });

  // ===================================================== 13) لعب حقيقي بالزمن (بوت) + FPS
  await page2.evaluate(() => { const a = window.__kaakRunner; a.setBot(true); a.start(); a.setManual(false); });
  await sleep(3500);
  const sLive = await st(page2);
  check('live_loop_runs', (sLive.mode === 'running' || sLive.mode === 'over') && sLive.elapsed > 0.3, { mode: sLive.mode, elapsed: sLive.elapsed, fps: sLive.fps });
  check('live_fps_reported', sLive.fps > 0, sLive.fps);
  report.detail.live = { fps: sLive.fps, elapsed: sLive.elapsed, score: sLive.score, renderInfo: sLive.renderInfo };
  await shot(page2, '09_live');

  // ===================================================== 14) وضع بديل بلا مجسمات
  const { page: page3 } = await openPage(BASE + '?noglb=1&seed=3');
  const s3 = await st(page3);
  check('fallback_ready', s3.ready === true && s3.glb === 'none', { glb: s3.glb });
  await page3.evaluate(() => { const a = window.__kaakRunner; a.setManual(true); a.start(); });
  const rf = await adv(page3, 6, true);
  check('fallback_runs', rf.mode === 'running' && rf.distance > 70, { mode: rf.mode, dist: rf.distance });
  await shot(page3, '10_fallback');

  // ===================================================== 15) أخطاء
  const flatErrs = allErrs.flat();
  report.errors = flatErrs;
  check('no_console_or_page_errors', flatErrs.length === 0, flatErrs.slice(0, 10));
  const jsErrs = await page.evaluate(() => window.__kaakRunner.state().errors);
  check('no_game_js_errors', jsErrs.length === 0, jsErrs.slice(0, 10));
} catch (e) {
  console.log('TEST EXCEPTION', e && e.stack || e);
  report.exception = String(e && e.stack || e);
  exitCode = 1;
}

report.pass = passN;
report.fail = failN;
report.total = passN + failN;
report.ok = failN === 0 && exitCode === 0;
fs.writeFileSync(path.join(OUT, 'test_report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(OUT, 'test_summary.json'), JSON.stringify({
  when: report.when, ok: report.ok, pass: passN, fail: failN, total: passN + failN,
  run60: report.detail.run60 || null, live: report.detail.live || null,
  failed: Object.keys(report.checks).filter(k => !report.checks[k]), errors: report.errors.slice(0, 5),
}, null, 2));
console.log(`kaak-runner test: ${passN}/${passN + failN} checks passed, ${report.errors.length} errors`);
if (!report.ok) exitCode = 1;
await browser.close();
process.exit(exitCode);
