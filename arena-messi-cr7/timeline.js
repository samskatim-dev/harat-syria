// ARENA LIVE v2 — Messi × Ronaldo (silent / on-screen text). Timeline in seconds.
export const DUR = 64.0;

// line style: 0 = white, 1 = yellow
export const SHOTS = [
  { s: 0.0,  e: 3.8,  cam: 'messi',      lines: [['ميسي أعظم لاعب', 0], ['في التاريخ!', 1]], score: [0, 0] },
  { s: 3.8,  e: 6.4,  cam: 'ronaldo',    lines: [['لا يا حبيبي، رونالدو', 0], ['هو الأعظم!', 1]], score: [0, 0] },
  { s: 6.4,  e: 8.8,  cam: 'wide',       lines: [['٣٥ بطولة معنا!', 0]], score: [35, 0] },
  { s: 8.8,  e: 10.8, cam: 'left',       lines: [['أول بطولة له', 0], ['كانت عندنا!', 1]], score: [35, 1] },
  { s: 10.8, e: 12.8, cam: 'wide',       lines: [['٣ بطولات في باريس!', 0]], score: [38, 1] },
  { s: 12.8, e: 14.8, cam: 'wide',       lines: [['وعشر بطولات معنا!', 0]], score: [38, 9] },
  { s: 14.8, e: 16.8, cam: 'wide',       lines: [['وأربع في ميامي', 0], ['يا حبيبي!', 1]], score: [42, 11] },
  { s: 16.8, e: 18.8, cam: 'ronaldo',    lines: [['١٦ بطولة!', 0]], score: [42, 25] },
  { s: 18.8, e: 20.8, cam: 'right',      lines: [['منها أربع بطولات', 0], ['دوري أبطال أوروبا!', 1]], score: [42, 25] },
  { s: 20.8, e: 22.8, cam: 'wide',       lines: [['وخمس في إيطاليا!', 0]], score: [42, 32] },
  { s: 22.8, e: 24.8, cam: 'messi',      lines: [['واحدة منها كأس العالم!', 0]], score: [46, 32] },
  { s: 24.8, e: 26.8, cam: 'ronaldo',    lines: [['منها بطولة أمم أوروبا!', 0]], score: [47, 34] },
  { s: 26.8, e: 28.8, cam: 'wide',       lines: [['ثلاث بطولات زيادة', 0], ['وباقي ما خلص!', 1]], score: [47, 35] },
  { s: 28.8, e: 30.4, cam: 'ballsM',     lines: [['وثمان كرات ذهبية!', 0]], score: [47, 38] },
  { s: 30.4, e: 32.0, cam: 'ballsR',     lines: [['خمس كرات ذهبية!', 0]], score: [47, 38] },
  { s: 32.0, e: 33.6, cam: 'bootsM',     lines: [['وستة أحذية ذهبية!', 0]], score: [47, 38] },
  { s: 33.6, e: 35.2, cam: 'bootsR',     lines: [['وأربعة أحذية ذهبية!', 0]], score: [47, 38] },
  { s: 35.2, e: 37.6, cam: 'wide',       lines: [['وهذي هدية مني...', 0], ['قارب!', 1]], score: [47, 38] },
  { s: 37.6, e: 40.0, cam: 'boat',       lines: [['قارب؟ وش بي فيه؟', 0]], score: [47, 38] },
  { s: 40.0, e: 42.4, cam: 'water',      lines: [['أجل كيف يصير', 0], ['بحر البطولات؟', 1]], score: [47, 38] },
  { s: 42.4, e: 44.6, cam: 'messi',      lines: [['وأنت وش جبت أنت؟', 0]], score: [47, 38] },
  { s: 44.6, e: 48.4, cam: 'wide',       lines: [['يا ريال وين رحت؟', 0], ['ما أشوفك!', 1]], score: [47, 38] },
  { s: 48.4, e: 51.2, cam: 'wide',       lines: [['خلاص؛ خل الجمهور يحكم!', 0]], score: [47, 38] },
  { s: 51.2, e: 54.4, cam: 'crowd_rise', lines: [['تم! نادوا الجمهور!', 0]], score: [47, 38] },
  { s: 54.4, e: 57.2, cam: 'crowd',      lines: [['كلهم!', 0]], score: [47, 38] },
  { s: 57.2, e: 64.0, cam: 'end',        lines: [['صوّتك لمين؟', 0], ['ميسي أو رونالدو؟', 1]], sub: 'اكتب اختيارك في التعليقات', score: [47, 38] },
];

// golden ball / boot pops (each item appears one by one)
export const POPS = [
  { t: 28.90, n: 8, who: 'm', kind: 'ball' },
  { t: 30.50, n: 5, who: 'r', kind: 'ball' },
  { t: 32.10, n: 6, who: 'm', kind: 'boot' },
  { t: 33.70, n: 4, who: 'r', kind: 'boot' },
];
export const POP_GAP = 0.15;

export function shotIndexAt(t) {
  for (let i = SHOTS.length - 1; i >= 0; i--) if (t >= SHOTS[i].s) return i;
  return 0;
}

// score targets with the moment the change started and the previous value.
// FIX: never read ahead past t (v1 updated cur for the next shot before breaking,
// so the scoreboard showed the future total during the whole shot before it).
export function scoreInfo(t) {
  let cur = { m: 0, r: 0 };
  let prev = { m: 0, r: 0 };
  let at = 0;
  for (const sh of SHOTS) {
    if (!sh.score) continue;
    if (sh.s > t) break;
    if (sh.score[0] !== cur.m || sh.score[1] !== cur.r) {
      prev = { m: cur.m, r: cur.r };
      at = sh.s;
      cur = { m: sh.score[0], r: sh.score[1] };
    }
  }
  return { to: cur, from: prev, at };
}

// every score change (for trophy flights, sparks and SFX)
export function scoreEvents() {
  const evs = [];
  let pm = 0, pr = 0;
  for (const sh of SHOTS) {
    if (!sh.score) continue;
    if (sh.score[0] !== pm || sh.score[1] !== pr) {
      evs.push({ t: sh.s, from: { m: pm, r: pr }, to: { m: sh.score[0], r: sh.score[1] } });
      pm = sh.score[0]; pr = sh.score[1];
    }
  }
  return evs;
}

export function easeOutCubic(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
export function easeInOutCubic(x) { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
export function easeOutBack(x) { x = clamp(x, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }

export function popCounts(t) {
  const out = { m: { ball: 0, boot: 0 }, r: { ball: 0, boot: 0 } };
  for (const p of POPS) {
    const k = Math.floor(clamp((t - p.t) / POP_GAP + 1, 0, p.n));
    out[p.who][p.kind] += k;
  }
  return out;
}

export function popTimes() {
  const list = [];
  for (const p of POPS) for (let i = 0; i < p.n; i++) list.push({ t: p.t + i * POP_GAP, who: p.who, kind: p.kind });
  return list;
}

export function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
export function smoothstep(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
export function easeOut(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
