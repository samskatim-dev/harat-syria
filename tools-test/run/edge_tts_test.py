import sys, pathlib, time, traceback, asyncio
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common
import edge_tts

TID = 'edge-tts'
NAME = 'edge-tts'
CAT = 'صوت عربي TTS'
WHAT = 'نص عربي → كلام بصوت بشري بأصوات مايكروسوفت، بلا حساب ولا مفتاح.'
TEXT = 'أهلاً! هيدي تجربة صوت عربي من أداة إيدج تي تي إس، بلا حساب وبلا مفتاح.'

async def synth(out):
    voices = await edge_tts.list_voices()
    ar = [v for v in voices if str(v.get('Locale', '')).startswith('ar')]
    lb = [v for v in ar if v.get('Locale') == 'ar-LB']
    pick = (lb or ar)[0]
    voice = pick['ShortName']
    comm = edge_tts.Communicate(TEXT, voice)
    await comm.save(str(out / 'voice.mp3'))
    return voice, len(ar), [v['ShortName'] for v in lb]

def main():
    t0 = time.time()
    out = common.outdir(TID)
    voice, n_ar, lb_list = asyncio.run(synth(out))
    a = common.probe(out / 'voice.mp3')
    bg = out / 'bg.png'
    common.make_bg(bg)
    font = str(common.FONT_BOLD)
    dur = float(a.get('duration', 5) or 5)
    vf = (
        f"drawbox=x=120:y=1320:w='min(840,(t/{max(dur,0.1)})*840)':h=20:color=0x38bdf8@0.95:t=fill,"
        f"drawtext=fontfile={font}:text='edge-tts':fontcolor=white:fontsize=150:x=(w-text_w)/2:y=420,"
        f"drawtext=fontfile={font}:text='صوت عربي بلا حساب':fontcolor=0x93c5fd:fontsize=76:x=(w-text_w)/2:y=640,"
        f"drawtext=fontfile={font}:text='{voice}':fontcolor=0x64748b:fontsize=44:x=(w-text_w)/2:y=840"
    )
    common.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-loop', '1', '-i', str(bg), '-i', str(out / 'voice.mp3'),
                '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-r', '30',
                '-c:a', 'aac', '-b:a', '96k', '-t', f"{dur:.2f}", '-shortest', str(out / 'edge-tts.mp4')])
    common.poster(out / 'edge-tts.mp4', out / 'edge-tts.jpg', 1.5)
    ok = dur >= 2 and bool(a.get('acodec'))
    note = f"الصوت {voice} — المدة {dur} ث — {n_ar} صوت عربي متاح ({len(lb_list)} لبناني: {', '.join(lb_list) or '—'})."
    common.emit(TID, ok, NAME, CAT, WHAT, note,
                media=[{'type': 'audio', 'file': 'voice.mp3'}, {'type': 'video', 'file': 'edge-tts.mp4', 'poster': 'edge-tts.jpg'}],
                extra={'الصوت': voice, 'المدة': f"{dur} ث", 'أصوات ar': str(n_ar), 'لبناني': ', '.join(lb_list) or '—'},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('edge-tts', False, 'edge-tts', 'صوت عربي TTS', 'نص عربي → كلام بصوت بشري.', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
