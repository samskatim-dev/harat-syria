import sys, pathlib, time, json, shutil, subprocess, traceback
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import capture as C

TID = sys.argv[1]
proj = C.MT / 'dom' / TID
out = C.ROOT / 'dist' / TID
meta = json.loads((proj / 'meta.json').read_text(encoding='utf-8'))
t0 = time.time()

def base_rec(ok, note, **kw):
    rec = {
        'id': TID, 'name': meta.get('name', TID), 'category': meta.get('category', ''),
        'what': meta.get('what', ''), 'license': meta.get('license', ''), 'repo': meta.get('repo', ''),
        'verdict': meta.get('verdict', ''), 'best_for': meta.get('best_for', ''),
        'ok': ok, 'note': note, 'media': [], 'extra': {}
    }
    rec.update(kw)
    return rec

try:
    # 1. install + bundle
    C.run(['npm', 'install', '--no-audit', '--no-fund'], cwd=str(proj), timeout=900)
    dist_bundle = proj / 'dist' / 'bundle.js'
    dist_bundle.parent.mkdir(exist_ok=True)
    C.run(['npx', 'esbuild', 'main.js', '--bundle', '--format=iife', '--minify', '--outfile=' + str(dist_bundle)], cwd=str(proj), timeout=300)

    # 2. assemble site
    site = out / 'site'
    if site.exists():
        shutil.rmtree(site)
    (site / 'fonts').mkdir(parents=True, exist_ok=True)
    src_index = proj / 'index.html'
    if not src_index.exists():
        src_index = C.MT / 'shared' / 'index.html'
    shutil.copy(src_index, site / 'index.html')
    shutil.copy(C.MT / 'shared' / 'scene.css', site / 'scene.css')
    shutil.copy(dist_bundle, site / 'bundle.js')
    fdir = C.MT / 'assets' / 'fonts'
    for f in fdir.glob('*.woff2'):
        shutil.copy(f, site / 'fonts' / f.name)

    # 3. capture
    mode = meta.get('mode') or 'seek'
    rec = C.capture_seek(site, out) if mode == 'seek' else C.capture_record(site, out)
    mp4 = out / 'out.mp4'
    p = C.probe(mp4)
    shutil.copy(mp4, out / (TID + '.mp4'))
    from PIL import Image
    Image.open(out / 'poster.png').convert('RGB').save(out / (TID + '.jpg'), quality=88)
    (out / 'poster.png').unlink()
    mp4.unlink()

    ok = bool(p.get('width') == 1080 and p.get('height') == 1920 and (p.get('duration') or 0) >= 4.5)
    warn = ''
    if rec.get('motion1') is not None and rec['motion1'] < 2.5 and rec.get('motion2', 0) < 2.5:
        warn = ' — تنبيه: الفريمات ما تغيّرت كتير (يمكن الحركة ما اشتغلت)'
        ok = False
    if rec.get('errors'):
        warn += ' — errors: ' + '; '.join(rec['errors'])[:200]
    ver = C.read_pkg_version(proj, meta.get('pkg', TID))
    latest = C.npm_latest(meta.get('pkg', TID))
    secs = round(time.time() - t0, 1)
    note = ('طلع %s×%s · %s ث · %s ك.ب — الوقت الكلي %s ث%s' % (p.get('width'), p.get('height'), p.get('duration'), p.get('size_kb'), int(secs), warn))
    extra = {'الإصدار': str(ver or '?'), 'الأحدث': str(latest or '?'), 'الرخصة': meta.get('license', ''), 'الوقت': '%d ث' % int(secs)}
    if rec.get('bench_ms') is not None:
        extra['كلفة الفريم'] = '%.1f ms' % rec['bench_ms']
    if dist_bundle.exists():
        extra['حجم الحزمة'] = '%d KB' % round(dist_bundle.stat().st_size / 1024)
    try:
        loc = len((proj / 'main.js').read_text(encoding='utf-8').splitlines())
        extra['أسطر الكود'] = str(loc)
    except Exception:
        pass
    C.emit(out, base_rec(ok, note, media=[{'type': 'video', 'file': TID + '.mp4', 'poster': TID + '.jpg'}], extra=extra,
                         seconds=secs, version=ver, latest=latest, bench_ms=rec.get('bench_ms'), loc=extra.get('أسطر الكود'),
                         bundle_kb=round(dist_bundle.stat().st_size / 1024) if dist_bundle.exists() else None))
except Exception as e:
    traceback.print_exc()
    C.emit(out, base_rec(False, ('فشل: %s: %s' % (type(e).__name__, e))[:600], seconds=round(time.time() - t0, 1)))
