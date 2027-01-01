import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.ARABI_ROOT || process.cwd();
const BASE = process.env.ARABI_URL || 'http://127.0.0.1:8123/arabi-man/';
const OUT = path.join(ROOT, 'arabi-man');
const SHOTS = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const report = { when: new Date().toISOString(), url: BASE, checks: {}, detail: {}, shots: [], errors: [] };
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
    '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars']
});

async function openPage(vp) {
  const page = await browser.newPage();
  await page.setViewport(vp);
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
  page.on('response', (r) => { if (r.status() >= 400) errs.push('http ' + r.status() + ': ' + r.url()); });
  await page.goto(BASE, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.__arabi && window.__arabi.ready === true', { timeout: 150000 });
  await sleep(450);
  return { page, errs };
}
const st = (page) => page.evaluate(() => window.__arabi.state());
async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 84 });
  report.shots.push('arabi-man/shots/' + name + '.jpg');
}
const adv = (page, sec, bot = false) => page.evaluate((s, b) => window.__arabi.advance(s, b), sec, bot);
const freeze = (page, v) => page.evaluate((x) => window.__arabi.freeze(x), v);

let exitCode = 0;
try {
  // ======================= 1) phone portrait: load + menu
  const { page, errs } = await openPage({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  let s = await st(page);
  check('ready', s.ready === true);
  const title = await page.title();
  check('title_brand', title.includes('عربي مان'), title);
  check('menu_shown', await page.$eval('#menu', (el) => !el.classList.contains('hidden')));
  check('loader_hidden', await page.$eval('#loader', (el) => el.classList.contains('hidden')));
  const logo = await page.$eval('#logo', (el) => el.textContent.replace(/\s+/g, ' ').trim());
  check('logo_name', logo.includes('عربي مان'), logo);
  const brand = await page.$eval('#brand', (el) => el.textContent);
  check('hud_brand', brand.includes('عربي مان'), brand);
  await shot(page, '00_menu');

  // ======================= 2) start + controls
  await page.tap('#bStart');
  await freeze(page, true);
  await sleep(200);
  await adv(page, 0.3);
  s = await st(page);
  check('phase_play', s.phase === 'play', s.phase);
  check('hud_visible', await page.$eval('#hud', (el) => !el.classList.contains('hidden')));
  check('controls_visible', await page.$eval('#controls', (el) => !el.classList.contains('hidden')));
  const btns = await page.evaluate(() => {
    const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right), bottom: Math.round(b.bottom) }; };
    return { jump: r('bJump'), left: r('bLeft'), right: r('bRight'), vw: window.innerWidth, vh: window.innerHeight };
  });
  report.buttons = btns;
  check('buttons_big', btns.jump.w >= 72 && btns.jump.h >= 64 && btns.left.w >= 56 && btns.right.w >= 56, btns);
  check('buttons_in_viewport', btns.jump.bottom <= 844 && btns.left.x >= 0 && btns.right.right <= 390 && btns.jump.right <= 390, btns);
  await adv(page, 1.3);
  await shot(page, '01_play');

  // ======================= 3) keyboard lanes
  await page.keyboard.press('ArrowRight'); await adv(page, 0.2);
  s = await st(page); check('arrow_right', s.lane === 2, s.lane);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await adv(page, 0.45);
  s = await st(page); check('arrow_left', s.lane === 0 && s.x < -1.4, { lane: s.lane, x: s.x });
  await page.keyboard.press('ArrowRight'); await adv(page, 0.35);
  s = await st(page); check('lane_center', s.lane === 1, s.lane);

  // ======================= 4) touch buttons
  await page.tap('#bRight'); await adv(page, 0.35);
  s = await st(page); check('tap_right', s.lane === 2, s.lane);
  await page.tap('#bLeft'); await adv(page, 0.35);
  s = await st(page); check('tap_left', s.lane === 1, s.lane);
  await page.tap('#bJump'); await adv(page, 0.12);
  s = await st(page); check('tap_jump', s.onGround === false && s.y > 0.25, { y: s.y, onGround: s.onGround });
  await adv(page, 0.9);
  s = await st(page); check('landed', s.onGround === true && Math.abs(s.y) < 0.01, { y: s.y });

  // ======================= 5) deterministic pickup / hit / jump rules
  await page.evaluate(() => window.__arabi.debugClear());
  await page.evaluate(() => { window.__arabi.setThirst(50); window.__arabi.debugSpawn('can', { lane: 1, z: -4 }); });
  let before = (await st(page)).cans;
  await adv(page, 0.55);
  s = await st(page);
  check('can_collected', s.cans === before + 1, { before, after: s.cans });
  check('thirst_refilled', s.thirst > 50, s.thirst);

  await page.evaluate(() => { window.__arabi.debugSpawn('can', { lane: 1, z: -3 }); window.__arabi.debugSpawn('can', { lane: 1, z: -5 }); window.__arabi.debugSpawn('can', { lane: 1, z: -7 }); });
  await adv(page, 0.8);
  s = await st(page);
  check('combo_counts', s.combo >= 3, { combo: s.combo, cans: s.cans });

  await page.evaluate(() => window.__arabi.setThirst(90));
  await adv(page, 1.5);
  const hc0 = (await st(page)).hitCount;
  await page.evaluate(() => window.__arabi.debugSpawn('barrier', { lane: 1, z: -5 }));
  await adv(page, 0.75);
  s = await st(page);
  check('obstacle_hit', s.hitCount === hc0 + 1, { before: hc0, after: s.hitCount });
  check('hit_costs_thirst', s.thirst < 90, s.thirst);

  await adv(page, 1.8);
  const hc1 = (await st(page)).hitCount;
  await page.evaluate(() => { window.__arabi.debugSpawn('barrier', { lane: 1, z: -5 }); window.__arabi.jump(); });
  await adv(page, 0.24);
  await shot(page, '02_jump');
  await adv(page, 0.65);
  s = await st(page);
  check('jumped_over_barrier', s.hitCount === hc1, { before: hc1, after: s.hitCount });

  // ======================= 6) thirst → game over → restart
  await page.evaluate(() => window.__arabi.debugClear());
  await page.evaluate(() => window.__arabi.setThirst(2));
  await adv(page, 1.4);
  s = await st(page);
  check('thirst_game_over', s.phase === 'over', s.phase);
  check('over_overlay', await page.$eval('#over', (el) => !el.classList.contains('hidden')));
  const overTitle = await page.$eval('#overTitle', (el) => el.textContent);
  check('over_title_arabic', overTitle.includes('عطشت'), overTitle);
  await shot(page, '03_over');

  await page.tap('#bAgain');
  await sleep(200);
  await adv(page, 0.2);
  s = await st(page);
  check('restart', s.phase === 'play' && s.cans === 0 && s.distance < 40 && s.thirst > 95, s);

  // ======================= 7) 45 s bot soak
  await page.evaluate(() => window.__arabi.autoSpawn(true));
  await adv(page, 45, true);
  s = await st(page);
  report.bot = s;
  check('bot_survives_45s', s.phase === 'play', { phase: s.phase, distance: s.distance, thirst: s.thirst, cans: s.cans, hits: s.hitCount });
  check('bot_distance', s.distance >= 520, s.distance);
  check('bot_collects', s.cans >= 30, s.cans);
  check('bot_max_speed', s.maxSpeed >= 16, s.maxSpeed);
  check('bot_few_hits', s.hitCount <= 4, s.hitCount);
  await shot(page, '04_run');

  // ======================= 8) live rAF + perf numbers
  await freeze(page, false);
  const f0 = (await st(page)).frames;
  await sleep(2500);
  s = await st(page);
  report.perf = { frames: s.frames - f0, fps: s.fps, calls: s.calls, tris: s.tris };
  check('raf_running', s.frames - f0 >= 3, s.frames - f0);
  check('draw_calls_sane', s.calls > 20 && s.calls < 420, s.calls);
  report.errors.push(...errs);
  check('no_console_errors', errs.length === 0, errs.slice(0, 8));
  await page.close();

  // ======================= 9) landscape page
  const { page: p2, errs: e2 } = await openPage({ width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  let s2 = await st(p2);
  check('landscape_ready', s2.ready === true);
  const cardBox = await p2.$eval('#menu .card', (el) => { const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), vh: window.innerHeight }; });
  check('landscape_menu_fits', cardBox.top >= -1 && cardBox.bottom <= cardBox.vh + 1, cardBox);
  await shot(p2, '05_landscape_menu');
  await p2.tap('#bStart');
  await freeze(p2, true);
  await sleep(200);
  await adv(p2, 1.3);
  s2 = await st(p2);
  check('landscape_play', s2.phase === 'play', s2.phase);
  const b2 = await p2.evaluate(() => {
    const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right), bottom: Math.round(b.bottom) }; };
    return { jump: r('bJump'), left: r('bLeft'), vh: window.innerHeight, vw: window.innerWidth };
  });
  check('landscape_controls', b2.jump.bottom <= 390 && b2.jump.right <= 844 && b2.jump.h >= 56 && b2.left.x >= 0, b2);
  await shot(p2, '06_landscape_play');
  check('landscape_no_errors', e2.length === 0, e2.slice(0, 6));
  await p2.close();
} catch (e) {
  report.fatal = String((e && e.stack) || e);
  console.log('TEST FATAL', report.fatal);
  exitCode = 2;
}

const failed = Object.keys(report.checks).filter((k) => !report.checks[k]);
report.ok = exitCode === 0 && failed.length === 0;
report.failed = failed;
fs.writeFileSync(path.join(OUT, 'test_report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(OUT, 'test_summary.json'), JSON.stringify({
  when: report.when, ok: report.ok, checks: Object.keys(report.checks).length, failed,
  bot: report.bot || null, perf: report.perf || null, buttons: report.buttons || null,
  shots: report.shots, errors: report.errors.slice(0, 8), fatal: report.fatal || null
}, null, 2));
console.log('ARABI TEST ok=' + report.ok + ' checks=' + Object.keys(report.checks).length + ' failed=' + JSON.stringify(failed));
await browser.close();
process.exit(exitCode || (report.ok ? 0 : 1));
