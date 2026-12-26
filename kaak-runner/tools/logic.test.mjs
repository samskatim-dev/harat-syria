// تست منطق كعك رانر بلا متصفح (node): فيزياء، قفز، انزلاق، تصادم، جمع، تطويرات، وبوت 60+ ثانية
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../js/logic.js');
const { RunnerCore, CFG, LANES, OBSTACLES, UPGRADES } = L;

let pass = 0, fail = 0;
const fails = [];
function check(name, cond, info) {
  if (cond) { pass++; } else { fail++; fails.push(name + (info !== undefined ? ' :: ' + JSON.stringify(info) : '')); console.log('FAIL', name, info); }
}
function step(core, seconds, bot) {
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) {
    if (core.mode !== 'running') break;
    if (bot) core.botStep();
    core.update(1 / 60);
  }
}

// 1) بداية
{
  const c = new RunnerCore({ seed: 1 });
  check('initial_menu', c.mode === 'menu');
  c.startRun();
  check('start_running', c.mode === 'running' && c.hearts === 3 && c.lane === 1 && c.speed === CFG.baseSpeed);
  check('start_speed', c.speed === 13);
}

// 2) قفز
{
  const c = new RunnerCore({ seed: 2 }); c.startRun();
  c.entities.length = 0; c.spawnTimer = 99;
  const ok = c.jump();
  check('jump_accept', ok === true && c.onGround === false);
  step(c, 0.30);
  check('jump_apex_height', c.y > 1.2 && c.y < 1.6, c.y);
  step(c, 0.60);
  check('jump_landed', c.onGround === true && c.y === 0, c.y);
}

// 3) انزلاق
{
  const c = new RunnerCore({ seed: 3 }); c.startRun();
  c.entities.length = 0; c.spawnTimer = 99;
  c.slide();
  check('slide_start', c.slideT > 0.6);
  step(c, 0.8);
  check('slide_end', c.slideT === 0);
}

// 4) تغيير المسار
{
  const c = new RunnerCore({ seed: 4 }); c.startRun();
  c.moveLane(-1); check('lane_left', c.lane === 0);
  c.moveLane(-1); check('lane_clamp_left', c.lane === 0);
  step(c, 0.4);
  check('x_follows_lane', Math.abs(c.x - LANES[0]) < 0.01, c.x);
  c.moveLane(1); c.moveLane(1); check('lane_right', c.lane === 2);
}

// 5) تصادم مع عائق طويل: قلب ينقص + مناعة
{
  const c = new RunnerCore({ seed: 5 }); c.startRun();
  c.entities.length = 0; c.spawnTimer = 99;
  c.spawnEntity('cart', 1, -6);
  step(c, 0.6);
  check('tall_hit_loses_heart', c.hearts === 2, c.hearts);
  check('hit_sets_invuln', c.invuln > 0);
  // خلال المناعة ما ينقص قلب تاني
  c.spawnEntity('cart', 1, -2);
  step(c, 0.3);
  check('invuln_protects', c.hearts === 2, c.hearts);
}

// 6) قفز فوق الصبة
{
  const c = new RunnerCore({ seed: 6 }); c.startRun();
  c.entities.length = 0; c.spawnTimer = 99;
  c.spawnEntity("barrier", 1, -5.4);
  step(c, 0.02);
  c.jump();
  step(c, 0.9);
  check('jump_clears_barrier', c.hearts === 3, { hearts: c.hearts, y: c.y });
}

// 7) الصبة بتضرب إذا ما قفزت
{
  const c = new RunnerCore({ seed: 7 }); c.startRun();
  c.entities.length = 0; c.spawnTimer = 99;
  c.spawnEntity('barrier', 1, -6);
  step(c, 0.8);
  check('barrier_hits_when_standing', c.hearts === 2, c.hearts);
}

// 8) انزلاق تحت المظلة
{
  const c = new RunnerCore({ seed: 8 }); c.startRun();
  c.entities.length = 0; c.spawnTimer = 99;
  c.spawnEntity('bar', 1, -7);
  step(c, 0.02);
  c.slide();
  step(c, 0.9);
  check('slide_clears_overhead', c.hearts === 3, { hearts: c.hearts, slideT: c.slideT });
}

