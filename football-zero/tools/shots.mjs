// football-zero: QA shots — runs inside GitHub Action (puppeteer-core + Chrome + SwiftShader)
// Adaptive: sample times come from the page's own timeline (timing.js / data.js), so the frames
// follow the real voice durations instead of the reference video's fixed windows.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = process.env.REPO_ROOT || process.cwd();
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = path.join(ROOT, 'football-zero', 'shots');
const REPORT = path.join(ROOT, 'football-zero', 'report.json');

function chromePath() {
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/google/chrome/chrome']) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome not found');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FALLBACK_TIMES = [
  [0.55, 'hook_slam'], [1.6, 'hook'], [2.7, 'hook_chips'], [4.3, 'hook_label'],
  [5.6, 'intro_25'], [7.5, 'intro_question'],
  [8.9, 'bayern_crest'], [10.9, 'bayern_count'],
  [12.3, 'juve_crest'], [14.6, 'juve_count'], [16.8, 'juve_ex'], [19.3, 'juve_ex2'],
  [21.6, 'liv_crest'], [24.3, 'liv_count'], [26.9, 'liv_mid'],
  [29.3, 'utd_crest'], [31.6, 'utd_count'], [34.2, 'utd_mid'],
  [37.4, 'barca_crest'], [39.1, 'barca_count'], [40.9, 'barca_mid'],
  [43.7, 'rm_crest'], [45.7, 'rm_count'], [47.6, 'rm_remove'], [48.2, 'rm_tie'], [48.85, 'rm_back'],
  [50.5, 'outro'], [51.8, 'outro_follow']
];

const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=4096']
});

const report = { when: new Date().toISOString(), browser: await browser.version(), frames: [], errors: [], diag: null };
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) { if (/\.(jpg|png)$/i.test(f)) try { fs.unlinkSync(path.join(OUT, f)); } catch (e) { } }

const page = await browser.newPage();
await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 400)));
const t0 = Date.now();
try {
  await page.goto(BASE + '/football-zero/index.html', { waitUntil: 'load', timeout: 240000 });
  await page.waitForFunction('window.__ready === true', { timeout: 120000 });
} catch (e) { report.bootError = String(e && e.message || e).slice(0, 400); }
report.bootMs = Date.now() - t0;

// let the <audio> element report its real duration before we read the diag
try {
  await page.waitForFunction(() => {
    const a = document.getElementById('au');
    return a && a.readyState >= 1 && isFinite(a.duration) && a.duration > 0;
  }, { timeout: 20000 });
} catch (e) { report.audioWaitError = String(e && e.message || e).slice(0, 200); }

try { report.diag = await page.evaluate(() => window.__diag && window.__diag()); } catch (e) { report.diagError = String(e); }

// ---- timeline / caption checks (voice not cut, word-by-word timing inside its line) ----
try {
  report.checks = await page.evaluate(() => {
    const out = {};
    try {
      const T = window.FZ_TIMING || null, W = window.FZ_WORDS || null;
      const L = (window.FZ && window.FZ.lines) || [];
      const TL = (T && T.lines) || L.map(l => ({ t0: l.t0, t1: l.t1 }));
      out.timingSource = (T && T.lines) ? 'timing.js' : 'data.js';
      out.duration = (T && T.duration) || (window.FZ && window.FZ.duration) || null;
      out.lines = L.length; out.timingLines = TL.length;
      out.wordsLines = W ? W.filter(x => x && x.length).length : 0;
      out.wordsTotal = W ? W.reduce((a, x) => a + (x ? x.length : 0), 0) : 0;
      out.minGap = 99; out.overlaps = []; out.missingTiming = [];
      for (let i = 0; i < TL.length; i++) {
        if (!TL[i]) { out.missingTiming.push(i); continue; }
        if (i > 0) {
          const g = +(TL[i].t0 - TL[i - 1].t1).toFixed(3);
          if (g < out.minGap) out.minGap = g;
          if (g < -0.01) out.overlaps.push({ line: i, overlap: g });
        }
      }
      out.outOfSpan = []; out.wordCountMismatch = []; out.wordTimeOrder = [];
      if (W) for (let i = 0; i < W.length && i < L.length; i++) {
        const ws = W[i] || [], ln = L[i], tl = TL[i] || ln;
        if (!ws.length) continue;
        const toks = String(ln.text || '').trim().split(/\s+/).filter(Boolean).length;
        if (Math.abs(ws.length - toks) > Math.max(2, Math.round(toks * 0.34))) out.wordCountMismatch.push({ line: i, tokens: toks, words: ws.length });
        for (let k = 0; k < ws.length; k++) {
          const w = ws[k];
          if (w.t < tl.t0 - 0.35 || w.t > tl.t1 + 0.25) { out.outOfSpan.push({ line: i, word: w.w, t: w.t, t0: tl.t0, t1: tl.t1 }); break; }
          if (k > 0 && w.t + 0.001 < ws[k - 1].t) { out.wordTimeOrder.push({ line: i, k }); break; }
        }
      }
      const d = document.getElementById('au');
      out.audioDuration = d && isFinite(d.duration) ? +d.duration.toFixed(2) : null;
      out.audioVsTiming = (out.audioDuration != null && out.duration != null) ? +(out.duration - out.audioDuration).toFixed(2) : null;
      const srcv = d ? d.src : '';
      out.audioSrc = srcv ? srcv.split('/').pop() : null;
    } catch (e) { out.error = String(e && e.message || e); }
    return out;
  });
} catch (e) { report.checksError = String(e && e.message || e); }

