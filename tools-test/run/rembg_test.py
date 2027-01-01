import sys, pathlib, time, traceback
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common
from PIL import Image, ImageDraw

TID = 'rembg'
NAME = 'rembg'
CAT = 'تحرير صور'
WHAT = 'إزالة خلفية أي صورة بضغطة — صور منتجات، ستيكرز، تركيب.'

def main():
    t0 = time.time()
    out = common.outdir(TID)
    src = common.ASSETS / 'rembg-input.jpg'
    if not src.exists() or src.stat().st_size < 5000:
        img = Image.new('RGB', (900, 900), (230, 235, 245))
        d = ImageDraw.Draw(img)
        d.ellipse([250, 150, 650, 750], fill=(250, 200, 40))
        d.rectangle([380, 60, 520, 200], fill=(70, 110, 60))
        img.save(src)
    inp = Image.open(src).convert('RGB')
    inp.thumbnail((1024, 1024))
    from rembg import remove, new_session
    session = new_session('u2net')
    cut = remove(inp, session=session)
    cut.save(out / 'cutout.png')
    W, H = 1080, 1920
    comp = Image.new('RGB', (W, H), (8, 12, 22))
    common.draw_ar(comp, (540, 60), 'قبل', 72, (255, 255, 255))
    before = inp.resize((900, int(900 * inp.height / inp.width)))
    comp.paste(before, ((W - 900) // 2, 170))
    common.draw_ar(comp, (540, 1090), 'بعد (الخلفية انمسحت)', 64, (255, 255, 255))
    cb = Image.new('RGB', (900, 700), (40, 46, 60))
    dc = ImageDraw.Draw(cb)
    for y in range(0, 700, 40):
        for x in range(0, 900, 40):
            if (x // 40 + y // 40) % 2 == 0:
                dc.rectangle([x, y, x + 39, y + 39], fill=(56, 64, 82))
    fg = cut.copy()
    fg.thumbnail((900, 700))
    px = (900 - fg.width) // 2; py = (700 - fg.height) // 2
    cb.paste(fg, (px, py), fg if fg.mode == 'RGBA' else None)
    comp.paste(cb, ((W - 900) // 2, 1190))
    comp.save(out / 'rembg.png')
    alpha = cut.split()[-1]
    hist = alpha.histogram()
    transparent = sum(hist[:20])
    total = cut.width * cut.height
    pct = round(100 * transparent / total, 1)
    common.emit(TID, True, NAME, CAT, WHAT,
                f"مسح الخلفية من صورة {inp.width}×{inp.height} — {pct}% من الصورة صار شفاف — الوقت {time.time()-t0:.0f} ث.",
                media=[{'type': 'image', 'file': 'rembg.png'}],
                extra={'الشفاف': f"{pct}%", 'الحجم': f"{cut.width}×{cut.height}", 'الموديل': 'u2net'},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('rembg', False, 'rembg', 'تحرير صور', 'إزالة خلفية الصور.', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
