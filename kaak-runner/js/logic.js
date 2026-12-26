/* كعك رانر — منطق اللعبة الصافي (بلا three.js) — يشتغل بالبَراوزر وnode */
(function (global) {
  'use strict';

  const SAVE_KEY = 'kaak_runner_v1';
  const LANES = [-2.2, 0, 2.2];
  const MAX_LANE = 2;

  const CFG = {
    baseSpeed: 13,
    maxSpeed: 34,
    accel: 0.30,
    gravity: -26,
    jumpV: 8.8,
    slideTime: 0.72,
    slideHeight: 0.5,
    playerHalfW: 0.42,
    playerDepthHalf: 0.36,
    playerHeight: 1.05,
    spawnZ: -70,
    despawnZ: 13,
    maxHearts: 3,
    invulnTime: 1.6,
    sesameScore: 5,
    kaakScore: 60,
    kaakSesame: 10,
    cheeseSesame: 2,
    cheeseScore: 12,
    magnetBase: 1.4,
    magnetPerLevel: 0.95,
    multStep: 0.25,
  };

  // أنواع العوائق: tall = لازم تغيّر مسار · low = اقفز فوقها · overhead = انزلاق تحتها
  const OBSTACLES = {
    cart:      { kind: 'tall',     w: 1.55, h: 1.55, d: 1.65, bottom: 0 },
    container: { kind: 'tall',     w: 1.75, h: 2.0,  d: 2.4,  bottom: 0 },
    palm:      { kind: 'tall',     w: 1.65, h: 2.2,  d: 1.4,  bottom: 0 },
    barrier:   { kind: 'low',      w: 1.8,  h: 0.75, d: 0.8,  bottom: 0 },
    chair:     { kind: 'low',      w: 1.15, h: 0.55, d: 0.85, bottom: 0 },
    wall:      { kind: 'low',      w: 6.4,  h: 0.8,  d: 0.9,  bottom: 0 },
    bar:       { kind: 'overhead', w: 6.4,  h: 2.1,  d: 0.8,  bottom: 0.9 },
  };
  const FULL_WIDTH = { wall: true, bar: true };
  const CHEESE_TYPES = { cheeseCube: true, cheeseSlice: true, akkawi: true, cheeseTri: true };
  const CHEESES = ['cheeseCube', 'cheeseSlice', 'akkawi', 'cheeseTri'];

  const UPGRADES = {
    magnet: { name: 'مغناطيس', desc: 'يجذب السمسم من بعيد', max: 5, costs: [20, 45, 80, 130, 200] },
    mult:   { name: 'مضاعف',   desc: 'نقاط أكثر على كل متر', max: 5, costs: [30, 65, 110, 170, 250] },
    shield: { name: 'درع',     desc: 'يصد ضربة وحدة بكل جولة', max: 3, costs: [60, 140, 260] },
  };

  function defaultSave() {
    return { best: 0, sesame: 0, upgrades: { magnet: 0, mult: 0, shield: 0 }, sound: true, runs: 0 };
  }
  function normalizeSave(s) {
    const out = defaultSave();
    if (!s || typeof s !== 'object') return out;
    out.best = Math.max(0, Math.floor(+s.best || 0));
    out.sesame = Math.max(0, Math.floor(+s.sesame || 0));
    out.runs = Math.max(0, Math.floor(+s.runs || 0));
    out.sound = s.sound !== false;
    const u = s.upgrades || {};
    for (const k of Object.keys(UPGRADES)) {
      const v = Math.floor(+u[k] || 0);
      out.upgrades[k] = Math.max(0, Math.min(UPGRADES[k].max, isFinite(v) ? v : 0));
    }
    return out;
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;

  class RunnerCore {
    constructor(opts) {
      opts = opts || {};
      this.seed = opts.seed !== undefined ? (opts.seed >>> 0) : ((Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0);
      this.rng = mulberry32(this.seed);
      this.save = normalizeSave(opts.save);
      this.onSave = opts.onSave || null;
      this.events = [];
      this.resetRunState();
      this.mode = 'menu'; // menu | running | over
      this.paused = false;
    }

    resetRunState() {
      this.elapsed = 0;
      this.distance = 0;
      this.score = 0;
      this.runSesame = 0;
      this.runKaak = 0;
      this.runCheese = 0;
      this.speed = CFG.baseSpeed;
      this.maxSpeed = CFG.baseSpeed;
      this.hearts = CFG.maxHearts;
      this.shield = 0;
      this.lane = 1;
      this.x = 0;
      this.y = 0;
      this.vy = 0;
      this.onGround = true;
      this.slideT = 0;
      this.diveSlide = false;
      this.invuln = 0;
      this.entities = [];
      this.nextId = 1;
      this.spawnTimer = 0.9;
      this.rowsSpawned = 0;
      this.lastPattern = '';
      this.hits = 0;
      this.kills = 0;
      this.newBest = false;
      this.recentPatterns = [];
      this.refreshStats();
    }

    refreshStats() {
      const u = this.save.upgrades;
      this.mult = 1 + u.mult * CFG.multStep;
      this.magnetR = u.magnet > 0 ? CFG.magnetBase + u.magnet * CFG.magnetPerLevel : 0;
    }

    emit(ev) { this.events.push(ev); }
    drainEvents() { const e = this.events; this.events = []; return e; }

    persist() {
      if (this.onSave) { try { this.onSave(this.save); } catch (e) {} }
    }

    startRun() {
      this.resetRunState();
      this.shield = this.save.upgrades.shield;
      this.speed = CFG.baseSpeed;
      this.mode = 'running';
      this.emit({ type: 'start' });
    }

    toMenu() {
      this.resetRunState();
      this.mode = 'menu';
      this.emit({ type: 'menu' });
    }

    gameOver() {
      if (this.mode !== 'running') return;
      this.mode = 'over';
      this.paused = false;
      const sc = Math.floor(this.score);
      this.newBest = sc > this.save.best;
      if (this.newBest) this.save.best = sc;
      this.save.runs++;
      this.persist();
      this.emit({ type: 'gameover', score: sc, newBest: this.newBest });
    }

    buyUpgrade(id) {
      const u = UPGRADES[id];
      if (!u) return false;
      const lvl = this.save.upgrades[id];
      if (lvl >= u.max) return false;
      const cost = u.costs[lvl];
      if (this.save.sesame < cost) return false;
      this.save.sesame -= cost;
      this.save.upgrades[id] = lvl + 1;
      this.persist();
      this.refreshStats();
      if (this.mode === 'running') {
        if (id === 'shield') this.shield += 1;
        if (id === 'magnet') this.emit({ type: 'magnetUp' });
      }
      this.emit({ type: 'upgrade', id: id, level: lvl + 1, cost: cost });
      return true;
    }

    setSesame(n) {
      this.save.sesame = Math.max(0, Math.floor(+n || 0));
      this.persist();
      this.emit({ type: 'save' });
    }
    setSound(on) {
      this.save.sound = !!on;
      this.persist();
    }

    // ---------------- input
    moveLane(dir) {
      if (this.mode !== 'running' || !dir) return false;
      const n = clamp(this.lane + (dir > 0 ? 1 : -1), 0, MAX_LANE);
      if (n === this.lane) return false;
      this.lane = n;
      this.emit({ type: 'swipe', dir: dir > 0 ? 1 : -1 });
      return true;
    }
    jump() {
      if (this.mode !== 'running') return false;
      if (!this.onGround) return false;
      this.vy = CFG.jumpV;
      this.onGround = false;
      this.slideT = 0;
      this.emit({ type: 'jump' });
      return true;
    }
    slide() {
      if (this.mode !== 'running') return false;
      if (this.onGround) {
        this.slideT = CFG.slideTime;
        this.emit({ type: 'slide' });
      } else {
        // dive down + slide on landing
        this.vy = Math.min(this.vy, -17);
        this.diveSlide = true;
        this.emit({ type: 'dive' });
      }
      return true;
    }

    // ---------------- entities
    _addObstacle(type, lane, z) {
      const def = OBSTACLES[type];
      if (!def) return null;
      const full = !!FULL_WIDTH[type];
      const l = clamp(lane | 0, 0, MAX_LANE);
      const e = {
        id: this.nextId++, cat: 'obstacle', type: type, x: full ? 0 : LANES[l], z: z,
        w: def.w, h: def.h, d: def.d, kind: def.kind, bottom: def.bottom, lane: l,
        hit: false, dead: false,
      };
      this.entities.push(e);
      return e;
    }
    _addPickup(type, lane, z) {
      const l = clamp(lane | 0, 0, MAX_LANE);
      const cat = (type === 'sesame' || type === 'kaak') ? type : (CHEESE_TYPES[type] ? 'cheese' : 'sesame');
      const e = {
        id: this.nextId++, cat: cat, type: type, x: LANES[l], z: z,
        w: 0.5, h: 0.5, d: 0.5, kind: 'pickup', bottom: 0, lane: l,
        dead: false, collected: false, ph: this.rng() * 6.28,
      };
      this.entities.push(e);
      return e;
    }
    // API للاختبار
    spawnEntity(type, lane, z) {
      if (OBSTACLES[type]) return this._addObstacle(type, lane, z);
      if (type === 'sesame' || type === 'kaak' || CHEESE_TYPES[type]) return this._addPickup(type, lane, z);
      return null;
    }
    _coinType(r) {
      // الجبنة هي الأساس بالشوارع — السمسم نادر
      if (r() < 0.12) return 'sesame';
      return CHEESES[(r() * CHEESES.length) | 0];
    }

    rowInterval() {
      return Math.max(0.62, 1.28 - this.elapsed * 0.0065);
    }

    spawnRow() {
      const r = this.rng;
      const t = this.elapsed;
      const z0 = CFG.spawnZ;
      let pattern;
      const prev = this.recentPatterns.slice(-2);
      const pick = arr => arr[(r() * arr.length) | 0];

      const fullChance = t > 5 ? 0.24 : 0;
      const doubleChance = t > 8 ? 0.26 : 0;
      const roll = r();
      if (roll < fullChance) {
        pattern = r() < 0.55 ? 'wall' : 'bar';
      } else if (roll < fullChance + doubleChance) {
        pattern = 'double';
      } else if (roll < fullChance + doubleChance + 0.14) {
        pattern = 'kaak';
      } else if (roll < fullChance + doubleChance + 0.14 + 0.30) {
        pattern = 'coins';
      } else {
        pattern = 'single';
      }
      // ما نكرر نفس النمط الصعب مرتين ورا بعض
      if ((pattern === 'wall' || pattern === 'bar') && (prev.includes('wall') || prev.includes('bar'))) {
        pattern = 'single';
      }
      if (pattern === 'kaak' && prev.includes('kaak')) pattern = 'coins';

      const tallTypes = ['cart', 'container', 'palm'];
      const lowTypes = ['barrier', 'chair'];
      this.recentPatterns.push(pattern);
      if (this.recentPatterns.length > 4) this.recentPatterns.shift();
      this.lastPattern = pattern;
      this.rowsSpawned++;

      if (pattern === 'single') {
        const lane = (r() * 3) | 0;
        const type = r() < 0.55 ? pick(tallTypes) : pick(lowTypes);
        this._addObstacle(type, lane, z0);
        if (type === 'barrier' || type === 'chair') {
          // قوس سمسم/جبنة فوق العائق
          if (r() < 0.75) {
            const ct = this._coinType(r);
            for (let i = -2; i <= 2; i++) this._addPickup(ct, lane, z0 - i * 2.1);
          }
        } else if (r() < 0.4) {
          // سمسم/جبنة بمسار تاني
          const other = (lane + 1 + ((r() * 2) | 0)) % 3;
          const ct = this._coinType(r);
          for (let i = 0; i < 5; i++) this._addPickup(ct, other, z0 - 2 - i * 2.2);
        }
      } else if (pattern === 'double') {
        const free = (r() * 3) | 0;
        for (let l = 0; l < 3; l++) {
          if (l === free) continue;
          this._addObstacle(pick(tallTypes), l, z0);
        }
        const ct = this._coinType(r);
        for (let i = 0; i < 5; i++) this._addPickup(ct, free, z0 - 4 - i * 2.2);
      } else if (pattern === 'wall') {
        this._addObstacle('wall', 1, z0);
        const lane = (r() * 3) | 0;
        const ct = this._coinType(r);
        for (let i = -2; i <= 2; i++) this._addPickup(ct, lane, z0 - i * 2.0);
      } else if (pattern === 'bar') {
        this._addObstacle('bar', 1, z0);
        const lane = (r() * 3) | 0;
        const ct = this._coinType(r);
        for (let i = -1; i <= 3; i++) this._addPickup(ct, lane, z0 - 2 - i * 1.9);
      } else if (pattern === 'coins') {
        const lane = (r() * 3) | 0;
        const n = 6 + ((r() * 3) | 0);
        const ct = this._coinType(r);
        for (let i = 0; i < n; i++) this._addPickup(ct, lane, z0 - i * 2.2);
      } else if (pattern === 'kaak') {
        const lane = (r() * 3) | 0;
        this._addPickup('kaak', lane, z0);
        // عائق خفيف بعيد شوي
        if (r() < 0.4) this._addObstacle(pick(lowTypes), (lane + 1) % 3, z0 - 12);
      }
    }

    hit(byType) {
      if (this.mode !== 'running' || this.invuln > 0) return;
      if (this.shield > 0) {
        this.shield--;
        this.invuln = 1.1;
        this.emit({ type: 'shieldBreak', x: this.x, by: byType });
        return;
      }
      this.hearts--;
      this.hits++;
      this.invuln = CFG.invulnTime;
      this.emit({ type: 'hit', hearts: this.hearts, x: this.x, by: byType });
      if (this.hearts <= 0) {
        this.hearts = 0;
        this.gameOver();
      }
    }

    collect(e) {
      if (e.cat === 'sesame') {
        e.collected = true;
        this.save.sesame++;
        this.runSesame++;
        this.score += CFG.sesameScore * this.mult;
        this.emit({ type: 'sesame', x: e.x, z: e.z });
      } else if (e.cat === 'cheese') {
        e.collected = true;
        this.save.sesame += CFG.cheeseSesame;
        this.runSesame += CFG.cheeseSesame;
        this.runCheese++;
        this.score += CFG.cheeseScore * this.mult;
        this.emit({ type: 'cheese', kind: e.type, x: e.x, z: e.z });
      } else if (e.cat === 'kaak') {
        e.collected = true;
        this.save.sesame += CFG.kaakSesame;
        this.runSesame += CFG.kaakSesame;
        this.runKaak++;
        this.score += CFG.kaakScore * this.mult;
        let healed = false;
        if (this.hearts < CFG.maxHearts) { this.hearts++; healed = true; }
        this.emit({ type: 'kaak', x: e.x, z: e.z, healed: healed });
      }
    }

    update(dt) {
      if (this.mode !== 'running') return;
      if (!(dt > 0)) return;
      if (dt > 0.05) dt = 0.05;

      this.elapsed += dt;
      this.speed = Math.min(CFG.maxSpeed, CFG.baseSpeed + this.elapsed * CFG.accel);
      if (this.speed > this.maxSpeed) this.maxSpeed = this.speed;
      const ds = this.speed * dt;
      this.distance += ds;
      this.score += ds * this.mult;

      if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
      if (this.slideT > 0) {
        this.slideT -= dt;
        if (this.slideT <= 0) { this.slideT = 0; }
      }

      if (!this.onGround) {
        this.vy += CFG.gravity * dt;
        this.y += this.vy * dt;
        if (this.y <= 0) {
          this.y = 0; this.vy = 0; this.onGround = true;
          if (this.diveSlide) {
            this.diveSlide = false;
            this.slideT = CFG.slideTime;
            this.emit({ type: 'slide' });
          }
          this.emit({ type: 'land' });
        }
      }

      // x يلحق بالمسار بسلاسة (للرسم + التصادم)
      const tx = LANES[this.lane];
      const k = Math.min(1, dt * 16);
      this.x = lerp(this.x, tx, k);
      if (Math.abs(tx - this.x) < 0.004) this.x = tx;

      // توليد صفوف
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnRow();
        this.spawnTimer = this.rowInterval();
      }

      // حركة العوائق والجمع
      const px = this.x, py = this.y;
      const sliding = this.slideT > 0;
      const ph = sliding ? CFG.slideHeight : CFG.playerHeight;
      const pd = CFG.playerDepthHalf;
      const pw = CFG.playerHalfW;
      const magnetR = this.magnetR;

      for (let i = 0; i < this.entities.length; i++) {
        const e = this.entities[i];
        if (e.dead || e.collected) continue;
        e.z += ds;
        if (e.z > CFG.despawnZ) { e.dead = true; continue; }

        const dx = Math.abs(e.x - px);
        const dz = Math.abs(e.z);

        if (e.cat === 'sesame' || e.cat === 'cheese' || e.cat === 'kaak') {
          // مغناطيس
          if (magnetR > 0 && e.z < 14 && e.z > -magnetR - 2) {
            const dist = Math.hypot(e.x - px, e.z);
            if (dist < magnetR && dist > 0.01) {
              const pull = Math.min(1, dt * (e.cat === 'kaak' ? 4 : 7));
              e.x = lerp(e.x, px, pull);
              e.z = lerp(e.z, 0, pull * 0.85);
            }
          }
          if (dz < 0.95 && dx < 0.85) this.collect(e);
        } else if (e.cat === 'obstacle') {
          if (e.hit) continue;
          if (dz < e.d * 0.5 + pd && dx < e.w * 0.5 + pw * 0.9) {
            let collide = false;
            if (e.kind === 'low') {
              collide = py < e.h - 0.02;
            } else if (e.kind === 'overhead') {
              collide = (py + ph) > e.bottom + 0.02;
            } else {
              collide = true;
            }
            if (collide) {
              e.hit = true;
              this.hit(e.type);
              if (this.mode !== 'running') break;
            }
          }
        }
      }

      // تنظيف
      if (this.entities.length > 0) {
        let n = 0;
        for (let i = 0; i < this.entities.length; i++) {
          const e = this.entities[i];
          if (e.dead || e.collected) continue;
          this.entities[n++] = e;
        }
        this.entities.length = n;
      }
    }

    // بوت بسيط للاختبار الآلي: نفس واجهة اللاعب
    botStep() {
      if (this.mode !== 'running') return;
      const sp = this.speed;
      const obs = [];
      const zMin = -Math.max(26, sp + 8);
      for (const e of this.entities) {
        if (e.cat === 'obstacle' && !e.dead && e.z > zMin && e.z < 3) obs.push(e);
      }
      const affectLane = (e, l) => Math.abs(e.x - LANES[l]) < e.w * 0.5 + 0.56;
      const laneClear = (l) => {
        let d = 99;
        for (const e of obs) {
          if (!affectLane(e, l)) continue;
          if (e.z > e.d * 0.5 + 0.6) continue;
          const ttc = Math.max(0, -e.z / sp);
          if (ttc < d) d = ttc;
        }
        return d;
      };
      let cur = null;
      for (const e of obs) {
        if (!affectLane(e, this.lane)) continue;
        if (e.z > e.d * 0.5 + 0.55) continue;
        if (!cur || e.z > cur.z) cur = e;
      }
      if (cur) {
        const th = Math.max(0, -cur.z / sp);
        if (cur.kind === 'overhead') {
          if (this.onGround && this.slideT < 0.05 && th < 0.28) { this.slide(); return; }
        } else if (cur.kind === 'low') {
          if (this.onGround && cur.z > -sp * 0.38 - 0.6 && cur.z < 0.9) { this.jump(); return; }
          if (th > 0.42) {
            // لسا بدري — بس ممكن نبدل مسار لجمع سمسم
          } else if (this.onGround && th < 0.12) {
            // متأخر للقفز: بدّل مسار إذا في مجال
            const cl = laneClear(this.lane);
            let bestL = this.lane, bestD = cl;
            for (const l of [0, 1, 2]) {
              if (l === this.lane) continue;
              const d = laneClear(l);
              if (d > bestD + 0.15) { bestD = d; bestL = l; }
            }
            if (bestL !== this.lane && bestD > Math.min(1.0, th + 0.4)) { this.moveLane(bestL - this.lane); return; }
          }
        } else if (cur.kind === 'tall') {
          if (th < 1.05) {
            const cl = laneClear(this.lane);
            let bestL = this.lane, bestD = cl;
            for (const l of [0, 1, 2]) {
              if (l === this.lane) continue;
              const d = laneClear(l);
              if (d > bestD + 0.05) { bestD = d; bestL = l; }
            }
            const need = Math.min(0.95, th + 0.35);
            if (bestL !== this.lane && bestD > need && bestD > cl + 0.05) { this.moveLane(bestL - this.lane); return; }
          }
        }
      }
      // جمع السمسم إذا المسار التاني آمن
      if (this.onGround && this.slideT <= 0 && (!cur || (cur.kind === 'low' && -cur.z / sp > 0.45))) {
        let best = null;
        for (const e of this.entities) {
          if (e.cat === 'obstacle' || e.z < -14 || e.z > -1.5) continue;
          if (Math.abs(e.x - this.x) > 0.6 && (!best || e.z > best.z)) best = e;
        }
        if (best) {
          const tl = best.x < LANES[1] - 0.5 ? 0 : best.x > LANES[1] + 0.5 ? 2 : 1;
          if (tl !== this.lane && laneClear(tl) > 0.95) this.moveLane(tl - this.lane);
        }
      }
    }
  }

  const api = {
    SAVE_KEY, LANES, CFG, OBSTACLES, UPGRADES, CHEESE_TYPES, RunnerCore,
    defaultSave, normalizeSave, mulberry32,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.KaakRunnerLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
