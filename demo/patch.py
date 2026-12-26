#!/usr/bin/env python3
"""patch v10 — fix street test (openPage global) + street rig threshold key + landscape viewport for street"""
import io, sys

def rd(p):
    with io.open(p, 'r', encoding='utf-8') as f:
        return f.read()

def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f:
        f.write(s)

def rep(s, a, b, name, count=1):
    if a not in s:
        raise SystemExit('MISSING: ' + name)
    return s.replace(a, b, count)

# ---- demo/tools/demo_test.mjs ----
p = 'demo/tools/demo_test.mjs'
s = rd(p)

s = rep(s,
"""async function openPage(browser, url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.__demo && window.__demo.ready === true', { timeout: 240000 });
  return { page, errors };
}""",
"""async function openPage(browser, url, globalName = '__demo', vw = 390, vh = 844) {
  const page = await browser.newPage();
  await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.' + globalName + ' && window.' + globalName + '.ready === true', { timeout: 120000 });
  return { page, errors };
}""", 'openPage signature')

s = rep(s,
"""    const { page, errors } = await openPage(browser, `${BASE}street.html?g=low&bench=1`);""",
"""    const { page, errors } = await openPage(browser, `${BASE}street.html?g=low&bench=1`, '__street', 844, 390);""",
    'street bench openPage')

s = rep(s,
"""      const { page, errors } = await openPage(browser, `${BASE}street.html?g=medium&${q}`);""",
"""      const { page, errors } = await openPage(browser, `${BASE}street.html?g=medium&${q}`, '__street', 844, 390);""",
    'street shot openPage')

s = rep(s,
"""  viewport: '390x844 @2x (mobile)',""",
"""  viewport: '390x844 @2x (demo) / 844x390 @2x (street, landscape)',""",
    'viewport label')

wr(p, s)
print('demo_test.mjs ok')

# ---- demo/street.html ----
p = 'demo/street.html'
s = rd(p)
s = rep(s, 'res.thresholds.gunRotDriftDegMax', 'res.thresholds.gunRotDriftDeg', 'street thresholds key')
wr(p, s)
print('street.html ok')