// 9) المظلة بتضرب إذا ما انزلقت (ولا قفزت)
{
  const c = new RunnerCore({ seed: 9 }); c.startRun();
  c.entities.length = 0; c.spawnTimer = 99;
  c.spawnEntity('bar', 1, -6);
  step(c, 0.8);
  check('overhead_hits_standing', c.hearts === 2, c.hearts);
  const c2 = new RunnerCore({ seed: 9 }); c2.startRun();
  c2.entities.length = 0; c2.spawnTimer = 99;
  c2.spawnEntity('bar', 1, -6);
  c2.jump();
  step(c2, 0.8);
  check('overhead_hits_jumping', c2.hearts <= 2, c2.hearts);
}

// 10) جمع سمسم وكعكة
{
  const c = new RunnerCore({ seed: 10 }); c.startRun();
  c.entities.length = 0; c.spawnTimer = 99;
  const s0 = c.save.sesame;
  c.spawnEntity('sesame', 1, -5);
  step(c, 0.6);
  check('collect_sesame', c.save.sesame === s0 + 1 && c.runSesame === 1, { s: c.save.sesame, r: c.runSesame });
  c.entities.length = 0;
  c.spawnEntity('kaak', 1, -5);
  step(c, 0.6);
  check('collect_kaak', c.runSesame === 1 + CFG.kaakSesame && c.runKaak === 1, { r: c.runSesame, k: c.runKaak });
  check('kaak_heals', c.hearts === 3);
}

// 11) مغناطيس
{
  const c = new RunnerCore({ seed: 11, save: { sesame: 100, upgrades: { magnet: 3, mult: 0, shield: 0 } } });
  c.startRun(); c.entities.length = 0; c.spawnTimer = 99;
  const s0 = c.save.sesame;
  c.spawnEntity('sesame', 0, -7); // مسار تاني
  step(c, 2.0);
  check('magnet_pulls', c.save.sesame > s0, { s0, s: c.save.sesame });
}

// 12) درع
{
  const c = new RunnerCore({ seed: 12, save: { sesame: 100, upgrades: { magnet: 0, mult: 0, shield: 2 } } });
  c.startRun(); c.entities.length = 0; c.spawnTimer = 99;
  check('shield_charges', c.shield === 2);
  c.spawnEntity('cart', 1, -5);
  step(c, 0.6);
  check('shield_absorbs', c.hearts === 3 && c.shield === 1, { h: c.hearts, sh: c.shield });
  step(c, 1.3);
  c.spawnEntity('cart', 1, -5);
  step(c, 0.6);
  check('shield_second_absorbs', c.hearts === 3 && c.shield === 0, { h: c.hearts, sh: c.shield });
  step(c, 1.3);
  c.spawnEntity('cart', 1, -5);
  step(c, 0.6);
  check('no_shield_left_takes_heart', c.hearts === 2, c.hearts);
}

// 13) موت + حفظ أفضل نتيجة + إعادة
{
  let saved = null;
  const c = new RunnerCore({ seed: 13, onSave: s => { saved = JSON.parse(JSON.stringify(s)); } });
  c.startRun(); c.entities.length = 0; c.spawnTimer = 99;
  for (let i = 0; i < 6 && c.mode === 'running'; i++) {
    step(c, 1.8);
    c.spawnEntity('cart', c.lane, -2.5);
    step(c, 0.5);
  }
  check('death', c.mode === 'over' && c.hearts === 0, { mode: c.mode, h: c.hearts });
  check('best_saved', c.save.best > 0 && saved && saved.best === c.save.best, { best: c.save.best });
  c.startRun();
  check('restart', c.mode === 'running' && c.hearts === 3 && c.score === 0 && c.entities.length === 0);
}

// 14) تطويرات
{
  const c = new RunnerCore({ seed: 14, save: { sesame: 500 } });
  check('buy_magnet', c.buyUpgrade('magnet') && c.save.upgrades.magnet === 1 && c.save.sesame === 480, c.save);
  check('buy_mult', c.buyUpgrade('mult') && c.mult === 1.25, c.mult);
  check('buy_shield', c.buyUpgrade('shield') && c.save.sesame === 500 - 20 - 30 - 60, c.save.sesame);
  check('buy_unknown', c.buyUpgrade('nope') === false);
  c.setSesame(0);
  check('cannot_buy_broke', c.buyUpgrade('magnet') === false && c.save.upgrades.magnet === 1);
  // max level
  c.setSesame(99999);
  for (let i = 0; i < 10; i++) c.buyUpgrade('shield');
  check('upgrade_max_cap', c.save.upgrades.shield === UPGRADES.shield.max, c.save.upgrades.shield);
}

