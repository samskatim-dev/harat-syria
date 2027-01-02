import json, pathlib, shutil, html, datetime, urllib.request

MT = pathlib.Path('motion-test')
MEDIA = MT / 'media'
COLLECTED = pathlib.Path('collected')

ORDER = ['gsap', 'animejs', 'motion', 'motion-canvas', 'remotion', 'revideo', 'pixi', 'konva', 'lottie', 'typed']

FALLBACK = {
    'gsap': ('GSAP + SplitText', 'مكتبة موشن (DOM)', 'greensock/GSAP', 'GSAP Standard — مجانية تجارياً'),
    'animejs': ('Anime.js v4', 'مكتبة موشن (DOM)', 'juliangarnier/anime', 'MIT'),
    'motion': ('Motion (motion.dev)', 'مكتبة موشن (DOM)', 'motiondivision/motion', 'MIT'),
    'motion-canvas': ('Motion Canvas', 'فيديو بالكود (TypeScript)', 'motion-canvas/motion-canvas', 'MIT'),
    'remotion': ('Remotion', 'فيديو بالكود (React)', 'remotion-dev/remotion', 'مجاني للفرق ≤٣'),
    'revideo': ('Revideo', 'فيديو بالكود (TypeScript)', 'midrender/revideo', 'MIT'),
    'pixi': ('PixiJS v8', 'محرك 2D (WebGL)', 'pixijs/pixijs', 'MIT'),
    'konva': ('Konva', 'مكتبة 2D (Canvas)', 'konvajs/konva', 'MIT'),
    'lottie': ('Lottie (lottie-web)', 'مشغّل أنيميشن (After Effects)', 'airbnb/lottie-web', 'MIT'),
    'typed': ('Typed.js', 'مكتبة كتابة (typing)', 'mattboldt/typed.js', 'MIT'),
}

REFS = [
    {'id': 'hyperframes', 'name': 'HyperFrames', 'category': 'فيديو بالكود (HTML+GSAP)',
     'what': 'إطار من HeyGen يحوّل HTML+GSAP إلى MP4 بـ Chrome وffmpeg — جرّبناه قبل بـ٨ ثواني عربي فخم.',
     'license': 'Apache-2.0', 'repo': 'heygen-com/hyperframes', 'ok': True,
     'note': 'مجرّب من قبل: 1080×1920 · 8 ث · نص عربي Lalezar/Cairo · خط عربي RTL صح · رندر ~٢٣ ث.',
     'verdict': 'الأنسب إلنا حالياً: نفس ستايل GSAP + رندر جاهز بأمر واحد.', 'best_for': 'فيديوهات الكود الفخمة عندنا',
     'media': [{'type': 'video', 'file': 'hyperframes.mp4', 'poster': 'hyperframes.jpg'}],
     'link': 'https://samskatim-dev.github.io/harat-syria/hf-test/',
     'source_mp4': 'hf-test/media/hf-test-1080x1920.mp4', 'source_jpg': 'hf-test/media/poster.jpg'},
    {'id': 'manim', 'name': 'Manim', 'category': 'أنيميشن شرح (Python)',
     'what': 'أنيميشن رياضيات وشرح بالكود (Python) بستايل 3Blue1Brown.',
     'license': 'MIT', 'repo': 'ManimCommunity/manim', 'ok': True,
     'note': 'مجرّب من قبل بصفحة الأدوات: 1080×1920 · 5 ث · دائرة تتحول مربع + نص عربي Amiri.',
     'verdict': 'حلو للشرح والرياضيات، مش للتايبوغرافي الفخم.', 'best_for': 'مقاطع شرح تعليمية',
     'media': [{'type': 'video', 'file': 'manim.mp4', 'poster': 'manim.jpg'}],
     'link': 'https://samskatim-dev.github.io/harat-syria/tools-test/',
     'source_mp4': 'tools-test/media/manim.mp4', 'source_jpg': 'tools-test/media/manim.jpg'},
]

NOT_TESTED = [
    ('بدها برنامج تصميم (ما بتنفع من الكود لحالها)', ['Theatre.js — الكي فريمز بس من Studio', 'Rive — بدها Rive Editor لملف .riv', 'Lottie (نمط After Effects) — ملفات جاهزة']),
    ('مش للفيديو / قديمة أو جزء من غيرها', ['GSAP ScrollTrigger — سكرول', 'Framer Motion — صارت Motion', 'Popmotion — مهجورة', '@remotion/transitions — بلجن داخل Remotion', 'mo.js — مهجورة (2019)', 'SVG.js — رسم SVG بلا تايم لاين', 'p5.js — creative coding', 'Rough-notation — تعليم على الصور', 'AutoAnimate — انتقالات DOM', 'Splitting.js — تقسيم نص بس', 'Three.js — 3D (مجرّب بصفحة الأدوات)']),
]


