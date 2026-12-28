#!/usr/bin/env python3
# whale-shark-mg: build voice.mp3 (Arabic narration, male Levantine) timed to the caption windows.
# Runs in GitHub Actions (needs internet + edge-tts + ffmpeg or imageio-ffmpeg).
import os, subprocess, sys, array, asyncio, tempfile, shutil

def ffmpeg_exe():
    w = shutil.which('ffmpeg')
    if w:
        return w
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return 'ffmpeg'

FFMPEG = ffmpeg_exe()

SITE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(SITE), 'voice.mp3')
DUR = 151.22
SR = 22050
VOICES = ['ar-LB-RamiNeural', 'ar-SY-LaithNeural', 'ar-SA-HamedNeural', 'ar-EG-ShakirNeural']

GROUPS = [
 (0.1, 18.6, 'لو حطيت سمكة في حوض زجاج وصبيت عليها سطل موية، كده تكون سويت أكواريوم بيتك. بس المشكلة إنك تبي سمكة صغيرة، تبي قرش الحوت أكبر سمكة في العالم، طوله قد الباص. فتكبر الحوض عشان يوسعه، وتصب والزجاج ينحني والبحر في الشارع.'),
 (18.84, 32.0, 'ليش؟ لأن الموية كل ما ارتفعت زاد ضغطها تحت. على عمق عشرة متر، كل متر مربع من الجدار عليه عشرة طن. عشان كذا تبني الجدران من خرسانة وحديد، الخرسانة ما ينشاف منها شي، فتترك فيها فتحة للشباك عرضها وثلاثين متر وفوق الثمانية.'),
 (32.2, 42.6, 'تسكرها بزجاج؟ الزجاج كل ما سمكته صار أخضر تشوف وراه زين، فتبدله بأكريليك: بلاستيك شفاف، وزنه نص وزن الزجاج، وأصعب منه الكسر، ويبقى صافي مهما سمكته.'),
 (42.9, 57.2, 'لكن لوح بهالحجم فيه شاحنة تشيله؟ وهنا الحيلة: تجيبه قطع، وتوقفها بعض، وتترك بين كل قطعتين ثلاثة ملم بس، وتصب في الفراغ سائل، وتغطيهم بخيمة حارة، فيبقى السائل ويصير هو والقطعتين واحد، تلمع الخط ويختفي.'),
 (57.5, 67.0, 'وصار عندك لوح واحد سماكته خمسة وسبعين سنتي ووزنه ميتين وخمسة وأربعين طن. طيب كيف تمسك لوح تدفعه الموية بأكثر من ألف طن؟ ببراغي؟ يتشقق من حولها.'),
 (67.1, 81.4, 'فتحفر الخرسانة إطار، وتجلس اللوح فيه من جهة الموية، وبينهم حشوة مطاط. ولما ترتفع الموية تدفع اللوح عالإطار، والمطاط ينعصر ويسد كل فراغ، يعني كل ما زاد الضغط انقفل الشباك أقوى. نفس القوة اللي كسرت حوضك الأول صارت اللي تسكر الثاني.'),
 (81.6, 96.4, 'والحين تبي الناس يمشون جوّا البحر؟ تمد لهم ممر بسقف مسطح؟ الموية فوقه تكسره، فتلوي يصير قوس، والقوس ياخذ الوزن فوق وينزله للجنبين، ويصير عندك شفاف ثمانية، والسمك يسبح فوق راسك.'),
 (96.6, 106.6, 'وتدري شو الغريب؟ أول قرشين حوت راحوا أكواريوم أتلانتا، سافروا تايوان بالطيارة حوالي ألف كيلو، داخل واحد ومعه أكسجين.'),
 (106.8, 116.7, 'بس بحرنا للحين ناقصه شي: السمك ياكل ويوسخ، والموية محبوسة، وبعد أيام تتعكر وتسممه. فنركب تحت الأرض مضخات تسحب الموية، وتمررها على خزانات رمل تمسك الوسخ.'),
 (116.9, 125.3, 'واللي في فيها تنفخ ملايين الفقاعات، فيلزق فيها ويطلع رغوة وترميها. وكل ساعتين تكون الموية كلها تنظفت ورجعت.'),
 (125.5, 133.5, 'وكذا باقي عليك تفتح الموية: عشرة مليون لتر ترتفع شوي ورا، واللوح ينضغط على إطاره، ولا تنزل منه نقطة.'),
 (133.7, 146.2, 'وتدخل السمك، ويغط النور، والناس في النفق، ويجي من بعيد ظل كبير يقرب ويقرب. قرش الحوت قد الباص، يعدي روسهم في نص المبنى. ومبروك عليك، بحر داخل مبنى بنفسك.'),
 (146.4, 151.1, 'وإذا تبي فيديوهات زي، على الرابط البايو.'),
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
    if af:
        cmd += ['-af', af]
    cmd += ['-ac', '1', '-ar', str(SR), '-f', 's16le', w]
    run(cmd)
    a = array.array('h')
    with open(w, 'rb') as f:
        a.frombytes(f.read())
    return a

tmp = tempfile.mkdtemp()
buf = array.array('h', [0]) * int(SR * DUR)
ok = 0
for i, (t0, t1, text) in enumerate(GROUPS):
    mp3 = os.path.join(tmp, 'g%02d.mp3' % i)
    voice = tts(text, mp3)
    if not voice:
        print('skip group', i)
        continue
    a = wav_pcm(mp3)
    have = len(a) / SR
    need = t1 - t0
    tempo = 1.0
    if have > need * 0.97:
        tempo = min(1.6, max(1.0, have / (need * 0.97)))
        a = wav_pcm(mp3, 'atempo=%.3f' % tempo)
    start = int(t0 * SR)
    maxn = int((t1 - t0 + 0.3) * SR)
    if len(a) > maxn:
        a = a[:maxn]
    end = min(len(buf), start + len(a))
    if end > start:
        buf[start:end] = a[:end - start]
    ok += 1
    print('group %d/%d %.1f-%.1fs have %.2fs tempo %.2f %s' % (i + 1, len(GROUPS), t0, t1, have, tempo, voice))

raw = os.path.join(tmp, 'mix.raw')
with open(raw, 'wb') as f:
    f.write(buf.tobytes())
run([FFMPEG, '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', raw,
     '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-b:a', '32k', OUT])
print('voice groups', ok, '/', len(GROUPS), '->', OUT, os.path.getsize(OUT))
shutil.rmtree(tmp, ignore_errors=True)
