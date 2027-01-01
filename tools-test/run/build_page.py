import json, pathlib, shutil, html, datetime

OUT = pathlib.Path('tools-test')
MEDIA = OUT / 'media'
COLLECTED = pathlib.Path('collected')

ORDER = ['hyperframes', 'motion-canvas', 'remotion', 'manim', 'three', 'babylon',
         'edge-tts', 'faster-whisper', 'rembg', 'Real-ESRGAN', 'playwright', 'ffmpeg', 'yt-dlp']

LABELS = {
    'hyperframes': ('HyperFrames', 'فيديو بالكود', 'HTML + GSAP → MP4 بـ Puppeteer وffmpeg (من HeyGen).'),
    'motion-canvas': ('Motion Canvas', 'فيديو بالكود', 'موشن غرافيكس بالكود مع محرر وتايم لاين.'),
    'remotion': ('Remotion', 'فيديو بالكود', 'فيديو برمجياً بـ React.'),
    'manim': ('Manim', 'أنيميشن شرح', 'أنيميشن شرح ورياضيات بالكود (Python).'),
    'three': ('three.js', '3D ويب', '3D داخل المتصفح (WebGL).'),
    'babylon': ('Babylon.js', '3D ويب', 'محرّك 3D وألعاب بالمتصفح.'),
    'edge-tts': ('edge-tts', 'صوت عربي TTS', 'نص عربي → كلام بصوت بشري بلا حساب.'),
    'faster-whisper': ('faster-whisper', 'تفريغ صوت', 'تفريغ عربي مع توقيت الكلمات.'),
    'rembg': ('rembg', 'تحرير صور', 'إزالة خلفية الصور.'),
    'Real-ESRGAN': ('Real-ESRGAN', 'تحرير صور', 'رفع دقة الصور ×4.'),
    'playwright': ('Playwright', 'أتمتة متصفح', 'أتمتة كروم وتسجيل فيديو.'),
    'ffmpeg': ('FFmpeg', 'ميديا', 'مقصّ وفلاتر وترميز الفيديو.'),
    'yt-dlp': ('yt-dlp', 'تنزيل فيديو', 'تنزيل فيديو/صوت من مئات المواقع.'),
}

UNTESTED = [
    ('بدها GPU — ما فينا نجربها على GitHub Actions', [
        'ComfyUI', 'Stable Diffusion WebUI', 'Fooocus', 'diffusers', 'FLUX', 'ControlNet',
        'Wan2.1', 'LTX-Video', 'HunyuanVideo', 'Open-Sora', 'AnimateDiff',
        'SadTalker', 'Wav2Lip', 'LatentSync', 'EchoMimic',
        'TripoSR', 'TRELLIS', 'Hunyuan3D-2',
        'Audiocraft (MusicGen)', 'RVC', 'F5-TTS', 'fish-speech',
    ]),
    ('تطبيق سطح مكتب — مش للسيرفر', [
        'Blender (headless بطيء على CPU)', 'Godot', 'OpenToonz', 'Upscayl', 'LosslessCut', 'Subtitle Edit', 'IOPaint (مؤرشف)',
    ]),
    ('CPU بس لسا ما انجرّبت', [
        'Revideo', 'Theatre.js', 'GSAP', 'anime.js', 'Lottie', 'Rive', 'Remocn', 'nexu-io/html-video',
        'anything2explainer', 'claude-animation-skills', 'brag',
        'Whisper', 'WhisperX', 'Kokoro', 'Piper', 'SILMA TTS', 'VoiceTuT-TTS', 'Klaam', 'Coqui XTTS v2',
        'Demucs', 'moviepy', 'auto-editor', 'OpenCut', 'RobustVideoMatting', 'Segment Anything',
        'Puppeteer (مستعمل جوّا تجارب three وbabylon)', 'browser-use', 'Stagehand', 'Skyvern', 'Crawlee', 'n8n',
    ]),
]

def safe_name(fn):
    return pathlib.Path(fn).name

def copy_media(src_dir, r):
    MEDIA.mkdir(parents=True, exist_ok=True)
    for m in r.get('media', []):
        for key in ('file', 'poster'):
            if m.get(key):
                s = src_dir / safe_name(m[key])
                if s.exists():
                    shutil.copy(s, MEDIA / safe_name(m[key]))
                else:
                    m[key] = None
        if m.get('poster') is None:
            m.pop('poster', None)

