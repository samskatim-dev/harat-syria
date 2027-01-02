import sys, pathlib, time, json, shutil, subprocess, traceback
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import capture as C

TID = sys.argv[1]
t0 = time.time()
out = C.ROOT / 'dist' / TID
meta = json.loads((C.MT / TID / 'meta.json').read_text(encoding='utf-8'))

def base_rec(ok, note, **kw):
    rec = {
        'id': TID, 'name': meta.get('name', TID), 'category': meta.get('category', ''),
        'what': meta.get('what', ''), 'license': meta.get('license', ''), 'repo': meta.get('repo', ''),
        'verdict': meta.get('verdict', ''), 'best_for': meta.get('best_for', ''),
        'ok': ok, 'note': note, 'media': [], 'extra': {}
    }
    rec.update(kw)
    return rec

def finish(mp4, note_prefix='', extra_extra=None, seconds=None):
    out.mkdir(parents=True, exist_ok=True)
    dst = out / (TID + '.mp4')
    if pathlib.Path(mp4).resolve() != dst.resolve():
        shutil.copy(mp4, dst)
    C.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-ss', '2.0', '-i', str(out / (TID + '.mp4')), '-frames:v', '1', str(out / (TID + '.jpg'))])
    p = C.probe(out / (TID + '.mp4'))
    ok = bool(p.get('width') == 1080 and p.get('height') == 1920 and (p.get('duration') or 0) >= 4.5)
    secs = round(time.time() - t0, 1)
    ver = meta.get('version_note') or meta.get('pkg', '')
    extra = {'الإصدار': str(meta.get('version_pin', '?')), 'الرخصة': meta.get('license', ''), 'الوقت': '%d ث' % int(secs)}
    if extra_extra:
        extra.update(extra_extra)
    note = ('طلع %s×%s · %s ث · %s ك.ب — الوقت الكلي %s ث %s' % (p.get('width'), p.get('height'), p.get('duration'), p.get('size_kb'), int(secs), note_prefix))
    C.emit(out, base_rec(ok, note, media=[{'type': 'video', 'file': TID + '.mp4', 'poster': TID + '.jpg'}], extra=extra, seconds=secs, version=meta.get('version_pin')))

try:
    proj = C.MT / TID
    # fonts
    site_fonts = proj / 'public' / 'fonts'
    site_fonts.mkdir(parents=True, exist_ok=True)
    for f in (C.MT / 'assets' / 'fonts').glob('*.woff2'):
        shutil.copy(f, site_fonts / f.name)
    C.run(['npm', 'install', '--no-audit', '--no-fund'], cwd=str(proj), timeout=1200)

    if TID == 'remotion':
        mp4 = proj / 'out' / 'remotion.mp4'
        mp4.parent.mkdir(exist_ok=True)
        C.run(['npx', 'remotion', 'render', 'src/index.ts', 'Intro', 'out/remotion.mp4', '--codec=h264', '--crf=20', '--overwrite'], cwd=str(proj), timeout=1800)
        finish(mp4)
    elif TID == 'motion-canvas':
        C.run(['npx', 'playwright', 'install', '--with-deps', 'chromium'], cwd=str(proj), timeout=900)
        log = open(out.parent / (TID + '-vite.log'), 'w') if out.parent.exists() else open('/tmp/%s-vite.log' % TID, 'w')
        server = subprocess.Popen(['npm', 'run', 'serve'], cwd=str(proj), stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
        try:
            import socket
            up = False
            for _ in range(80):
                try:
                    socket.create_connection(('127.0.0.1', 9000), timeout=2).close(); up = True; break
                except Exception:
                    time.sleep(2)
            if not up:
                raise RuntimeError('سيرفر Motion Canvas ما فتح البورت 9000')
            time.sleep(3)
            r = subprocess.run(['node', 'render.mjs'], cwd=str(proj), capture_output=True, text=True, timeout=900)
            if r.returncode != 0:
                raise RuntimeError('render.mjs فشل: ' + ((r.stdout or '') + ' ' + (r.stderr or ''))[-400:])
        finally:
            try:
                import os, signal
                os.killpg(os.getpgid(server.pid), signal.SIGTERM)
            except Exception:
                pass
            log.close()
        frames = sorted((proj / 'output').rglob('*.png'))
        if not frames:
            raise RuntimeError('ما في فريمات PNG بالناتج')
        fdir = out / 'frames_tmp'
        if fdir.exists():
            shutil.rmtree(fdir)
        fdir.mkdir(parents=True)
        for i, f in enumerate(frames[:150]):
            shutil.copy(f, fdir / ('%04d.png' % i))
        n = min(len(frames), 150)
        mp4 = out / (TID + '.mp4')
        C.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-framerate', '30', '-i', str(fdir / '%04d.png'),
               '-frames:v', str(n), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(mp4)])
        shutil.rmtree(fdir, ignore_errors=True)
        finish(mp4, '· %d فريم' % n, {'الفريمات': str(n)})
    elif TID == 'revideo':
        env = dict(**__import__('os').environ)
        env['DISABLE_TELEMETRY'] = 'true'
        for c in ('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'):
            if pathlib.Path(c).exists():
                env['CHROME_PATH'] = c
                break
        r = subprocess.run(['node', 'render.mjs'], cwd=str(proj), capture_output=True, text=True, timeout=1800, env=env)
        if r.returncode != 0:
            raise RuntimeError('revideo render فشل: ' + ((r.stdout or '') + ' ' + (r.stderr or ''))[-500:])
        candidates = list((proj / 'out').glob('*.mp4'))
        if not candidates:
            candidates = list(proj.rglob('revideo.mp4'))
        if not candidates:
            raise RuntimeError('ما في mp4 بالناتج')
        finish(candidates[0])
    else:
        raise RuntimeError('unknown framework id ' + TID)
except Exception as e:
    traceback.print_exc()
    C.emit(out, base_rec(False, ('فشل: %s: %s' % (type(e).__name__, e))[:600], seconds=round(time.time() - t0, 1)))
