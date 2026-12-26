// عربة كعك على الكورنيش — منطق اللعبة (بلا DOM ولا three.js، قابل للاختبار في node)

export const RATE = 89500; // ل.ل لكل دولار (سعر الصرف المعروض)

export const ORDERS = {
  zaatar: { id: 'zaatar', name: 'كعك بالزعتر', short: 'زعتر', price: 100000 },
  labneh: { id: 'labneh', name: 'كعك باللبن', short: 'لبن', price: 130000 },
  cheese: { id: 'cheese', name: 'كعك بالجبنة', short: 'جبنة', price: 150000 },
  plain:  { id: 'plain',  name: 'كعك سادة',  short: 'سادة', price: 70000 },
};
export const ORDER_IDS = ['zaatar', 'labneh', 'cheese', 'plain'];

export const UPGRADES = {
  oven:   { id: 'oven',   name: 'فرن أسرع',   desc: 'نار أهدى ومنطقة ذهبية أوسع', cost: 500000 },
  sesame: { id: 'sesame', name: 'سمسم أحلى',  desc: 'الزبون يدفع بقشيش ٢٠٪', cost: 400000 },
  sign:   { id: 'sign',   name: 'لافتة',      desc: 'زبائن أكثر وصبر أطول', cost: 600000 },
  helper: { id: 'helper', name: 'عامل مساعد', desc: 'يحمّص الكعك عنك تلقائياً', cost: 900000 },
};
export const UPGRADE_IDS = ['oven', 'sesame', 'sign', 'helper'];

