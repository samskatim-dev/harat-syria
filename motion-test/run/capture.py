import json, pathlib, subprocess, threading, http.server, functools, time, os, shutil

ROOT = pathlib.Path(__file__).resolve().parents[2]
MT = ROOT / 'motion-test'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve(directory):
    handler = functools.partial(Quiet, directory=str(directory))
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, httpd.server_address[1]


def run(cmd, cwd=None, timeout=900, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    if check and r.returncode != 0:
        msg = ((r.stderr or '') + '\n' + (r.stdout or ''))[-900:]
        raise RuntimeError('exit %d: %s :: %s' % (r.returncode, ' '.join(str(c) for c in cmd)[:180], msg.strip()))
    return r


def probe(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', str(path)], capture_output=True, text=True)
    try:
        d = json.loads(r.stdout or '{}')
    except Exception:
        return {}
    v = next((s for s in d.get('streams', []) if s.get('codec_type') == 'video'), {})
    a = next((s for s in d.get('streams', []) if s.get('codec_type') == 'audio'), {})
    f = d.get('format', {})
    out = {'duration': round(float(f.get('duration', 0) or 0), 2), 'size_kb': round(int(f.get('size', 0) or 0) / 1024)}
    if v:
        out.update({'width': v.get('width'), 'height': v.get('height'), 'fps': v.get('r_frame_rate'), 'vcodec': v.get('codec_name'), 'frames': v.get('nb_frames')})
    if a:
        out.update({'acodec': a.get('codec_name')})
    return out


def encode_frames(frames_dir, mp4, fps=30):
    run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-framerate', str(fps),
         '-i', str(pathlib.Path(frames_dir) / '%04d.png'), '-c:v', 'libx264', '-preset', 'medium',
         '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(mp4)])


def motion_score(frames_dir, idx_a, idx_b):
    from PIL import Image, ImageChops, ImageStat
    a = Image.open(pathlib.Path(frames_dir) / ('%04d.png' % idx_a)).convert('L')
    b = Image.open(pathlib.Path(frames_dir) / ('%04d.png' % idx_b)).convert('L')
    d = ImageChops.difference(a, b)
    return round(ImageStat.Stat(d).mean[0], 2)


def capture_seek(site, out_dir, fps=30, dur=5.0):
    from playwright.sync_api import sync_playwright
    httpd, port = serve(site)
    frames = out_dir / 'frames'
    if frames.exists():
        shutil.rmtree(frames)
    frames.mkdir(parents=True, exist_ok=True)
    errors = []
    bench = None
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
            page = browser.new_page(viewport={'width': 1080, 'height': 1920}, device_scale_factor=1)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto('http://127.0.0.1:%d/index.html' % port, wait_until='load', timeout=60000)
            page.wait_for_function('window.__ready === true', timeout=90000)
            page.wait_for_timeout(400)
            n = int(round(dur * fps))
            for i in range(n):
                page.evaluate('(t)=>window.__seek(t)', i / fps)
                page.screenshot(path=str(frames / ('%04d.png' % i)))
            try:
                bench = page.evaluate('window.__bench ? window.__bench(90) : null')
            except Exception:
                bench = None
            browser.close()
    finally:
        httpd.shutdown()
    mp4 = out_dir / 'out.mp4'
    encode_frames(frames, mp4, fps)
    shutil.copy(frames / '0060.png', out_dir / 'poster.png')
    score1 = motion_score(frames, 5, 55)
    score2 = motion_score(frames, 78, 126)
    shutil.rmtree(frames, ignore_errors=True)
    return {'ok': True, 'bench_ms': round(bench, 2) if bench is not None else None, 'motion1': score1, 'motion2': score2, 'errors': errors[:3], 'mp4': mp4}


def capture_record(site, out_dir, fps=30, dur=5.0):
    from playwright.sync_api import sync_playwright
    httpd, port = serve(site)
    vdir = out_dir / 'vid'
    if vdir.exists():
        shutil.rmtree(vdir)
    vdir.mkdir(parents=True, exist_ok=True)
    errors = []
    bench = None
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'])
            ctx = browser.new_context(viewport={'width': 1080, 'height': 1920}, record_video_dir=str(vdir), record_video_size={'width': 1080, 'height': 1920})
            page = ctx.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto('http://127.0.0.1:%d/index.html' % port, wait_until='load', timeout=60000)
            page.wait_for_function('window.__ready === true', timeout=90000)
            try:
                bench = page.evaluate('''() => new Promise(res => { const t=[]; let l=performance.now(); function f(){ const n=performance.now(); t.push(n-l); l=n; if(t.length<90) requestAnimationFrame(f); else res(t.reduce((a,b)=>a+b,0)/t.length); } requestAnimationFrame(f); })''')
            except Exception:
                bench = None
            page.wait_for_timeout(int(dur * 1000) + 700)
            ctx.close()
            browser.close()
    finally:
        httpd.shutdown()
    vids = sorted(vdir.glob('*.webm'))
    if not vids:
        raise RuntimeError('ما في فيديو مسجّل')
    src = vids[0]
    d = probe(src).get('duration', 0) or 0
    ss = max(0.0, d - dur)
    mp4 = out_dir / 'out.mp4'
    run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-ss', '%.2f' % ss, '-i', str(src), '-t', '%.2f' % dur,
         '-r', str(fps), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(mp4)])
    run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-ss', '2.0', '-i', str(mp4), '-frames:v', '1', str(out_dir / 'poster.png')])
    shutil.rmtree(vdir, ignore_errors=True)
    return {'ok': True, 'bench_ms': round(bench, 2) if bench is not None else None, 'motion1': None, 'motion2': None, 'errors': errors[:3], 'mp4': mp4}


def read_pkg_version(proj, pkg):
    try:
        p = pathlib.Path(proj) / 'node_modules' / pkg / 'package.json'
        return json.loads(p.read_text(encoding='utf-8')).get('version')
    except Exception:
        return None


def npm_latest(pkg):
    try:
        r = subprocess.run(['npm', 'view', pkg, 'version'], capture_output=True, text=True, timeout=90)
        return (r.stdout or '').strip().splitlines()[-1] if r.returncode == 0 and (r.stdout or '').strip() else None
    except Exception:
        return None


def emit(out_dir, rec):
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / 'result.json').write_text(json.dumps(rec, ensure_ascii=False, indent=2), encoding='utf-8')
    print('[RESULT]', rec.get('id'), rec.get('ok'), str(rec.get('note'))[:160], flush=True)