// 15) سرعة تزيد
{
  const c = new RunnerCore({ seed: 15 }); c.startRun();
  c.entities.length = 0; c.spawnTimer = 99;
  step(c, 60);
  check('speed_increases', c.speed > 30 && c.speed <= CFG.maxSpeed, c.speed);
  check('score_grows', c.score > 800, c.score);
}

// 16) بوت 60 ثانية على 40 بذرة — لازم ينجو
{
  let survived = 0, died = 0; const stats = [];
  for (let seed = 100; seed < 140; seed++) {
    const c = new RunnerCore({ seed });
    c.startRun();
    step(c, 60, true);
    if (c.mode === 'running' && c.hearts > 0) survived++; else died++;
    stats.push({ seed, mode: c.mode, hearts: c.hearts, elapsed: +c.elapsed.toFixed(1), dist: Math.round(c.distance), score: Math.round(c.score), sesame: c.runSesame, speed: +c.speed.toFixed(1) });
  }
  check('bot_survives_60s_most_seeds', survived >= 37, { survived, died });
  const s = stats[0];
  check('bot_collects', stats.reduce((a, x) => a + x.sesame, 0) / stats.length > 20, stats.slice(0, 5));
  console.log('bot 60s:', JSON.stringify({ survived, died, sample: stats.filter(x => x.mode !== 'running').slice(0, 5), avgSesame: Math.round(stats.reduce((a, x) => a + x.sesame, 0) / stats.length), avgScore: Math.round(stats.reduce((a, x) => a + x.score, 0) / stats.length), avgDist: Math.round(stats.reduce((a, x) => a + x.dist, 0) / stats.length) }));
  if (died) console.log('died seeds:', JSON.stringify(stats.filter(x => x.mode !== 'running')));
}

// 17) بوت 120 ثانية (ضغط)
{
  let ok = 0;
  for (let seed = 200; seed < 210; seed++) {
    const c = new RunnerCore({ seed });
    c.startRun(); step(c, 120, true);
    if (c.mode === 'running') ok++;
  }
  check('bot_survives_120s_some', ok >= 6, ok);
}

// 19) جمع الجبنة (مكعب جبنة بيضا / شريحة جبنة / شرائح عشقوان / مثلثات جبنة) — الجبنة أساس الشوارع
{
  const c = new RunnerCore({ seed: 19 }); c.startRun();
  c.spawnTimer = 99;
  const s0 = c.save.sesame;
  for (const t of ['cheeseCube', 'cheeseSlice', 'akkawi', 'cheeseTri']) {
    c.entities.length = 0;
    const e = c.spawnEntity(t, 1, -5);
    check('cheese_spawn_' + t, !!e && e.cat === 'cheese' && e.type === t, e && { cat: e.cat, type: e.type });
    step(c, 0.6);
  }
  check('cheese_collect_all_four', c.runCheese === 4 && c.save.sesame === s0 + 8, { n: c.runCheese, s: c.save.sesame });
  // spawnRow: الجبنة أكثر من السمسم بكتير
  let cheeseFromRows = 0, sesameFromRows = 0, rowCheeseEnt = 0, rowSesameEnt = 0;
  for (let seed = 300; seed < 312; seed++) {
    const c2 = new RunnerCore({ seed });
    c2.startRun();
    step(c2, 25, true);
    cheeseFromRows += c2.runCheese;
    sesameFromRows += c2.runSesame;
  }
  for (let seed = 300; seed < 306; seed++) {
    const c3 = new RunnerCore({ seed });
    c3.startRun(); c3.spawnTimer = 99;
    for (let r = 0; r < 40; r++) { c3.spawnRow(); }
    for (const e of c3.entities) { if (e.cat === 'cheese') rowCheeseEnt++; else if (e.cat === 'sesame') rowSesameEnt++; }
  }
  check('rows_spawn_cheese', cheeseFromRows >= 20, { cheeseFromRows, sesameFromRows });
  check('rows_cheese_dominates', rowCheeseEnt > rowSesameEnt * 2, { rowCheeseEnt, rowSesameEnt });
}

// 18) ما في NaN
{
  const c = new RunnerCore({ seed: 18 }); c.startRun(); step(c, 60, true);
  check('no_nan', isFinite(c.x) && isFinite(c.y) && isFinite(c.score) && isFinite(c.speed) && isFinite(c.distance));
  check('lanes_valid', c.lane >= 0 && c.lane <= 2);
}

console.log('logic tests:', pass, 'pass', fail, 'fail');
if (fail) { console.log(fails.join('\n')); process.exit(1); }
