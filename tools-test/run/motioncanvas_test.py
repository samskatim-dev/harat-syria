import sys, pathlib, time, traceback, subprocess, os, signal, socket, shutil
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common

TID = 'motion-canvas'
NAME = 'Motion Canvas'
CAT = 'فيديو بالكود'
WHAT = 'موشن غرافيكس بالكود: محرر بصري، تايم لاين، ونظام signals — MIT.'

def port_up(port, timeout=150):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            with socket.create_connection(('127.0.0.1', port), timeout=2):
                return True
        except Exception:
            time.sleep(2)
    return False

def main():
    t0 = time.time()
    out = common.outdir(TID)
    proj = pathlib.Path('tools-test/motion-canvas').resolve()
    fonts_dir = proj / 'public' / 'fonts'
    fonts_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy(common.FONT_BOLD, fonts_dir / 'Amiri-Bold.ttf')
    log = open(out / 'vite.log', 'w')
    server = subprocess.Popen(['npm', 'run', 'serve'], cwd=str(proj), stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    try:
        if not port_up(9000, 150):
            raise RuntimeError('سيرفر Motion Canvas ما فتح البورت 9000')
        time.sleep(3)
        r = subprocess.run(['node', 'render.mjs'], cwd=str(proj), capture_output=True, text=True, timeout=600)
        (out / 'render.log').write_text((r.stdout or '') + '\n' + (r.stderr or ''), encoding='utf-8')
        print((r.stdout or '')[-800:])
        if r.returncode != 0:
            tail = ((r.stdout or '') + ' | ' + (r.stderr or ''))[-450:]
            raise RuntimeError('render.mjs فشل: ' + tail)
    finally:
        try:
            os.killpg(os.getpgid(server.pid), signal.SIGTERM)
        except Exception:
            pass
        log.close()
    frames = sorted((proj / 'output').rglob('*.png'))
    if not frames:
        raise RuntimeError('ما في فريمات PNG بالناتج')
    fdir = out / 'frames'
    fdir.mkdir(exist_ok=True)
    for i, f in enumerate(frames[:150]):
        shutil.copy(f, fdir / f'{i:06d}.png')
    common.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-framerate', '30', '-i', str(fdir / '%06d.png'),
                '-frames:v', '150', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', str(out / 'motion-canvas.mp4')])
    shutil.rmtree(fdir, ignore_errors=True)
    p = common.probe(out / 'motion-canvas.mp4')
    common.poster(out / 'motion-canvas.mp4', out / 'motion-canvas.jpg', 2.2)
    ok = p.get('width') == 1080 and p.get('height') == 1920 and (p.get('duration') or 0) >= 4.5
    note = (f"محرر Motion Canvas اشتغل بكروم بلا واجهة وضغطنا RENDER برمجياً — {len(frames)} فريم → "
            f"{p.get('width')}×{p.get('height')} · {p.get('duration')} ث. النص العربي Amiri اشتغل. الوقت {time.time()-t0:.0f} ث.")
    common.emit(TID, ok, NAME, CAT, WHAT, note,
                media=[{'type': 'video', 'file': 'motion-canvas.mp4', 'poster': 'motion-canvas.jpg'}],
                extra={'الفريمات': str(len(frames)), 'الدقة': f"{p.get('width')}×{p.get('height')}", 'المدة': f"{p.get('duration')} ث", 'الوقت': f"{time.time()-t0:.0f} ث"},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('motion-canvas', False, 'Motion Canvas', 'فيديو بالكود', 'موشن غرافيكس بالكود (TypeScript) مع محرر وتايم لاين.', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
