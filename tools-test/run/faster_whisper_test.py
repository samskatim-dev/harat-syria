import sys, pathlib, time, traceback, asyncio, json
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common
import edge_tts
from PIL import Image, ImageDraw

TID = 'faster-whisper'
NAME = 'faster-whisper'
CAT = 'تفريغ صوت'
WHAT = 'تفريغ الكلام العربي لنص مع توقيت كل كلمة — أسرع من Whisper العادي على CPU.'
SENT = 'مرحبا بكم في قرية الفواكه! اليوم رح نجرب تفريغ الصوت بالعربي.'

async def synth(out):
    await edge_tts.Communicate(SENT, 'ar-SY-AmanyNeural').save(str(out / 'input.mp3'))

def srt_time(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

def main():
    t0 = time.time()
    out = common.outdir(TID)
    asyncio.run(synth(out))
    import numpy as np
    common.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(out / 'input.mp3'), '-ar', '16000', '-ac', '1', '-f', 's16le', str(out / 'input.pcm')])
    pcm = np.frombuffer((out / 'input.pcm').read_bytes(), dtype=np.int16).astype(np.float32) / 32768.0
    from faster_whisper import WhisperModel
    model = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4)
    segments, info = model.transcribe(pcm, language='ar', word_timestamps=True)
    words = []
    for seg in segments:
        for w in (seg.words or []):
            words.append({'w': w.word.strip(), 'start': round(float(w.start), 2), 'end': round(float(w.end), 2)})
    text = ' '.join(w['w'] for w in words).strip()
    (out / 'transcript.txt').write_text(text, encoding='utf-8')
    srt = []
    for i, w in enumerate(words, 1):
        srt.append(f"{i}\n{srt_time(w['start'])} --> {srt_time(w['end'])}\n{w['w']}\n")
    (out / 'words.srt').write_text('\n'.join(srt), encoding='utf-8')
    (out / 'words.json').write_text(json.dumps(words, ensure_ascii=False, indent=1), encoding='utf-8')
    img = Image.new('RGB', (1080, 1920), (8, 12, 22))
    common.draw_ar(img, (540, 160), 'faster-whisper', 96, (255, 255, 255))
    common.draw_ar(img, (540, 300), 'تفريغ عربي مع توقيت الكلمات', 58, (147, 197, 253))
    y = 470
    d = ImageDraw.Draw(img)
    for w in words[:9]:
        d.rounded_rectangle([90, y, 990, y + 110], 24, fill=(17, 30, 58))
        d.text((120, y + 28), f"{w['start']:05.2f}s", font=common.font(46), fill=(245, 158, 11))
        common.draw_ar(img, (560, y + 22), w['w'], 58, (255, 255, 255))
        y += 130
    img.save(out / 'faster-whisper.png')
    common.emit(TID, len(words) > 0, NAME, CAT, WHAT,
                f"فرّغ: «{text}» — {len(words)} كلمة بتوقيتات — موديل small — الوقت {time.time()-t0:.0f} ث.",
                media=[{'type': 'image', 'file': 'faster-whisper.png'}, {'type': 'audio', 'file': 'input.mp3'}],
                extra={'النص': text[:140], 'الكلمات': str(len(words)), 'الموديل': 'small · int8 · CPU'},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('faster-whisper', False, 'faster-whisper', 'تفريغ صوت', 'تفريغ الكلام العربي لنص مع توقيت الكلمات.', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