// ---- adaptive sample plan from the page timeline ----
let TIMES = null;
try {
  TIMES = await page.evaluate((fallback) => {
    try {
      const T = window.FZ_TIMING || null;
      const D = (T && T.duration) || (window.FZ && window.FZ.duration) || 52.23;
      const L = window.LINES || (window.FZ && window.FZ.lines) || [];
      const C = window.CLUBS || [];
      const RM = window.RM_T || null;
      const out = [];
      const add = (t, name) => { if (isFinite(t)) out.push([+Math.max(0.05, Math.min(D - 0.15, t)).toFixed(2), name]); };
      add(0.55, 'hook_slam'); add(Math.min(1.6, L[1].t0 - 0.1), 'hook');
      add(L[1].t0 + 0.35, 'hook_chips'); add(L[2].t0 + 0.3, 'hook_label');
      add(L[3].t0 + 0.35, 'intro_25'); add(L[3].t0 + (L[3].t1 - L[3].t0) * 0.62, 'intro_question');
      const pre = { bayern: 'bayern', juve: 'juve', liverpool: 'liv', manutd: 'utd', barca: 'barca', realmadrid: 'rm' };
      for (const c of C) {
        const n = pre[c.id] || c.id;
        add(c.t0 + 0.5, n + '_crest');
        add(c._ct + c._cd + 0.3, n + '_count');
        const mid = ((c._ct + c._cd) + Math.min(c.t1, c._ct + c._cd + 3.2)) / 2 + 0.2;
        add(mid, n + '_mid');
        if (c.lineEnd > c.lineStart && L[c.lineEnd]) add((L[c.lineEnd].t0 + L[c.lineEnd].t1) / 2, n + '_ex');
      }
      if (RM && isFinite(RM.kan)) { add(RM.kan - 0.25, 'rm_remove'); add(RM.kan + 0.22, 'rm_tie'); add(RM.kan + 0.95, 'rm_back'); }
      if (L[15]) add(L[15].t0 + 0.45, 'outro');
      add(D - 0.45, 'outro_follow');
      return out.length ? out : fallback;
    } catch (e) { return fallback; }
  }, FALLBACK_TIMES);
} catch (e) { report.planError = String(e && e.message || e); TIMES = FALLBACK_TIMES; }
if (!Array.isArray(TIMES) || !TIMES.length) TIMES = FALLBACK_TIMES;
report.plan = TIMES.map(([t, n]) => ({ t, name: n }));

async function grab(t) {
  const res = await page.evaluate((tt) => {
    try { window.__seek(tt); return { ok: true, data: document.getElementById('c').toDataURL('image/jpeg', 0.86) }; }
    catch (e) { return { ok: false, err: String(e && e.stack || e) }; }
  }, t);
  if (!res.ok) throw new Error(res.err);
  return Buffer.from(res.data.split(',')[1], 'base64');
}

for (const [t, name] of TIMES) {
  try {
    const buf = await grab(t);
    fs.writeFileSync(path.join(OUT, 'mg_' + name + '.jpg'), buf);
    let probe = null;
    try { probe = await page.evaluate((tt) => window.__probe(tt), t); } catch (e) { }
    report.frames.push({ t, name, bytes: buf.length, probe });
  } catch (e) { report.frames.push({ t, name, error: String(e && e.message || e) }); }
}

// contact sheets
try {
  const imgs = TIMES.map(([t, n]) => 'mg_' + n + '.jpg').filter(f => fs.existsSync(path.join(OUT, f)));
  const per = 12; const chunks = [];
  for (let i = 0; i < imgs.length; i += per) chunks.push(imgs.slice(i, i + per));
  for (let ci = 0; ci < chunks.length; ci++) {
    const cells = chunks[ci].map(f => `<div style="width:270px;height:480px;position:relative"><img src="data:image/jpeg;base64,${fs.readFileSync(path.join(OUT, f)).toString('base64')}" style="width:270px;height:480px"><div style="position:absolute;left:4px;top:4px;background:#000;color:#ff0;font:14px Arial;padding:2px 6px">${f.replace('mg_', '').replace('.jpg', '')}</div></div>`).join('');
    await page.setViewport({ width: 1080, height: 480 * Math.ceil(chunks[ci].length / 4), deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:#111;display:flex;flex-wrap:wrap">${cells}</body></html>`, { waitUntil: 'load' });
    await sleep(200);
    await page.screenshot({ path: path.join(OUT, 'sheet_' + (ci + 1) + '.jpg'), type: 'jpeg', quality: 84 });
  }
} catch (e) { report.sheetError = String(e && e.message || e); }

try { report.errors = await page.evaluate(() => (window.__ERR || []).slice(0, 20)); } catch (e) { report.errors = []; }
report.consoleErrors = errors.slice(0, 25);
await page.close();
await browser.close();
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log('done', report.frames.length, 'errors', report.errors.length, report.consoleErrors.length);
