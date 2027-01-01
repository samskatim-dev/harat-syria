import sys, pathlib, time, traceback, subprocess, shutil
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common

TID = 'yt-dlp'
NAME = 'yt-dlp'
CAT = 'تنزيل فيديو'
WHAT = 'تنزيل فيديو/صوت من مئات المواقع بأمر واحد — Unlicense.'

def main():
    t0 = time.time()
    out = common.outdir(TID)
    ver = subprocess.run(['yt-dlp', '--version'], capture_output=True, text=True).stdout.strip()
    urls = [
        'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4',
        'https://samplelib.com/lib/preview/mp4/sample-5s.mp4',
        'https://www.w3schools.com/html/mov_bbb.mp4',
    ]
    got = None
    errs = []
    for u in urls:
        r = subprocess.run(['yt-dlp', '--no-playlist', '-f', 'mp4/best', '--max-filesize', '30M',
                            '-o', str(out / 'direct.mp4'), u], capture_output=True, text=True, timeout=180)
        f = out / 'direct.mp4'
        if r.returncode == 0 and f.exists() and f.stat().st_size > 10000:
            got = u
            break
        errs.append(f"{u.split('/')[2]}: {(r.stderr or r.stdout or '')[-160:].strip()}")
    yt = subprocess.run(['yt-dlp', '--skip-download', '--no-playlist', '--print', '%(title)s|%(duration)s',
                         'https://www.youtube.com/watch?v=BaW_jenozKc'], capture_output=True, text=True, timeout=150)
    yt_ok = yt.returncode == 0
    yt_msg = (yt.stdout or yt.stderr or '').strip()[-200:]
    if not got:
        raise RuntimeError('ما نزّل ولا رابط: ' + ' | '.join(errs)[:400])
    common.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(out / 'direct.mp4'), '-t', '5',
                '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920',
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-an', str(out / 'yt-dlp.mp4')])
    p = common.probe(out / 'yt-dlp.mp4')
    common.poster(out / 'yt-dlp.mp4', out / 'yt-dlp.jpg', 2.0)
    yt_line = f"يوتيوب: نجح ({yt_msg[:60]})" if yt_ok else f"يوتيوب: انمنع — {yt_msg[:90]}"
    note = f"نزّل من {got.split('/')[2]} وحوّلناه 1080×1920 (٥ ث). {yt_line}."
    common.emit(TID, True, NAME, CAT, WHAT, note,
                media=[{'type': 'video', 'file': 'yt-dlp.mp4', 'poster': 'yt-dlp.jpg'}],
                extra={'الإصدار': ver, 'المصدر': got.split('/')[2], 'يوتيوب': 'نجح' if yt_ok else 'انمنع'},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('yt-dlp', False, 'yt-dlp', 'تنزيل فيديو', 'تنزيل فيديو/صوت من مئات المواقع.', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
