import sys, pathlib, time, traceback
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common

TID, NAME, CAT, WHAT = 'ffmpeg', 'FFmpeg', 'ميديا', 'مقصّ وفلاتر وترميز الفيديو: يبني فيديو كامل من الصفر بأمر واحد.'

def main():
    t0 = time.time()
    out = common.outdir(TID)
    bg = out / 'bg.png'
    common.make_bg(bg)
    font = str(common.FONT_BOLD)
    vf = (
        "zoompan=z='1+0.05*on/150':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=150:s=1080x1920:fps=30,"
        "drawbox=x='-300+mod(t*360,1680)':y=1240:w=260:h=36:color=0x22d3ee@0.95:t=fill,"
        f"drawtext=fontfile={font}:text='أهلاً من ffmpeg':fontcolor=white:fontsize=116:x=(w-text_w)/2:y=520:alpha='min(1,t/0.8)',"
        f"drawtext=fontfile={font}:text='1080x1920 - 30fps - 5s':fontcolor=0x93c5fd:fontsize=54:x=(w-text_w)/2:y=720:alpha='min(1,(t-0.6)/0.7)',"
        "fade=t=in:st=0:d=0.35"
    )
    cmd = [
        'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(bg),
        '-f', 'lavfi', '-i', 'sine=frequency=330:sample_rate=48000:duration=5',
        '-vf', vf,
        '-af', 'afade=t=in:st=0:d=0.3,afade=t=out:st=4.5:d=0.5,volume=0.35',
        '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '96k', '-t', '5', '-r', '30', str(out / 'ffmpeg.mp4'),
    ]
    common.run(cmd)
    p = common.probe(out / 'ffmpeg.mp4')
    common.poster(out / 'ffmpeg.mp4', out / 'ffmpeg.jpg', 2.5)
    ok = p.get('width') == 1080 and p.get('height') == 1920 and 4.5 <= p.get('duration', 0) <= 5.6
    note = (f"طلع {p.get('width')}×{p.get('height')} · {p.get('duration')} ث · {p.get('size_kb')} ك.ب · "
            f"{p.get('vcodec')}/{p.get('acodec')} — zoompan + drawtext عربي + صندوق متحرك + صوت مولّد. الوقت {time.time()-t0:.0f} ث.")
    common.emit(TID, ok, NAME, CAT, WHAT, note,
                media=[{'type': 'video', 'file': 'ffmpeg.mp4', 'poster': 'ffmpeg.jpg'}],
                extra={'المدة': f"{p.get('duration')} ث", 'الدقة': f"{p.get('width')}×{p.get('height')}", 'الحجم': f"{p.get('size_kb')} KB", 'الترميز': f"{p.get('vcodec')} / {p.get('acodec')}"},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('ffmpeg', False, 'FFmpeg', 'ميديا', 'مقصّ وفلاتر وترميز الفيديو.', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