def load_all():
    items = {}
    if COLLECTED.exists():
        for d in sorted(COLLECTED.iterdir()):
            if not d.is_dir():
                continue
            rj = d / 'result.json'
            if not rj.exists():
                continue
            try:
                r = json.loads(rj.read_text(encoding='utf-8'))
            except Exception:
                continue
            copy_media(d, r)
            items[r.get('id', d.name)] = r
    hf = pathlib.Path('hf-test')
    vid = hf / 'media' / 'hf-test-1080x1920.mp4'
    if 'hyperframes' not in items and vid.exists():
        MEDIA.mkdir(parents=True, exist_ok=True)
        shutil.copy(vid, MEDIA / 'hyperframes.mp4')
        media = [{'type': 'video', 'file': 'hyperframes.mp4'}]
        post = hf / 'media' / 'poster.jpg'
        if post.exists():
            shutil.copy(post, MEDIA / 'hyperframes.jpg')
            media[0]['poster'] = 'hyperframes.jpg'
        items['hyperframes'] = {
            'id': 'hyperframes', 'name': 'HyperFrames', 'category': 'فيديو بالكود',
            'what': 'HTML + GSAP → MP4 بـ Puppeteer وffmpeg (من HeyGen).',
            'ok': True,
            'note': 'مجرّبة قبل هيك منا: ٨ ثواني 1080×1920، نص عربي متحرك، موسيقى ومؤثرات مولّدة بـ ffmpeg.',
            'media': media,
            'extra': {'الدقة': '1080×1920', 'المدة': '8 ث', 'الطريقة': 'Puppeteer + ffmpeg'},
            'link': 'https://samskatim-dev.github.io/harat-syria/hf-test/',
        }
    for tid in ORDER:
        if tid in items:
            continue
        nm, cat, wh = LABELS.get(tid, (tid, '', ''))
        items[tid] = {'id': tid, 'name': nm, 'category': cat, 'what': wh, 'ok': False,
                      'note': 'ما وصلت نتيجة من التشغيل — الأداة يمكن فشلت قبل ما تسجّل أو لسا ما خلصت.', 'media': [], 'extra': {}}
    ordered = [items[t] for t in ORDER if t in items]
    ordered += [v for k, v in items.items() if k not in ORDER]
    return ordered

def media_html(m):
    f = html.escape(m['file'])
    if m.get('type') == 'video':
        poster = f' poster="{html.escape(m["poster"])}"' if m.get('poster') else ''
        return f'<video src="media/{f}"{poster} controls muted loop playsinline preload="metadata"></video>'
    if m.get('type') == 'audio':
        return f'<audio src="media/{f}" controls preload="metadata"></audio>'
    return f'<img src="media/{f}" loading="lazy" alt="">'

def card_html(r):
    ok = r.get('ok')
    if ok is True:
        badge = '<span class="pill ok">نجحت</span>'
    elif ok is False:
        badge = '<span class="pill bad">فشلت</span>'
    else:
        badge = '<span class="pill skip">—</span>'
    media = ''.join(media_html(m) for m in r.get('media', [])) if r.get('media') else ''
    extra = ''.join(f'<span class="kv"><b>{html.escape(str(k))}</b> {html.escape(str(v))}</span>' for k, v in (r.get('extra') or {}).items())
    secs = f'<span class="kv"><b>الوقت</b> {html.escape(str(r["seconds"]))} ث</span>' if r.get('seconds') else ''
    link = f'<a class="link" href="{html.escape(r["link"])}" target="_blank" rel="noopener">صفحة التيست ↗</a>' if r.get('link') else ''
    medblock = f'<div class="media">{media}</div>' if media else ''
    cls = 'card' if ok else 'card bad'
    return f'''<article class="{cls}">
<div class="head"><h3 dir="ltr">{html.escape(r.get('name', ''))}</h3>{badge}</div>
<div class="cat">{html.escape(r.get('category', ''))}</div>
<p class="what">{html.escape(r.get('what', ''))}</p>
{medblock}
<p class="note">{html.escape(r.get('note', ''))}</p>
<div class="meta">{extra}{secs}</div>
{link}
</article>'''