def gh_stars(repo):
    try:
        req = urllib.request.Request('https://api.github.com/repos/' + repo, headers={'User-Agent': 'pally'})
        d = json.loads(urllib.request.urlopen(req, timeout=15).read().decode())
        return d.get('stargazers_count')
    except Exception:
        return None


def copy_media(src_dir, r):
    MEDIA.mkdir(parents=True, exist_ok=True)
    for m in r.get('media', []):
        s = src_dir / pathlib.Path(m['file']).name
        if s.exists():
            shutil.copy(s, MEDIA / pathlib.Path(m['file']).name)
        else:
            m['file'] = None
    r['media'] = [m for m in r.get('media', []) if m.get('file')]


def load_all():
    items = {}
    if COLLECTED.exists():
        for d in sorted(COLLECTED.iterdir()):
            rj = d / 'result.json'
            if d.is_dir() and rj.exists():
                try:
                    r = json.loads(rj.read_text(encoding='utf-8'))
                except Exception:
                    continue
                copy_media(d, r)
                items[r.get('id', d.name)] = r
    for tid in ORDER:
        if tid not in items:
            nm, cat, repo, lic = FALLBACK.get(tid, (tid, '', '', ''))
            items[tid] = {'id': tid, 'name': nm, 'category': cat, 'what': '', 'license': lic, 'repo': repo,
                          'ok': False, 'note': 'ما وصلت نتيجة — الوظيفة يمكن فشلت قبل ما تسجّل.', 'media': [], 'extra': {}}
    ordered = [items[t] for t in ORDER]
    return ordered


def media_html(m):
    f = html.escape(m['file'])
    poster = f' poster="{html.escape(m["poster"])}"' if m.get('poster') else ''
    return f'<video src="media/{f}"{poster} controls muted loop playsinline preload="metadata"></video>'


def card_html(r, ranked=False):
    ok = r.get('ok')
    badge = '<span class="pill ok">✅ نجحت</span>' if ok is True else '<span class="pill bad">❌ فشلت</span>'
    media = ''.join(media_html(m) for m in r.get('media', []))
    medblock = f'<div class="media">{media}</div>' if media else ''
    extra = ''.join('<span class="kv"><b>%s</b> %s</span>' % (html.escape(str(k)), html.escape(str(v))) for k, v in (r.get('extra') or {}).items() if v not in (None, '', '?'))
    repo = r.get('repo')
    st = r.get('stars')
    star = '<span class="kv"><b>⭐</b> %s</span>' % f'{st:,}' if st else ''
    repo_link = '<a class="link" href="https://github.com/%s" target="_blank" rel="noopener" dir="ltr">github.com/%s ↗</a>' % (html.escape(repo), html.escape(repo)) if repo else ''
    page = '<a class="link" href="%s" target="_blank" rel="noopener">صفحة التيست ↗</a>' % html.escape(r['link']) if r.get('link') else ''
    verdict = '<p class="verdict">%s</p>' % html.escape(r.get('verdict', '')) if r.get('verdict') else ''
    best = '<p class="best">%s</p>' % html.escape(r.get('best_for', '')) if r.get('best_for') else ''
    return '''<article class="card%s">
<div class="head"><h3 dir="ltr">%s</h3>%s</div>
<div class="cat">%s</div>
<p class="what">%s</p>
%s
%s
%s
<p class="note">%s</p>
<div class="meta">%s%s%s</div>
<div class="links">%s %s</div>
</article>''' % (' bad' if ok is False else '', html.escape(r.get('name', '')), badge, html.escape(r.get('category', '')),
               html.escape(r.get('what', '')), medblock, verdict, best, html.escape(r.get('note', '')), extra, star,
               ('<span class="kv"><b>الرخصة</b> %s</span>' % html.escape(str(r.get('license'))) if r.get('license') else ''), page, repo_link)


