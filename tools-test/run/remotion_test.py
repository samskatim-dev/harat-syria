import sys, pathlib, time, traceback, subprocess, shutil
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common

TID = 'remotion'
NAME = 'Remotion'
CAT = 'فيديو بالكود'
WHAT = 'فيديو بـ React: مكوّنات، spring، interpolate، وplayer للمعاينة.'

def main():
    t0 = time.time()
    out = common.outdir(TID)
    proj = pathlib.Path('tools-test/remotion').resolve()
    r = subprocess.run(['npx', 'remotion', 'render', 'src/index.ts', 'Intro', 'out/remotion.mp4',
                        '--codec=h264', '--crf=22', '--overwrite'],
                       cwd=str(proj), capture_output=True, text=True, timeout=1200)
    (out / 'render.log').write_text(((r.stdout or '')[-8000:]) + '\n' + ((r.stderr or '')[-8000:]), encoding='utf-8')
    if r.returncode != 0:
        raise RuntimeError('remotion render فشل: ' + ((r.stderr or r.stdout or '')[-700:]))
    shutil.copy(proj / 'out' / 'remotion.mp4', out / 'remotion.mp4')
    p = common.probe(out / 'remotion.mp4')
    common.poster(out / 'remotion.mp4', out / 'remotion.jpg', 2.2)
    ok = p.get('width') == 1080 and p.get('height') == 1920 and (p.get('duration') or 0) >= 4.5
    note = (f"طلع {p.get('width')}×{p.get('height')} · {p.get('duration')} ث · {p.get('size_kb')} ك.ب — "
            f"رندر React بمتصفح نزّلتو Remotion لحالو. الوقت {time.time()-t0:.0f} ث.")
    common.emit(TID, ok, NAME, CAT, WHAT, note,
                media=[{'type': 'video', 'file': 'remotion.mp4', 'poster': 'remotion.jpg'}],
                extra={'الدقة': f"{p.get('width')}×{p.get('height')}", 'المدة': f"{p.get('duration')} ث", 'الوقت': f"{time.time()-t0:.0f} ث"},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('remotion', False, 'Remotion', 'فيديو بالكود', 'فيديو برمجياً بـ React.', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
