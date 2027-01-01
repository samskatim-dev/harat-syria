import sys, pathlib, time, traceback, subprocess, shutil
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common

TID = 'playwright'
NAME = 'Playwright'
CAT = 'أتمتة متصفح'
WHAT = 'أتمتة كروم: فتح صفحات، تصوير، تعبئة نماذج، وتسجيل فيديو — Apache-2.0.'

def main():
    t0 = time.time()
    out = common.outdir(TID)
    proj = pathlib.Path('tools-test/playwright').resolve()
    shutil.copy(common.FONT_BOLD, proj / 'Amiri-Bold.ttf')
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8124', '--bind', '127.0.0.1'],
                           cwd=str(proj), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(2)
    try:
        r = subprocess.run(['node', 'record.mjs', '8124'], cwd=str(proj), capture_output=True, text=True, timeout=300)
        if r.returncode != 0:
            raise RuntimeError('record.mjs فشل: ' + ((r.stderr or r.stdout or '')[-500:]))
    finally:
        srv.terminate()
    vp = (proj / 'video-path.txt').read_text(encoding='utf-8').strip()
    common.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', vp, '-t', '5', '-vf', 'fps=30',
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-an', str(out / 'playwright.mp4')])
    p = common.probe(out / 'playwright.mp4')
    common.poster(out / 'playwright.mp4', out / 'playwright.jpg', 2.5)
    ok = p.get('width') == 1080 and p.get('height') == 1920 and (p.get('duration') or 0) >= 4
    note = f"سجّل فيديو المتصفح مباشرة (webm) وحوّلناه mp4 — {p.get('width')}×{p.get('height')} · {p.get('duration')} ث. الوقت {time.time()-t0:.0f} ث."
    common.emit(TID, ok, NAME, CAT, WHAT, note,
                media=[{'type': 'video', 'file': 'playwright.mp4', 'poster': 'playwright.jpg'}],
                extra={'الدقة': f"{p.get('width')}×{p.get('height')}", 'المدة': f"{p.get('duration')} ث", 'الوقت': f"{time.time()-t0:.0f} ث"},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('playwright', False, 'Playwright', 'أتمتة متصفح', 'أتمتة كروم (تصوير، نماذج، فيديو).', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