export const SLOTS = 5;
export const ZONE = { lo: 0.50, hi: 0.82 };
export const ZONE_OVEN = { lo: 0.40, hi: 0.90 };
export const BAKE_TIME = 2.6;
export const BAKE_TIME_OVEN = 2.0;
export const WRAP_TIME = 0.55;
export const BURN_CLEAR = 1.5;
export const STALE_CLEAR = 45;
export const MAX_WAITING = 3;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r3 = x => Math.round(x * 1000) / 1000;
const roundK = x => Math.round(x / 1000) * 1000;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class KaakGame {
  constructor(opts = {}) {
    this.seed = opts.seed == null ? ((Date.now() ^ ((Math.random() * 1e9) | 0)) >>> 0) : (opts.seed >>> 0);
    this.rand = mulberry32(this.seed);
    this.events = [];
    this.reset();
  }

  reset() {
    this.phase = 'menu';
    this.paused = false;
    this.time = 0;
    this.level = 0;
    this.money = 0;
    this.served = 0;
    this.burnt = 0;
    this.missed = 0;
    this.wrong = 0;
    this.tips = 0;
    this.satisfaction = 60;
    this.upgrades = { oven: false, sesame: false, sign: false, helper: false };
    this.kaaks = [];
    for (let i = 0; i < SLOTS; i++) this.kaaks.push(this._slot(i));
    this.customers = [];
    this.nextCid = 1;
    this.spawnTimer = 1.0;
    this.hold = false;
    this.autoHold = false;
    this.bakingSlot = -1;
    this.stats = { spawned: 0, served: 0, earned: 0, burnt: 0, missed: 0, wrong: 0, upgraded: 0, maxWaiting: 0 };
    this.events.length = 0;
  }

  _slot(i) { return { slot: i, state: 'empty', progress: 0, topping: null, pt: 0, age: 0, customer: 0, serveType: null, serveWrong: false, wrapX: 0 }; }

  start() {
    if (this.phase === 'menu') {
      this.phase = 'play';
      this.events.push({ t: 'start' });
    }
  }

  get zone() { return this.upgrades.oven ? ZONE_OVEN : ZONE; }
  get bakeTime() { return this.upgrades.oven ? BAKE_TIME_OVEN : BAKE_TIME; }

  _addSat(d) { this.satisfaction = clamp(this.satisfaction + d, 0, 100); }

  _pickOrder() {
    const r = this.rand();
    const w = this.level >= 3
      ? [['zaatar', 0.34], ['labneh', 0.25], ['cheese', 0.25], ['plain', 0.16]]
      : [['zaatar', 0.40], ['labneh', 0.24], ['cheese', 0.20], ['plain', 0.16]];
    let acc = 0;
    for (const [id, p] of w) { acc += p; if (r <= acc) return id; }
    return 'zaatar';
  }

  spawnCustomer(order, immediate) {
    const o = order && ORDERS[order] ? order : this._pickOrder();
    const patienceMax = Math.max(14, 26 - this.level * 1.2) * (this.upgrades.sign ? 1.45 : 1);
    const c = {
      id: this.nextCid++, order: o, patience: patienceMax, patienceMax,
      state: immediate ? 'waiting' : 'walking', walkT: immediate ? 1 : 0, walkDur: 2.2,
      leaveT: 0, paid: 0, dead: false, born: this.time,
    };
    this.customers.push(c);
    this.stats.spawned++;
    const act = this.customers.filter(x => x.state === 'walking' || x.state === 'waiting').length;
    if (act > this.stats.maxWaiting) this.stats.maxWaiting = act;
    this.events.push({ t: 'spawn', cid: c.id, order: o });
    return c;
  }

  debugSpawn(order, immediate = true) {
    const c = this.spawnCustomer(order, immediate !== false);
    return c.id;
  }

  update(dt) {
    if (this.phase !== 'play' || this.paused) return;
    dt = Math.min(Math.max(dt, 0), 0.06);
    if (dt <= 0) return;
    this.time += dt;
    const lv = Math.min(8, Math.floor(this.time / 40));
    if (lv !== this.level) { this.level = lv; this.events.push({ t: 'level', level: lv }); }

    // ---- spawning
    const activeCount = this.customers.filter(c => c.state === 'walking' || c.state === 'waiting' || c.state === 'served').length;
    if (activeCount < MAX_WAITING) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnCustomer();
        const interval = Math.max(2.6, 7.2 - this.level * 0.45) * (this.upgrades.sign ? 0.78 : 1);
        this.spawnTimer = interval * (0.8 + this.rand() * 0.5);
      }
    } else {
      this.spawnTimer = Math.max(this.spawnTimer, 1.0);
    }

    // ---- customers
    for (const c of this.customers) {
      if (c.state === 'walking') {
        c.walkT += dt / c.walkDur;
        if (c.walkT >= 1) { c.walkT = 1; c.state = 'waiting'; this.events.push({ t: 'arrive', cid: c.id }); }
      } else if (c.state === 'waiting') {
        c.patience -= dt;
        if (c.patience <= 0) {
          c.patience = 0; c.state = 'angry'; c.leaveT = 1.5;
          this.missed++; this.stats.missed++; this._addSat(-9);
          this.events.push({ t: 'timeout', cid: c.id });
        }
      } else if (c.state === 'happy' || c.state === 'angry') {
        c.leaveT -= dt;
        if (c.leaveT <= 0) c.dead = true;
      }
    }
    this.customers = this.customers.filter(c => !c.dead);

    // ---- helper auto-bake
    if (this.upgrades.helper && !this.hold && !this.autoHold) {
      const bakingNow = this.kaaks.some(k => k.state === 'baking');
      const ready = this.kaaks.some(k => k.state === 'golden' || k.state === 'topped' || k.state === 'wrapping');
      const waiting = this.customers.some(c => c.state === 'waiting');
      if (!bakingNow && !ready && waiting) {
        if (this._startBake()) this.autoHold = true;
      }
    }

    // ---- baking
    if (this.hold || this.autoHold) {
      let bk = this.kaaks.find(k => k.state === 'baking');
      if (!bk) { if (this._startBake()) bk = this.kaaks.find(k => k.state === 'baking'); }
      if (bk) {
        bk.progress += dt / this.bakeTime;
        const za = this.zone;
        if (bk.progress >= za.hi) {
          bk.progress = 1; bk.state = 'burnt'; bk.pt = 0; bk.age = 0;
          this.hold = false; this.autoHold = false;
          this.burnt++; this.stats.burnt++; this._addSat(-7);
          this.events.push({ t: 'burnt', slot: bk.slot });
        } else if (this.autoHold && bk.progress >= (za.lo + za.hi) / 2) {
          this.autoHold = false;
          this._finishBake(bk);
        }
      } else {
        this.hold = false; this.autoHold = false;
      }
    }

    // ---- slots timers
    for (const k of this.kaaks) {
      if (k.state === 'burnt') {
        k.pt += dt;
        if (k.pt >= BURN_CLEAR) {
          k.state = 'empty'; k.progress = 0; k.topping = null; k.age = 0;
          this.events.push({ t: 'cleared', slot: k.slot });
        }
      } else if (k.state === 'golden' || k.state === 'topped') {
        k.age += dt;
        if (k.age >= STALE_CLEAR) {
          k.state = 'empty'; k.progress = 0; k.topping = null; k.age = 0;
          this.events.push({ t: 'cleared', slot: k.slot });
        }
      } else if (k.state === 'wrapping') {
        k.pt += dt;
        if (k.pt >= WRAP_TIME) this._completeServe(k);
      }
    }
  }

  _startBake() {
    if (this.phase !== 'play' || this.paused) return false;
    let k = this.kaaks.filter(s => s.state === 'raw').sort((a, b) => b.progress - a.progress)[0];
    if (!k) k = this.kaaks.find(s => s.state === 'empty');
    if (!k) return false;
    k.state = 'baking';
    k.topping = null;
    k.age = 0;
    k.pt = 0;
    this.bakingSlot = k.slot;
    this.events.push({ t: 'bakeStart', slot: k.slot });
    return true;
  }

  bakeDown() {
    if (this.phase !== 'play' || this.paused) return false;
    if (this.hold) return true;
    this.hold = true;
    if (!this.kaaks.some(k => k.state === 'baking')) this._startBake();
    return this.hold;
  }

  bakeUp() {
    if (!this.hold) return false;
    this.hold = false;
    const k = this.kaaks.find(x => x.state === 'baking');
    if (!k) return false;
    this._finishBake(k);
    return true;
  }

  _finishBake(k) {
    const za = this.zone;
    if (k.progress >= za.lo && k.progress <= za.hi) {
      k.state = 'golden'; k.age = 0; k.pt = 0;
      this.events.push({ t: 'golden', slot: k.slot });
    } else if (k.progress > za.hi) {
      k.progress = 1; k.state = 'burnt'; k.pt = 0; k.age = 0;
      this.burnt++; this.stats.burnt++; this._addSat(-7);
      this.events.push({ t: 'burnt', slot: k.slot });
    } else {
      k.state = 'raw';
      this.events.push({ t: 'raw', slot: k.slot });
    }
  }

  applyTopping(id) {
    if (this.phase !== 'play' || this.paused) return { ok: false, msg: '' };
    if (!ORDERS[id] || id === 'plain') return { ok: false, msg: 'اختار زعتر أو لبن أو جبنة' };
    const g = this.kaaks.filter(k => k.state === 'golden').sort((a, b) => a.age - b.age)[0];
    if (!g) return { ok: false, msg: 'حمّص الكعك أولاً' };
    g.state = 'topped'; g.topping = id; g.age = 0;
    this.events.push({ t: 'topping', slot: g.slot, id });
    return { ok: true, slot: g.slot, id };
  }

  wrapServe() {
    if (this.phase !== 'play' || this.paused) return { ok: false, msg: '' };
    const cands = this.kaaks.filter(k => k.state === 'topped' || k.state === 'golden');
    if (!cands.length) return { ok: false, msg: 'ما في كعك جاهز — حمّص كعكة أول' };
    const waiting = this.customers.filter(c => c.state === 'waiting');
    if (!waiting.length) return { ok: false, msg: 'ما في زبون عالباب' };
    for (const c of waiting) {
      const k = cands.find(k => (k.topping || 'plain') === c.order);
      if (k) return this._startServe(k, c, false);
    }
    const k = cands.sort((a, b) => a.age - b.age)[0];
    return this._startServe(k, waiting[0], true);
  }

  _startServe(k, c, wrong) {
    k.state = 'wrapping'; k.pt = 0;
    k.customer = c.id;
    k.serveType = k.topping || 'plain';
    k.serveWrong = !!wrong;
    c.state = 'served';
    this.events.push({ t: 'wrap', slot: k.slot, cid: c.id, order: k.serveType, wrong: !!wrong });
    return { ok: true, slot: k.slot, cid: c.id, wrong: !!wrong };
  }

  _completeServe(k) {
    const cid = k.customer;
    const type = k.serveType;
    const wrong = k.serveWrong;
    k.state = 'empty'; k.progress = 0; k.topping = null; k.age = 0; k.pt = 0;
    k.customer = 0; k.serveType = null; k.serveWrong = false;
    const c = this.customers.find(x => x.id === cid);
    if (!c) return;
    if (wrong) {
      c.state = 'angry'; c.leaveT = 1.6; c.paid = 0;
      this.wrong++; this.stats.wrong++; this._addSat(-10);
      this.events.push({ t: 'wrong', cid: c.id, order: type, wanted: c.order });
      return;
    }
    const fast = c.patience / c.patienceMax > 0.45;
    const base = ORDERS[type].price;
    const amt = roundK(base * (1 + (fast ? 0.10 : 0) + (this.upgrades.sesame ? 0.20 : 0)));
    const tip = this.upgrades.sesame ? roundK(base * 0.20) : 0;
    this.money += amt;
    this.served++; this.stats.served++; this.stats.earned += amt; this.tips += tip;
    this._addSat(fast ? 8 : 5);
    c.state = 'happy'; c.leaveT = 1.7; c.paid = amt;
    this.events.push({ t: 'serve', cid: c.id, slot: k.slot, amount: amt, order: type, fast, tip });
  }

  discardSlot(slot) {
    const k = this.kaaks.find(x => x.slot === slot);
    if (!k || k.state === 'empty' || k.state === 'baking' || k.state === 'wrapping') return false;
    k.state = 'empty'; k.progress = 0; k.topping = null; k.age = 0; k.pt = 0;
    this.events.push({ t: 'cleared', slot });
    return true;
  }

  buyUpgrade(id) {
    const u = UPGRADES[id];
    if (!u) return { ok: false, msg: '' };
    if (this.phase !== 'play') return { ok: false, msg: '' };
    if (this.upgrades[id]) return { ok: false, msg: 'مُشترى من قبل' };
    if (this.money < u.cost) return { ok: false, msg: 'ما في مصاري كفاية' };
    this.money -= u.cost;
    this.upgrades[id] = true;
    this.stats.upgraded++;
    this.events.push({ t: 'upgrade', id });
    return { ok: true };
  }

  // ---- بوت للاختبار والإنتاج التلقائي (نفس واجهة اللاعب)
  botStep() {
    if (this.phase !== 'play' || this.paused) return;
    const za = this.zone;
    const mid = (za.lo + za.hi) / 2;
    const baking = this.kaaks.find(k => k.state === 'baking');
    if (baking) {
      if (baking.progress >= mid && this.hold) this.bakeUp();
      return;
    }
    const waiting = this.customers.filter(c => c.state === 'waiting');
    if (!waiting.length) return;
    const cands = this.kaaks.filter(k => k.state === 'topped' || k.state === 'golden');
    for (const c of waiting) {
      const k = cands.find(k => (k.topping || 'plain') === c.order);
      if (k) { this.wrapServe(); return; }
    }
    const golden = this.kaaks.filter(k => k.state === 'golden').sort((a, b) => a.age - b.age)[0];
    if (golden) {
      const c = waiting[0];
      if (c.order === 'plain') this.wrapServe();
      else this.applyTopping(c.order);
      return;
    }
    const nonEmpty = this.kaaks.filter(k => k.state !== 'empty');
    const hasEmpty = nonEmpty.length < SLOTS;
    if (!hasEmpty) {
      const victim = nonEmpty.filter(k => k.state === 'topped' || k.state === 'golden' || k.state === 'raw').sort((a, b) => b.age - a.age)[0];
      if (victim) this.discardSlot(victim.slot);
      return;
    }
    if (!this.hold) this.bakeDown();
  }

  botBuy() {
    if (this.phase !== 'play') return;
    for (const id of UPGRADE_IDS) {
      if (!this.upgrades[id] && this.money >= UPGRADES[id].cost) this.buyUpgrade(id);
    }
  }

  snapshot() {
    return {
      phase: this.phase, paused: this.paused, time: r3(this.time), level: this.level,
      money: this.money, usd: Math.round((this.money / RATE) * 100) / 100, satisfaction: this.satisfaction,
      served: this.served, burnt: this.burnt, missed: this.missed, wrong: this.wrong, tips: this.tips,
      upgrades: { ...this.upgrades }, hold: this.hold, autoHold: this.autoHold,
      zone: { ...this.zone }, bakeTime: this.bakeTime,
      kaaks: this.kaaks.map(k => ({ slot: k.slot, state: k.state, progress: r3(k.progress), topping: k.topping, age: r3(k.age) })),
      customers: this.customers.map(c => ({
        id: c.id, order: c.order, state: c.state,
        patience: Math.max(0, Math.round(c.patience * 10) / 10), patienceMax: Math.round(c.patienceMax * 10) / 10,
        walkT: r3(c.walkT), paid: c.paid,
      })),
      stats: { ...this.stats },
    };
  }
}