def build():
    items = load_all()
    for r in items:
        if r.get('repo') and not r.get('stars'):
            r['stars'] = gh_stars(r['repo'])
    refs = []
    for r in REFS:
        s_mp4 = pathlib.Path(r['source_mp4']); s_jpg = pathlib.Path(r['source_jpg'])
        if s_mp4.exists():
            MEDIA.mkdir(parents=True, exist_ok=True)
            shutil.copy(s_mp4, MEDIA / r['media'][0]['file'])
            if s_jpg.exists():
                shutil.copy(s_jpg, MEDIA / r['media'][0]['poster'])
            refs.append(r)
    ok_n = sum(1 for r in items if r.get('ok') is True)
    bad_n = sum(1 for r in items if r.get('ok') is False)
    cards = '\n'.join(card_html(r) for r in items)
    ref_cards = '\n'.join(card_html(r) for r in refs)
    ranked = sorted([r for r in items if r.get('ok') is True], key=lambda r: ORDER.index(r['id']))
    untested_html = ''
    for title, names in NOT_TESTED:
        chips = ''.join('<span class="chip" dir="ltr">%s</span>' % html.escape(n) for n in names)
        untested_html += '<div class="ubox"><h4>%s</h4><div class="chips">%s</div></div>' % (html.escape(title), chips)
    day = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    page = '''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>أقوى مكتبات الموشن من GitHub — تست ٥ ثواني لكل وحدة</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#070403;color:#e9dccf;font-family:system-ui,'Segoe UI',Tahoma,Arial,sans-serif;line-height:1.55}
.wrap{max-width:1180px;margin:0 auto;padding:28px 16px 70px}
h1{font-size:30px;margin:0 0 6px;color:#f6e7d3}
.sub{color:#a68a72;font-size:14px;margin-bottom:18px}
.stats{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:22px}
.stat{background:#160c08;border:1px solid #3a2114;border-radius:12px;padding:8px 14px;font-size:14px}
.stat b{color:#f3c07a;font-size:18px;margin-inline-start:6px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px}
.card{background:linear-gradient(180deg,#1a0e09,#120a07);border:1px solid #3a2114;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:8px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.card.bad{border-color:#5b1f2a;background:linear-gradient(180deg,#1a0b0d,#120708)}
.head{display:flex;justify-content:space-between;align-items:center;gap:8px}
.head h3{margin:0;font-size:19px;color:#f6e7d3}
.pill{font-size:12px;border-radius:999px;padding:2px 10px;font-weight:700;white-space:nowrap}
.pill.ok{background:#1d3a24;color:#7fe39a;border:1px solid #2f6b45}
.pill.bad{background:#3b1220;color:#fb7185;border:1px solid #7f2840}
.cat{font-size:12px;color:#e0a76a}
.what{margin:0;font-size:14px;color:#cdb9a4}
.media{background:#050302;border-radius:12px;overflow:hidden;display:flex;justify-content:center;padding:4px}
.media video{max-height:460px;width:auto;max-width:100%%;border-radius:10px;background:#000}
.verdict{margin:0;font-size:14px;color:#f3d9b8;background:#1d110b;border-right:3px solid #d98a4a;padding:6px 10px;border-radius:8px}
.best{margin:0;font-size:12.5px;color:#a68a72}
.note{margin:0;font-size:13px;color:#cbb7a1}
.meta{display:flex;flex-wrap:wrap;gap:6px}
.kv{font-size:11.5px;background:#22140d;border:1px solid #3a2114;border-radius:8px;padding:2px 8px;color:#c9b29c}
.kv b{color:#f3c07a;font-weight:600;margin-inline-end:4px}
.links{display:flex;gap:12px;flex-wrap:wrap}
.link{font-size:13px;color:#f0a862;text-decoration:none}
.sec-title{margin:36px 0 12px;font-size:21px;color:#f6e7d3}
.ubox{background:#120b09;border:1px solid #2c1a11;border-radius:14px;padding:14px;margin-bottom:12px}
.ubox h4{margin:0 0 10px;font-size:15px;color:#e0a76a}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{font-size:12px;background:#1b100b;border:1px solid #3a2114;border-radius:999px;padding:3px 10px;color:#b79c85}
.foot{margin-top:28px;color:#7a6553;font-size:12.5px}
</style>
</head>
<body>
<div class="wrap">
<h1>أقوى مكتبات الموشن من GitHub — تست ٥ ثواني لكل وحدة</h1>
<div class="sub">كل مكتبة انجرّبت لحالها بمشروع معزول ونفس المشهد: تايبوغرافي عربي فخم (داكن نحاسي/أحمر) + انتقال + حركة فخمة — ١٠٨٠×١٩٢٠ · ٥ ثواني · ٣٠ فريم/ث — على GitHub Actions — %s</div>
<div class="stats">
<span class="stat">مجرّبة<b>%d</b></span>
<span class="stat">نجحت<b style="color:#7fe39a">%d</b></span>
<span class="stat">فشلت<b style="color:#fb7185">%d</b></span>
</div>
<h2 class="sec-title">المكتبات — من الأقوى للأضعف</h2>
<div class="grid">
%s
</div>
<h2 class="sec-title">جرّبناهم قبل كمان</h2>
<div class="grid">
%s
</div>
<h2 class="sec-title">ما انجرّبت ليش</h2>
%s
<div class="foot">المصدر: motion-test/ بالريبو harat-syria — كل بطاقة إلها مشروع ونتيجة JSON وفيديو. رمز الفيديو ٥ ثواني لكل مكتبة: فتحية، انتقال وايب، ولقطة ختامية ذهبية.</div>
</div>
</body>
</html>''' % (day, ok_n + bad_n, ok_n, bad_n, cards, ref_cards, untested_html)
    MT.mkdir(parents=True, exist_ok=True)
    (MT / 'index.html').write_text(page, encoding='utf-8')
    (MT / 'results.json').write_text(json.dumps({'items': items, 'refs': refs}, ensure_ascii=False, indent=2), encoding='utf-8')
    print('PAGE built: %d cards ok=%d fail=%d refs=%d' % (len(items), ok_n, bad_n, len(refs)))


if __name__ == '__main__':
    build()
