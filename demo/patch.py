# -*- coding: utf-8 -*-
import io, os
ROOT = os.environ.get('PATCH_ROOT', os.getcwd())
FA = os.path.join(ROOT, 'demo', 'tools', 'fetch_assets.py')
TST = os.path.join(ROOT, 'demo', 'tools', 'demo_test.mjs')

def rd(p):
    with io.open(p, encoding='utf-8') as f: return f.read()
def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f: f.write(s)
def rep(s, old, new, count=1):
    assert old in s, 'NOT FOUND: ' + old[:90]
    return s.replace(old, new, count)

# ---------- fetch_assets.py: دعم قائمة مجسمات ثانية (الشارع) ----------
f = rd(FA)
f = rep(f,
"""def main():
    with io.open(ASSETS_JSON, encoding='utf-8') as f:
        conf = json.load(f)""",
"""def main(conf_path=None, out_dir=None, manifest_path=None):
    conf_path = conf_path or ASSETS_JSON
    out_dir = out_dir or OUT_DIR
    manifest_path = manifest_path or MANIFEST
    with io.open(conf_path, encoding='utf-8') as f:
        conf = json.load(f)""")
f = rep(f, "    os.makedirs(OUT_DIR, exist_ok=True)", "    os.makedirs(out_dir, exist_ok=True)")
f = rep(f, "        dst = os.path.join(OUT_DIR, a['file'])", "        dst = os.path.join(out_dir, a['file'])")
f = rep(f, "    with io.open(MANIFEST, 'w', encoding='utf-8') as f:", "    with io.open(manifest_path, 'w', encoding='utf-8') as f:")
f = rep(f,
"""if __name__ == '__main__':
    sys.exit(main())""",
"""if __name__ == '__main__':
    rc = main()
    street_conf = os.path.join(ROOT, 'demo', 'street_assets.json')
    if os.path.exists(street_conf):
        rc = rc or main(street_conf, os.path.join(ROOT, 'demo', 'street_assets'), os.path.join(ROOT, 'demo', 'street_assets_manifest.json'))
    sys.exit(rc)""")
wr(FA, f)

# ---------- demo_test.mjs: اختبار مشهد الشارع ----------
t = rd(TST)
STREET_TEST = r"""
// ===== street scene test (demo/street.html) =====
if (fs.existsSync(path.join(ROOT, 'demo', 'street.html'))) {
  const SSHOTS = path.join(ROOT, 'demo', 'street_shots');
  fs.mkdirSync(SSHOTS, { recursive: true });
  report.street = { shots: [] };
  try {
    const { page, errors } = await openPage(browser, `${BASE}street.html?g=low&bench=1`);
    await page.waitForFunction('window.__street && window.__street.benchDone === true', { timeout: 180000 });
    const d = await page.evaluate(() => ({
      fpsAvg: window.__street.fpsAvg, calls: window.__street.calls, rendererTris: window.__street.rendererTris,
      loaded: window.__street.loaded, errors: window.__street.errors, shotsFired: window.__street.shotsFired,
      signs: window.__street.signs, buildings: window.__street.buildings, palms: window.__street.palms,
      rigChecks: window.__street.rigChecks, gun: window.__street.gun, x0: window.__street.x, tris: window.__street.tris
    }));
    report.street.bench = { ...d, consoleErrors: errors };
    console.log('STREET BENCH fps=', d.fpsAvg, 'calls=', d.calls, 'tris=', d.rendererTris, 'loaded=', d.loaded.length, 'errors=', JSON.stringify(d.errors), 'shots=', d.shotsFired, 'rig=', d.rigChecks && d.rigChecks.ok);
    await page.close();
  } catch (e) { report.street.bench = { error: String(e && e.message || e) }; console.log('STREET BENCH FAIL', e.message); }
  const sshots = [
    ['street_wide', 'shot=wide'],
    ['street_street', 'shot=street'],
    ['street_signs', 'shot=signs'],
    ['street_taxi', 'shot=taxi'],
    ['street_char', 'shot=char&t=0.5'],
    ['street_shoot', 'shot=shoot&t=0.95'],
    ['street_walk', 'shot=walk&t=4.6'],
    ['street_run', 'shot=run&t=9.4']
  ];
  for (const [name, q] of sshots) {
    try {
      const { page, errors } = await openPage(browser, `${BASE}street.html?g=medium&${q}`);
      await sleep(1500);
      const file = path.join(SSHOTS, name + '.jpg');
      await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
      report.street.shots.push({ name, file: 'demo/street_shots/' + name + '.jpg', errors });
      console.log('STREET SHOT', name, fs.statSync(file).size);
      await page.close();
    } catch (e) { report.street.shots.push({ name, error: String(e && e.message || e) }); console.log('STREET SHOT FAIL', name, e.message); }
  }
}

"""
t = rep(t, "fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));", STREET_TEST + "fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));")
t = rep(t,
"""  gun_parts_ok: (m.gunParts && m.gunParts.length) ? m.gunParts.every(p => p.size[0] < 0.16 && p.size[1] < 0.34 && p.size[2] < 0.98) : null
};""",
"""  gun_parts_ok: (m.gunParts && m.gunParts.length) ? m.gunParts.every(p => p.size[0] < 0.16 && p.size[1] < 0.34 && p.size[2] < 0.98) : null,
  street_ok: (report.street && report.street.bench && report.street.bench.loaded)
    ? (report.street.bench.loaded.length === 11 && (report.street.bench.errors || []).length === 0 && report.street.bench.shotsFired > 0 &&
       !!(report.street.bench.rigChecks && report.street.bench.rigChecks.ok) && (report.street.bench.consoleErrors || []).length === 0)
    : null
};""")
t = rep(t,
"""    shots: report.shots.map(x => x.name)
  };""",
"""    shots: report.shots.map(x => x.name),
    street: report.street ? {
      bench: report.street.bench ? {
        fps: report.street.bench.fpsAvg, calls: report.street.bench.calls, tris: report.street.bench.rendererTris,
        loaded: (report.street.bench.loaded || []).length, errors: report.street.bench.errors,
        shotsFired: report.street.bench.shotsFired, signs: report.street.bench.signs, buildings: report.street.bench.buildings,
        palms: report.street.bench.palms, rigOk: report.street.bench.rigChecks ? report.street.bench.rigChecks.ok : null,
        rigFails: (report.street.bench.rigChecks && report.street.bench.rigChecks.fails) || null
      } : null,
      shots: (report.street.shots || []).map(x => x.name + ':' + (x.error ? 'FAIL' : 'ok'))
    } : null
  };""")
wr(TST, t)
print('PATCH v7 OK')
