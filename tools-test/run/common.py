import json, pathlib, subprocess, sys, time

ROOT = pathlib.Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'tools-test' / 'assets'
FONT_BOLD = ASSETS / 'Amiri-Bold.ttf'
FONT_REG = ASSETS / 'Amiri-Regular.ttf'

def outdir(tid):
    p = pathlib.Path('dist') / tid
    p.mkdir(parents=True, exist_ok=True)
    return p

def emit(tid, ok, name, category, what, note, media=None, extra=None, seconds=None, link=None):
    data = {
        'id': tid, 'name': name, 'category': category, 'what': what,
        'ok': ok, 'note': note, 'media': media or [], 'extra': extra or {},
    }
    if seconds is not None:
        data['seconds'] = round(float(seconds), 1)
    if link:
        data['link'] = link
    (outdir(tid) / 'result.json').write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
    print('[RESULT]', tid, ok, str(note)[:200], flush=True)

def run(cmd, cwd=None, timeout=900, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    if check and r.returncode != 0:
        msg = ((r.stderr or '') + '\n' + (r.stdout or ''))[-900:]
        raise RuntimeError(f"exit {r.returncode}: {' '.join(str(c) for c in cmd)[:220]} :: {msg.strip()}")
    return r

def probe(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', str(path)], capture_output=True, text=True)
    try:
        d = json.loads(r.stdout or '{}')
    except Exception:
        return {}
    v = next((s for s in d.get('streams', []) if s.get('codec_type') == 'video'), {})
    a = next((s for s in d.get('streams', []) if s.get('codec_type') == 'audio'), {})
    f = d.get('format', {})
    out = {'duration': round(float(f.get('duration', 0) or 0), 2), 'size_kb': round(int(f.get('size', 0) or 0) / 1024)}
    if v:
        out.update({'width': v.get('width'), 'height': v.get('height'), 'fps': v.get('r_frame_rate'), 'vcodec': v.get('codec_name'), 'frames': v.get('nb_frames')})
    if a:
        out.update({'acodec': a.get('codec_name'), 'sample_rate': a.get('sample_rate')})
    return out

def poster(video, jpg, t=2.5):
    run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-ss', str(t), '-i', str(video), '-frames:v', '1', '-q:v', '2', str(jpg)])

def ar(text):
    try:
        import arabic_reshaper
        from bidi.algorithm import get_display
        return get_display(arabic_reshaper.reshape(text))
    except Exception:
        return text

def font(size, bold=True):
    from PIL import ImageFont
    return ImageFont.truetype(str(FONT_BOLD if bold else FONT_REG), size)

def make_bg(path, w=1080, h=1920):
    from PIL import Image, ImageDraw, ImageFilter
    img = Image.new('RGB', (w, h), (7, 11, 22))
    d = ImageDraw.Draw(img)
    c0 = (7, 11, 22); c1 = (20, 38, 82)
    for y in range(h):
        k = y / (h - 1)
        d.line([(0, y), (w, y)], fill=(int(c0[0] + (c1[0] - c0[0]) * k), int(c0[1] + (c1[1] - c0[1]) * k), int(c0[2] + (c1[2] - c0[2]) * k)))
    glow = Image.new('RGB', (w, h), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([w // 2 - 420, 300, w // 2 + 420, 1140], fill=(18, 52, 120))
    glow = glow.filter(ImageFilter.GaussianBlur(180))
    img = Image.blend(img, glow, 0.45)
    d = ImageDraw.Draw(img)
    for x in range(0, w, 90):
        for y in range(0, h, 90):
            d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(45, 65, 110))
    img.save(path)
    return path

def draw_ar(img, xy, text, size, fill=(255, 255, 255), bold=True, anchor='ma'):
    from PIL import ImageDraw, features
    d = ImageDraw.Draw(img)
    f = font(size, bold)
    try:
        if features.check('raqm'):
            d.text(xy, text, font=f, fill=fill, anchor=anchor, direction='rtl', language='ar')
            return img
    except Exception:
        pass
    d.text(xy, ar(text), font=f, fill=fill, anchor=anchor)
    return img
