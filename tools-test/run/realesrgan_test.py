import sys, pathlib, time, traceback, importlib.util
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import common
from PIL import Image, ImageDraw

TID = 'Real-ESRGAN'
NAME = 'Real-ESRGAN'
CAT = 'تحرير صور'
WHAT = 'رفع دقة الصور ×4 وترميم التفاصيل — يشتغل على CPU بس بطيء.'

def patch_basicsr():
    spec = importlib.util.find_spec('basicsr')
    if not spec or not spec.origin:
        return
    root = pathlib.Path(spec.origin).parent
    p = root / 'data' / 'degradations.py'
    if p.exists():
        t = p.read_text(encoding='utf-8')
        t2 = t.replace('from torchvision.transforms.functional_tensor import rgb_to_grayscale',
                       'from torchvision.transforms.functional import rgb_to_grayscale')
        if t2 != t:
            p.write_text(t2, encoding='utf-8')

def main():
    t0 = time.time()
    out = common.outdir(TID)
    weights = common.ASSETS / 'RealESRGAN_x4plus.pth'
    if not weights.exists() or weights.stat().st_size < 10_000_000:
        common.run(['curl', '-fsSL', '--retry', '3', '-o', str(weights),
                    'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth'])
    small = Image.new('RGB', (270, 480), (10, 16, 32))
    d = ImageDraw.Draw(small)
    for y in range(480):
        k = y / 479
        d.line([(0, y), (270, y)], fill=(int(10 + 30 * k), int(16 + 40 * k), int(32 + 80 * k)))
    d.ellipse([60, 90, 210, 240], fill=(14, 165, 233))
    d.rectangle([70, 280, 200, 400], fill=(245, 158, 11))
    d.text((70, 40), 'TT', font=common.font(42), fill=(255, 255, 255))
    small.save(out / 'input-small.png')
    patch_basicsr()
    import numpy as np
    from basicsr.archs.rrdbnet_arch import RRDBNet
    from realesrgan import RealESRGANer
    model = RRDBNet(num_in_ch=3, num_out_ch=3, num_feat=64, num_block=23, num_grow_ch=32, scale=4)
    upsampler = RealESRGANer(scale=4, model_path=str(weights), model=model, tile=128, tile_pad=10, pre_pad=10, half=False)
    arr = np.array(small)[:, :, ::-1].copy()
    result, _ = upsampler.enhance(arr, outscale=4)
    big = Image.fromarray(result[:, :, ::-1])
    big.save(out / 'realesrgan.png')
    comp = Image.new('RGB', (1080, 1920), (8, 12, 22))
    common.draw_ar(comp, (540, 50), 'Real-ESRGAN ×4 على CPU', 76, (255, 255, 255))
    common.draw_ar(comp, (280, 180), 'قبل', 56, (147, 197, 253))
    common.draw_ar(comp, (800, 180), 'بعد', 56, (147, 197, 253))
    comp.paste(small.resize((480, 853), Image.NEAREST), (40, 280))
    comp.paste(big.resize((480, 853)), (560, 280))
    crop = big.crop((240, 400, 840, 784)).resize((1000, 640))
    comp.paste(crop, (40, 1210))
    comp.save(out / 'realesrgan-compare.png')
    common.emit(TID, True, NAME, CAT, WHAT,
                f"رفع 270×480 → {big.width}×{big.height} بجودة ×4 على CPU — الوقت {time.time()-t0:.0f} ث.",
                media=[{'type': 'image', 'file': 'realesrgan-compare.png'}, {'type': 'image', 'file': 'realesrgan.png'}],
                extra={'الدخل': '270×480', 'الناتج': f"{big.width}×{big.height}", 'الموديل': 'RealESRGAN_x4plus', 'الوقت': f"{time.time()-t0:.0f} ث"},
                seconds=time.time() - t0)

try:
    main()
except Exception as e:
    common.emit('Real-ESRGAN', False, 'Real-ESRGAN', 'تحرير صور', 'رفع دقة الصور ×4.', f"فشل: {type(e).__name__}: {e}"[:500])
    traceback.print_exc()
