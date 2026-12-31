#!/usr/bin/env python3
"""arena-messi-cr7 v2 — fetch real club crests + real player photos.

Crests: 4 from the repo (football-zero/logos) + 6 from Wikipedia file pages.
Players: Messi + Ronaldo lead photos from Wikimedia Commons, face-cropped square.
Writes arena-messi-cr7/assets/*.webp, assets/credits.json and CREDITS.md.
Missing files never crash the build: the page falls back to a drawn badge.
"""
import os, sys, io, re, json, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ARENA = os.path.dirname(HERE)
ROOT = os.path.dirname(ARENA)
MEDIA = os.path.join(ARENA, 'assets')
LOGOS = os.path.join(ROOT, 'football-zero', 'logos')
UA = 'PallyArenaCR7/1.0 (https://github.com/samskatim-dev/harat-syria; samskatim@gmail.com)'
API_EN = 'https://en.wikipedia.org/w/api.php'
API_COM = 'https://commons.wikimedia.org/w/api.php'

REPO_CRESTS = [('bar', 'barcelona.png'), ('rm', 'realmadrid.png'), ('mu', 'manutd.png'), ('juv', 'juventus.png')]
WIKI_CRESTS = [
    ('psg', 'File:Paris Saint-Germain F.C..svg', 'Paris Saint-Germain FC'),
    ('mia', 'File:Inter Miami CF logo.svg', 'Inter Miami CF'),
    ('arg', 'File:Argentina national football team logo.svg', 'Argentina national football team'),
    ('por', 'File:Portugal national football team logo.svg', 'Portugal national football team'),
    ('nas', 'File:Nassr FC Logo.svg', 'Al-Nassr FC'),
    ('ahl', 'File:Al Ahli Saudi FC logo.svg', 'Al-Ahli Saudi FC'),
]
PLAYERS = [
    ('m', 'File:Leo Messi Argentina v Egypt 7 July 2026-1.jpg', 'Lionel Messi'),
    ('r', 'File:Cristiano Ronaldo Croatia v Portugal 2 July 2026-075 (cropped).jpg', 'Cristiano Ronaldo'),
]


def http_get(url, binary=False):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
    last = None
    for i in range(4):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                data = r.read()
            return data if binary else data.decode('utf-8')
        except Exception as e:
            last = e
            time.sleep(2 + 3 * i)
    raise RuntimeError('GET failed %s: %s' % (url[:140], last))


def api(url, params):
    return json.loads(http_get(url + '?' + urllib.parse.urlencode(params)))


def strip_html(s):
    s = re.sub(r'<[^>]+>', '', s or '')
    s = s.replace('&amp;', '&').replace('&#039;', "'").replace('&quot;', '"')
    return re.sub(r'\s+', ' ', s).strip()


def file_info(api_url, title, width):
    """imageinfo (url + extmetadata) for a File: title; returns dict or None."""
    for base in (api_url, API_COM if api_url == API_EN else API_EN):
        try:
            d = api(base, {'action': 'query', 'titles': title, 'prop': 'imageinfo',
                           'iiprop': 'url|size|extmetadata', 'iiurlwidth': width, 'format': 'json'})
            pages = d.get('query', {}).get('pages', {})
            for pid, pg in pages.items():
                ii = (pg.get('imageinfo') or [None])[0]
                if ii and (ii.get('thumburl') or ii.get('url')):
                    return ii, base
        except Exception as e:
            print('  info fail', title, str(e)[:120])
        time.sleep(0.4)
    return None, None


def load_image(data):
    from PIL import Image
    im = Image.open(io.BytesIO(data))
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
    else:
        im = im.convert('RGB')
    return im


def trim_resize(im, box, pad_frac=0.04):
    from PIL import Image
    if im.mode == 'RGBA':
        bb = im.split()[3].getbbox()
        if bb:
            im = im.crop(bb)
    m = max(6, int(max(im.size) * pad_frac))
    if im.mode == 'RGBA':
        canvas = Image.new('RGBA', (im.width + 2 * m, im.height + 2 * m), (0, 0, 0, 0))
    else:
        canvas = Image.new('RGB', (im.width + 2 * m, im.height + 2 * m), (255, 255, 255))
    canvas.paste(im, (m, m))
    im = canvas
    if max(im.size) > box:
        r = box / float(max(im.size))
        im = im.resize((max(1, int(im.width * r)), max(1, int(im.height * r))), Image.LANCZOS)
    return im