def build():
    items = load_all()
    ok_n = sum(1 for r in items if r.get('ok') is True)
    bad_n = sum(1 for r in items if r.get('ok') is False)
    skip_n = sum(len(lst) for _, lst in UNTESTED)
    cards = '\n'.join(card_html(r) for r in items)
    untested_html = ''
    for title, names in UNTESTED:
        chips = ''.join(f'<span class="chip" dir="ltr">{html.escape(n)}</span>' for n in names)
        untested_html += f'<div class="ubox"><h4>{html.escape(title)}</h4><div class="chips">{chips}</div></div>\n'
    day = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    page = f'''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>اختبار أدوات GitHub — ٥ ثواني لكل أداة</title>
<style>
*{{box-sizing:border-box}}
body{{margin:0;background:#070b16;color:#e2e8f0;font-family:system-ui,'Segoe UI',Tahoma,Arial,sans-serif;line-height:1.55}}
.wrap{{max-width:1120px;margin:0 auto;padding:26px 16px 70px}}
h1{{font-size:30px;margin:0 0 6px;color:#fff}}
.sub{{color:#94a3b8;font-size:14px;margin-bottom:18px}}
.stats{{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:22px}}
.stat{{background:#0f1a33;border:1px solid #1e2d52;border-radius:12px;padding:8px 14px;font-size:14px}}
.stat b{{color:#fff;font-size:18px;margin-inline-start:6px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}}
.card{{background:#0d1730;border:1px solid #1d2c50;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:8px}}
.card.bad{{border-color:#5b1f2a}}
.head{{display:flex;justify-content:space-between;align-items:center;gap:8px}}
.head h3{{margin:0;font-size:19px;color:#fff;direction:ltr}}
.pill{{font-size:12px;border-radius:999px;padding:2px 10px;font-weight:700}}
.pill.ok{{background:#123b2a;color:#4ade80;border:1px solid #1f6b4a}}
.pill.bad{{background:#3b1220;color:#fb7185;border:1px solid #7f2840}}
.cat{{font-size:12px;color:#7dd3fc}}
.what{{margin:0;font-size:14px;color:#cbd5e1}}
.media{{background:#060a14;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;gap:6px;align-items:center;padding:4px}}
.media video{{max-height:420px;width:auto;max-width:100%;border-radius:10px;background:#000}}
.media audio{{width:100%;margin:8px 0}}
.media img{{max-height:420px;width:auto;max-width:100%;border-radius:10px}}
.note{{margin:0;font-size:13.5px;color:#e2e8f0}}
.meta{{display:flex;flex-wrap:wrap;gap:6px}}
.kv{{font-size:11.5px;background:#111e3d;border:1px solid #1e2d52;border-radius:8px;padding:2px 8px;color:#b6c2da}}
.kv b{{color:#7dd3fc;font-weight:600;margin-inline-end:4px}}
.link{{font-size:13px;color:#38bdf8;text-decoration:none}}
.sec-title{{margin:34px 0 12px;font-size:21px;color:#fff}}
.ubox{{background:#0b1328;border:1px solid #1a2748;border-radius:14px;padding:14px;margin-bottom:12px}}
.ubox h4{{margin:0 0 10px;font-size:15px;color:#93c5fd}}
.chips{{display:flex;flex-wrap:wrap;gap:6px}}
.chip{{font-size:12px;background:#0f1a35;border:1px solid #1e2d52;border-radius:999px;padding:3px 10px;color:#a8b6d4}}
.foot{{margin-top:28px;color:#64748b;font-size:12.5px}}
</style>
</head>
<body>
<div class="wrap">
<h1>اختبار أدوات GitHub — ٥ ثواني لكل أداة</h1>
<div class="sub">كل التجارب انجرّت على GitHub Actions (CPU، بلا GPU) — مخرج ١٠٨٠×١٩٢٠ · ٥ ثواني · عربي وين ما بينطبق · {day}</div>
<div class="stats">
<span class="stat">مجرّبة<b>{ok_n + bad_n}</b></span>
<span class="stat">نجحت<b style="color:#4ade80">{ok_n}</b></span>
<span class="stat">فشلت<b style="color:#fb7185">{bad_n}</b></span>
<span class="stat">من التقرير لسا<b>{skip_n}</b></span>
</div>
<div class="grid">
{cards}
</div>
<h2 class="sec-title">أدوات من التقرير ما انجرّبت بعد</h2>
{untested_html}
<div class="foot">المصدر: docs/github-tools-open-source-2027-01.md — الصفحة تنبني لحالها من GitHub Actions، كل بطاقة إلها نتيجة JSON وميديا.</div>
</div>
</body>
</html>'''
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'index.html').write_text(page, encoding='utf-8')
    (OUT / 'results.json').write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'PAGE built: {len(items)} cards, ok={ok_n}, fail={bad_n}')

if __name__ == '__main__':
    build()
