import sys, pathlib, time, traceback, shutil
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common

TID = 'manim'
NAME = 'Manim'
CAT = 'أنيميشن شرح'
WHAT = 'أنيميشن رياضيات وشرح بالكود (Python) بستايل 3Blue1Brown.'

def main():
    t0 = time.time()
    out = common.outdir(TID)
    media = out / 'media'
    r = common.run(['manim', 'render', '-r', '1080,1920', '--fps', '30', '--disable_caching',
                    '--progress_bar', 'none', '--media_dir', str(media),
                    'tools-test/run/manim_scene.py', 'Intro'], timeout=600)
    mp4s = sorted(media.rglob('Intro.mp4')) or sorted(media.rglob('*.mp4'))
    if not mp4s:
        raise RuntimeError('ما لقينا ملف فيديو ناتج: ' + ((r.stdout or '') + (r.stderr or ''))[-400:])
    shutil.copy(mp4s[-1], out / 'manim.mp4')
    p = common.probe(out / 'manim.mp4')
    common.poster(out / 'manim.mp4', out / 'manim.jpg', 2.2)
    ok = (p.get('width') or 0) >= 1080 and (p.get('duration') or 0) >= 4
    note = (f"طلع {p.get('width')}×{p.get('height')} · {p.get('duration')} ث · {p.get('size_kb')} ك.ب — "
            f"دائرة تتحول مربع + نص عربي (Amiri) عبر Pango. الوقت {time.time()-t0:.0f} ث.")
    common.emit(TID, ok, NAME, CAT, WHAT, note,
                media=[{'type': 'video', 'file': 'manim.mp4', 'poster': 'manim.jpg'}],
                extra={'الدقة': f"{p.get('width')}×{p.get('height')}", 'المدة': f"{p.get('duration')} ث", 'الوقت': f"{time.time()-t0:.0f} ث"},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('manim', False, 'Manim', 'أنيميشن شرح', 'أنيميشن شرح بالكود (Python).', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
