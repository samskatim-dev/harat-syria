#!/usr/bin/env python3
# madrid-mg: build voice.mp3 (Arabic narration, Levantine male) timed to MD_VOICE windows.
import os, subprocess, sys, array, asyncio, tempfile, shutil

def ffmpeg_exe():
    w = shutil.which('ffmpeg')
    if w: return w
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return 'ffmpeg'
FFMPEG = ffmpeg_exe()
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'voice.mp3')
DUR = 88.0
SR = 22050
VOICES = ['ar-LB-RamiNeural', 'ar-SY-LaithNeural', 'ar-SA-HamedNeural', 'ar-EG-ShakirNeural']

GROUPS = [
 (0.25, 4.35, 'أقوى مقارنة بين نجوم ريال مدريد وبرشلونة سنة ألفين وسبعة وعشرين'),
 (4.80, 10.20, 'جوزيه مورينيو أم هانز فليك؟ مورينيو بسبب خبرته الكبيرة وقدرته على إدارة المباريات الحاسمة'),
 (10.62, 16.02, 'ألكسندر أرنولد أم جول كوندي؟ ألكسندر أرنولد بفضل تمريراته الحاسمة وقدرته على صناعة الفرص'),
 (16.44, 21.84, 'دينزل دومفريس أم هكتور فورت؟ دومفريس لقوته البدنية وتأثيره الهجومي'),
 (22.26, 27.66, 'ماركو كوريلا أم أليخاندرو بالدي؟ بالدي لسرعته وقدرته على صناعة الفرص'),
 (28.08, 33.48, 'إبراهيما كوناتي أم أندرياس كريستنسن؟ كوناتي لقوته البدنية وثبات مستواه الدفاعي'),
 (33.90, 39.30, 'جود بيلينغهام أم بيدري؟ بيدري لأنه يجمع بين التسجيل والصناعة والعمل الدفاعي'),
 (39.72, 45.12, 'فيدريكو فالفيردي أم فرينكي دي يونغ؟ فالفيردي بفضل سرعته وتأثيره في جميع أنحاء الملعب'),
 (45.54, 50.94, 'فرانكو ماستانتونو أم فيرمين لوبيز؟ فيرمين لوبيز لتأثيره التهديفي وحسمه في الثلث الأخير'),
 (51.36, 56.76, 'فينيسيوس جونيور أم رافينيا؟ فينيسيوس بسبب مهاراته الفردية وقدرته على صناعة الفارق'),
 (57.18, 62.58, 'إندريك فيليبي أم كريم أديمي؟ كريم أديمي لخبرته الأكبر وسرعته الهجومية'),
 (63.00, 68.40, 'إبراهيم دياز أم أنتوني غوردون؟ أنتوني غوردون لتأثيره المباشر واستمرارية مستواه'),
 (68.82, 74.22, 'رودريغو أم روني باردغجي؟ رودريغو لخبرته الكبيرة وقدرته على الحسم'),
 (74.64, 77.60, 'كيليان مبابي أم لامين يامال؟'),
 (82.20, 86.20, 'اكتب رأيك في التعليقات'),
]

import edge_tts

async def _tts(text, voice, out_path):
    com = edge_tts.Communicate(text, voice, rate='+15%')
    await com.save(out_path)

def run(cmd):
    return subprocess.run(cmd, check=True, capture_output=True, text=True)

def tts(text, out_path):
    for v in VOICES:
        try:
            asyncio.run(_tts(text, v, out_path))
            if os.path.exists(out_path) and os.path.getsize(out_path) > 1200:
                return v
        except Exception as e:
            print('tts fail', v, str(e)[:160], file=sys.stderr)
    return None

def wav_pcm(path, af=None):
    w = path + '.wav'
    cmd = [FFMPEG, '-y', '-loglevel', 'error', '-i', path]
    if af: cmd += ['-af', af]
    cmd += ['-ac', '1', '-ar', str(SR), '-f', 's16le', w]
    run(cmd)
    a = array.array('h')
    with open(w, 'rb') as f: a.frombytes(f.read())
    return a

tmp = tempfile.mkdtemp()
buf = array.array('h', [0]) * int(SR * DUR)
ok = 0
for i, (t0, t1, text) in enumerate(GROUPS):
    mp3 = os.path.join(tmp, 'g%02d.mp3' % i)
    voice = tts(text, mp3)
    if not voice:
        print('skip group', i); continue
    a = wav_pcm(mp3)
    have = len(a) / SR
    need = t1 - t0
    tempo = 1.0
    if have > need * 0.97:
        tempo = min(1.6, max(1.0, have / (need * 0.97)))
        a = wav_pcm(mp3, 'atempo=%.3f' % tempo)
    start = int(t0 * SR)
    maxn = int((t1 - t0 + 0.3) * SR)
    if len(a) > maxn: a = a[:maxn]
    end = min(len(buf), start + len(a))
    if end > start: buf[start:end] = a[:end - start]
    ok += 1
    print('group %d/%d %.1f-%.1fs have %.2fs tempo %.2f %s' % (i + 1, len(GROUPS), t0, t1, have, tempo, voice))

raw = os.path.join(tmp, 'mix.raw')
with open(raw, 'wb') as f: f.write(buf.tobytes())
run([FFMPEG, '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', raw,
     '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-b:a', '48k', OUT])
print('voice groups', ok, '/', len(GROUPS), '->', OUT, os.path.getsize(OUT))
shutil.rmtree(tmp, ignore_errors=True)