def save_crest(im, key):
    out = os.path.join(MEDIA, 'crest_%s.webp' % key)
    im = trim_resize(im, 400)
    if im.mode == 'RGBA':
        im.save(out, 'WEBP', quality=92, method=6)
    else:
        im.save(out, 'WEBP', quality=92, method=6)
    return out


_FACE = None
_FACE_TRIED = False


def face_detector():
    global _FACE, _FACE_TRIED
    if _FACE_TRIED:
        return _FACE
    _FACE_TRIED = True
    try:
        import cv2, os as _os
        data = getattr(cv2, 'data', None)
        hc = getattr(data, 'haarcascades', None)
        cc = getattr(cv2, 'CascadeClassifier', None) or getattr(getattr(cv2, 'objdetect', None), 'CascadeClassifier', None)
        if not hc or cc is None:
            print('  face_detect: unavailable, fallback crop')
            return None
        xml = _os.path.join(hc, 'haarcascade_frontalface_default.xml')
        clf = cc(xml)
        if clf is None or (hasattr(clf, 'empty') and clf.empty) or not hasattr(clf, 'detectMultiScale'):
            print('  face_detect: cascade failed, fallback crop'); return None
        _FACE = clf
    except Exception as e:
        print('  face_detect: setup failed (%s)' % e); _FACE = None
    return _FACE


def face_crop_square(im, size=720):
    from PIL import Image
    W, H = im.size
    box = None
    clf = face_detector()
    if clf is not None:
        try:
            import cv2, numpy as np
            rgb = im.convert('RGB')
            arr = np.array(rgb)
            gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
            gray = cv2.equalizeHist(gray)
            faces = clf.detectMultiScale(gray, scaleFactor=1.08, minNeighbors=5, minSize=(max(26, int(min(W, H) * 0.05)),) * 2)
            if len(faces) == 0:
                faces = clf.detectMultiScale(gray, scaleFactor=1.05, minNeighbors=3, minSize=(22, 22))
            if len(faces):
                def score(f):
                    fx, fy, fw, fh = f
                    return fw * fh - 0.10 * abs(fx + fw / 2.0 - W / 2.0) - 0.08 * abs(fy + fh / 2.0 - H * 0.36)
                fx, fy, fw, fh = [int(v) for v in max(faces, key=score)]
                side = min(int(fh * 2.75), W, H)
                left = int(max(0, min(W - side, fx + fw / 2.0 - side / 2.0)))
                top = int(max(0, min(H - side, fy - fh * 0.55)))
                box = (left, top, left + side, top + side)
        except Exception as e:
            print('  face_detect: detect failed (%s)' % e)
    if box is None:
        side = int(min(W, H) * 0.78)
        left = int((W - side) / 2.0)
        top = int(max(0, min(H - side, H * 0.04)))
        box = (left, top, left + side, top + side)
    return im.crop(box).resize((size, size), Image.LANCZOS), box


def main():
    from PIL import Image, ImageDraw
    os.makedirs(MEDIA, exist_ok=True)
    credits = {'crests': {}, 'players': {}, 'when': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
    report = []

    # 1) repo crests
    for key, fn in REPO_CRESTS:
        src = os.path.join(LOGOS, fn)
        try:
            im = Image.open(src)
            im = im.convert('RGBA') if im.mode in ('RGBA', 'LA', 'P') else im.convert('RGB')
            out = save_crest(im, key)
            credits['crests'][key] = {'file': 'football-zero/logos/' + fn, 'source': 'repo asset (Wikimedia crest)', 'size': list(Image.open(out).size)}
            print('repo crest', key, 'OK', os.path.getsize(out))
            report.append('crest %s OK' % key)
        except Exception as e:
            print('repo crest', key, 'FAIL', repr(e)[:160]); report.append('crest %s FAIL' % key)

    # 2) wiki crests
    for key, title, label in WIKI_CRESTS:
        try:
            ii, base = file_info(API_EN, title, 640)
            if not ii:
                print('wiki crest', key, 'MISSING', title); report.append('crest %s MISSING' % key); continue
            url = ii.get('thumburl') or ii.get('url')
            data = http_get(url, binary=True)
            im = load_image(data)
            out = save_crest(im, key)
            em = ii.get('extmetadata') or {}
            def g(k):
                return strip_html((em.get(k) or {}).get('value', ''))
            credits['crests'][key] = {'label': label, 'file': title, 'artist': g('Artist') or g('Credit'), 'license': g('LicenseShortName'),
                                      'license_url': g('LicenseUrl'), 'source': ii.get('descriptionurl'), 'source_img': url, 'size': list(Image.open(out).size)}
            print('wiki crest', key, 'OK', im.size, os.path.getsize(out), '|', g('LicenseShortName'))
            report.append('crest %s OK' % key)
        except Exception as e:
            print('wiki crest', key, 'FAIL', repr(e)[:200]); report.append('crest %s FAIL' % key)
        time.sleep(0.5)

    # 3) player photos
    for key, title, label in PLAYERS:
        try:
            ii, base = file_info(API_COM, title, 1100)
            if not ii:
                print('player', key, 'MISSING', title); report.append('player %s MISSING' % key); continue
            url = ii.get('thumburl') or ii.get('url')
            data = http_get(url, binary=True)
            im = load_image(data)
            if im.mode == 'RGBA':
                bg = Image.new('RGB', im.size, (16, 22, 44)); bg.paste(im, mask=im.split()[3]); im = bg
            else:
                im = im.convert('RGB')
            sq, box = face_crop_square(im, 720)
            out = os.path.join(MEDIA, 'player_%s.webp' % key)
            sq.save(out, 'WEBP', quality=88, method=6)
            em = ii.get('extmetadata') or {}
            def g2(k):
                return strip_html((em.get(k) or {}).get('value', ''))
            credits['players'][key] = {'label': label, 'file': title, 'artist': g2('Artist') or g2('Credit'), 'license': g2('LicenseShortName'),
                                       'license_url': g2('LicenseUrl'), 'source': ii.get('descriptionurl'), 'source_img': url,
                                       'crop_box': [int(v) for v in box], 'orig': list(im.size), 'size': list(sq.size)}
            print('player', key, 'OK', im.size, '->', sq.size, os.path.getsize(out), '|', g2('LicenseShortName'))
            report.append('player %s OK' % key)
        except Exception as e:
            print('player', key, 'FAIL', repr(e)[:200]); report.append('player %s FAIL' % key)
        time.sleep(0.5)

    json.dump(credits, open(os.path.join(MEDIA, 'credits.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    # CREDITS.md
    L = ['# ARENA LIVE v2 — credits (real crests + real player photos)', '',
         'Club crests are the official marks of their clubs and are used here for editorial/commentary comparison; they remain the property of their owners.', '',
         '## Club crests', '', '| key | club | source | file | licence |', '|---|---|---|---|---|']
    for k, c in credits['crests'].items():
        L.append('| %s | %s | %s | %s | %s |' % (k, c.get('label', ''), c.get('source', ''), c.get('file', ''), c.get('license', '')))
    L += ['', '## Player photos (free-licensed, Wikimedia Commons)', '', '| key | person | Commons file | author | licence | source |', '|---|---|---|---|---|---|']
    for k, c in credits['players'].items():
        L.append('| %s | %s | %s | %s | %s | %s |' % (k, c.get('label', ''), c.get('file', ''), (c.get('artist') or '').replace('|', '/')[:90], c.get('license', ''), c.get('source', '')))
    open(os.path.join(ARENA, 'CREDITS.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')

    # contact sheet of fetched media
    try:
        keys = ['crest_' + k for k, _ in REPO_CRESTS] + ['crest_' + k for k, _, _ in WIKI_CRESTS] + ['player_m', 'player_r']
        tile, cols = 150, 5
        rows = (len(keys) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * tile, rows * (tile + 18)), (14, 14, 20))
        dr = ImageDraw.Draw(sheet)
        for i, nm in enumerate(keys):
            f = os.path.join(MEDIA, nm + '.webp')
            x = (i % cols) * tile; y = (i // cols) * (tile + 18)
            if os.path.exists(f):
                im = Image.open(f).convert('RGBA')
                bg = Image.new('RGB', im.size, (30, 30, 44)); bg.paste(im, mask=im.split()[3]); im = bg
                sheet.paste(im.resize((tile, tile), Image.LANCZOS), (x, y))
            dr.text((x + 3, y + tile + 3), nm, fill=(255, 220, 120))
        sheet.save(os.path.join(MEDIA, 'sheet.jpg'), 'JPEG', quality=85)
    except Exception as e:
        print('sheet fail', e)

    print('SUMMARY: ' + '; '.join(report))
    json.dump({'when': credits['when'], 'report': report}, open(os.path.join(MEDIA, 'fetch-report.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
