#!/usr/bin/env python3
# madrid-mg: fetch real club crests (repo assets) + free-licensed player/coach photos
# (Wikipedia lead image -> Wikimedia Commons), crop face-centred 360x360 webp, write credits + contact sheet.
import os, sys, io, re, json, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
MG = os.path.dirname(HERE)
ROOT = os.path.dirname(MG)  # repo root: <root>/madrid-mg/tools/fetch_media.py
MEDIA = os.path.join(MG, 'media')
LOGOS_SRC = os.path.join(ROOT, 'football-zero', 'logos')
UA = 'PallyMadridMG/1.0 (https://github.com/samskatim-dev/harat-syria; samskatim@gmail.com)'
API_W = 'https://en.wikipedia.org/w/api.php'
API_C = 'https://commons.wikimedia.org/w/api.php'
API_D = 'https://www.wikidata.org/w/api.php'
FORCE = '--force' in sys.argv
SIZE = 360


def http_get(url, binary=False):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
    last = None
    for i in range(5):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                data = r.read()
            return data if binary else data.decode('utf-8')
        except Exception as e:
            last = e
            code = getattr(e, 'code', None)
            time.sleep((2 + 2 * i) * (2 if code == 429 else 1))
    raise RuntimeError('GET failed %s: %s' % (url[:140], last))


def api(url, params):
    qs = urllib.parse.urlencode(params)
    return json.loads(http_get(url + '?' + qs))


def strip_html(s):
    s = re.sub(r'<[^>]+>', '', s or '')
    s = s.replace('&amp;', '&').replace('&#039;', "'").replace('&quot;', '"')
    return re.sub(r'\s+', ' ', s).strip()


def clampf(x, a, b):
    return a if x < a else (b if x > b else x)


def process_logos(credits):
    from PIL import Image
    for key, fn in (('rm', 'realmadrid.png'), ('fcb', 'barcelona.png')):
        src = os.path.join(LOGOS_SRC, fn)
        out = os.path.join(MEDIA, key + '.webp')
        if not os.path.exists(src):
            print('logo source missing:', src)
            continue
        if os.path.exists(out) and os.path.getsize(out) > 2000 and not FORCE:
            credits['logos'][key] = {'file': 'football-zero/logos/' + fn, 'note': 'club crest (repo asset)'}
            print('logo cached', key)
            continue
        im = Image.open(src).convert('RGBA')
        bb = im.split()[3].getbbox()  # trim transparent border
        if bb:
            im = im.crop(bb)
        m = max(6, int(max(im.size) * 0.015))
        canvas = Image.new('RGBA', (im.width + 2 * m, im.height + 2 * m), (0, 0, 0, 0))
        canvas.paste(im, (m, m))
        im = canvas
        if max(im.size) > 420:
            r = 420.0 / max(im.size)
            im = im.resize((max(1, int(im.width * r)), max(1, int(im.height * r))), Image.LANCZOS)
        im.save(out, 'WEBP', quality=92, method=6)
        credits['logos'][key] = {'file': 'football-zero/logos/' + fn, 'note': 'club crest (repo asset)', 'size': list(im.size)}
        print('logo', key, im.size, os.path.getsize(out))


_FACE = None
_FACE_TRIED = False


def _face_clf():
    """OpenCV haar cascade if the installed opencv has it; else None (fallback crop)."""
    global _FACE, _FACE_TRIED
    if _FACE_TRIED:
        return _FACE
    _FACE_TRIED = True
    try:
        import cv2
    except Exception as e:
        print('  face_detect: cv2 import failed (%s) - fallback crop' % e)
        return None
    try:
        data = getattr(cv2, 'data', None)
        hc = getattr(data, 'haarcascades', None)
        cc = getattr(cv2, 'CascadeClassifier', None) or getattr(getattr(cv2, 'objdetect', None), 'CascadeClassifier', None)
        if not hc or cc is None:
            print('  face_detect: CascadeClassifier/haarcascades missing in cv2 %s - fallback crop' % getattr(cv2, '__version__', '?'))
            return None
        xml = os.path.join(hc, 'haarcascade_frontalface_default.xml')
        if not os.path.exists(xml):
            print('  face_detect: cascade xml missing - fallback crop')
            return None
        clf = cc(xml)
        if clf is None or (hasattr(clf, 'empty') and clf.empty()) or not hasattr(clf, 'detectMultiScale'):
            print('  face_detect: cascade failed to load - fallback crop')
            return None
        _FACE = clf
    except Exception as e:
        print('  face_detect: classifier setup failed (%s) - fallback crop' % e)
        _FACE = None
    return _FACE


def face_detect(img):
    try:
        import cv2, numpy as np
    except Exception:
        return None
    clf = _face_clf()
    if clf is None:
        return None
    try:
        W, H = img.size
        arr = np.array(img)
        gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
        gray = cv2.equalizeHist(gray)
        faces = clf.detectMultiScale(gray, scaleFactor=1.08, minNeighbors=5, minSize=(max(26, int(min(W, H) * 0.05)),) * 2)
    except Exception as e:
        print('  face_detect: detect failed (%s) - fallback crop' % e)
        return None
    if len(faces) == 0:
        faces = clf.detectMultiScale(gray, scaleFactor=1.05, minNeighbors=3, minSize=(22, 22))
    if len(faces) == 0:
        return None
    # drop false positives in the bottom band (ties/suit/collar), e.g. suit portraits
    cand = [f for f in faces if (f[1] + f[3] / 2.0) < H * 0.72]
    if not cand:
        return None
    # prefer a large face near the horizontal centre and upper-middle of the frame
    def score(f):
        fx, fy, fw, fh = f
        cx = fx + fw / 2.0
        cy = fy + fh / 2.0
        return fw * fh - 0.10 * abs(cx - W / 2.0) - 0.08 * abs(cy - H * 0.36)
    return max(cand, key=score)


def crop_square(img):
    """img: PIL RGB -> (360x360 PIL, mode, box)."""
    from PIL import Image
    W, H = img.size
    best = face_detect(img)
    if best is not None:
        mode = 'face'
        fx, fy, fw, fh = [int(v) for v in best]
        side = int(fh * 2.75)
        side = min(side, W, H)
        cx = fx + fw / 2.0
        left = int(clampf(cx - side / 2.0, 0, W - side))
        top = int(clampf(fy - fh * 0.55, 0, H - side))
        box = (left, top, left + side, top + side)
    else:
        mode = 'fallback'
        side = int(min(W, H) * 0.74)
        left = int((W - side) / 2)
        top = int(H * 0.03)
        if top + side > H:
            top = H - side
        box = (left, top, left + side, top + side)
    c = img.crop(box).resize((SIZE, SIZE), Image.LANCZOS)
    return c, mode, [int(v) for v in box]


def resolve_pageimage(wiki):
    d = api(API_W, {'action': 'query', 'redirects': 1, 'titles': wiki,
                    'prop': 'pageimages', 'piprop': 'original|name', 'format': 'json'})
    pages = d.get('query', {}).get('pages', {})
    for pid, pg in pages.items():
        if 'missing' in pg:
            continue
        name = pg.get('pageimage')
        if name:
            return name, pg.get('title')
    return None, None


def wikidata_p18(wiki):
    try:
        d = api(API_W, {'action': 'query', 'redirects': 1, 'titles': wiki, 'prop': 'pageprops', 'format': 'json'})
        for pid, pg in d.get('query', {}).get('pages', {}).items():
            q = (pg.get('pageprops') or {}).get('wikibase_item')
            if not q:
                continue
            wd = api(API_D, {'action': 'wbgetclaims', 'entity': q, 'property': 'P18', 'format': 'json'})
            claims = wd.get('claims', {}).get('P18', [])
            if claims:
                return claims[0]['mainsnak']['datavalue']['value']
    except Exception as e:
        print('  wikidata fail', e)
    return None


def commons_info(file_name):
    d = api(API_C, {'action': 'query', 'titles': 'File:' + file_name, 'prop': 'imageinfo',
                    'iiprop': 'url|size|extmetadata', 'iiurlwidth': 900, 'format': 'json'})
    pages = d.get('query', {}).get('pages', {})
    for pid, pg in pages.items():
        ii = (pg.get('imageinfo') or [None])[0]
        if ii:
            return ii
    return None


def main():
    os.makedirs(MEDIA, exist_ok=True)
    credits_path = os.path.join(MEDIA, 'credits.json')
    credits = {'logos': {}, 'players': []}
    if os.path.exists(credits_path):
        try:
            credits = json.load(open(credits_path, encoding='utf-8'))
        except Exception:
            pass
    old_by_id = {p.get('id'): p for p in credits.get('players', [])}

    process_logos(credits)

    pts = json.load(open(os.path.join(MEDIA, 'players.json'), encoding='utf-8'))
    out_players = []
    for i, pt in enumerate(pts):
        pid = pt['id']
        out = os.path.join(MEDIA, pid + '.webp')
        if not FORCE and os.path.exists(out) and os.path.getsize(out) > 3000 and pid in old_by_id:
            out_players.append(old_by_id[pid])
            print('cached', pid)
            continue
        print('fetch', pid, pt['name'])
        try:
            fname, title = resolve_pageimage(pt['wiki'])
            if not fname:
                fname = wikidata_p18(pt['wiki'])
            if not fname:
                print('  no image found for', pt['wiki'])
                continue
            ii = commons_info(fname)
            if not ii:
                print('  not on commons:', fname)
                continue
            url = ii.get('thumburl') or ii.get('url')
            data = http_get(url, binary=True)
            from PIL import Image
            im0 = Image.open(io.BytesIO(data))
            if im0.mode in ('RGBA', 'LA', 'P'):
                im0 = im0.convert('RGBA')
                bg = Image.new('RGB', im0.size, (16, 22, 44))
                bg.paste(im0, mask=im0.split()[3])
                img = bg
            else:
                img = im0.convert('RGB')
            sq, mode, box = crop_square(img)
            sq.save(out, 'WEBP', quality=80, method=6)
            em = ii.get('extmetadata') or {}
            def g(k):
                v = em.get(k) or {}
                return strip_html(v.get('value', ''))
            credit = {
                'id': pid, 'ar': pt.get('ar'), 'name': pt.get('name'), 'wiki': title or pt['wiki'],
                'file': fname,
                'artist': g('Artist') or g('Credit'),
                'license': g('LicenseShortName'),
                'license_url': g('LicenseUrl'),
                'source': ii.get('descriptionurl'),
                'source_img': url,
                'crop': mode, 'box': box, 'orig': list(img.size),
            }
            out_players.append(credit)
            print('  ok', fname, mode, img.size, os.path.getsize(out))
        except Exception as e:
            print('  FAIL', pid, repr(e)[:200])
            if pid in old_by_id:
                out_players.append(old_by_id[pid])
        time.sleep(0.5)
    credits['players'] = out_players
    json.dump(credits, open(credits_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    # CREDITS.md
    lines = ['# Madrid x Barcelona 2027 - Motion Graphics Credits', '',
             '## Club crests',
             '- Real Madrid CF crest: football-zero/logos/realmadrid.png (repo asset, processed to 420px webp)',
             '- FC Barcelona crest: football-zero/logos/barcelona.png (repo asset, processed to 420px webp)', '',
             '## Player and coach photos',
             'All photos are free-licensed files from Wikimedia Commons, face-cropped to 360x360 for the card portraits.', '',
             '| id | person | Commons file | author | licence | source |',
             '|---|---|---|---|---|---|']
    for c in out_players:
        lines.append('| %s | %s | %s | %s | %s | %s |' % (
            c.get('id', ''), c.get('name', ''), c.get('file', ''), (c.get('artist') or '').replace('|', '/')[:90],
            c.get('license', ''), c.get('source', '')))
    io.open(os.path.join(MG, 'CREDITS.md'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')

    # contact sheet for review (6 cols)
    try:
        from PIL import Image, ImageDraw
        cols, tile = 6, 150
        rows = (len(pts) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * tile, rows * (tile + 18)), (14, 14, 20))
        dr = ImageDraw.Draw(sheet)
        for i, pt in enumerate(pts):
            f = os.path.join(MEDIA, pt['id'] + '.webp')
            x = (i % cols) * tile
            y = (i // cols) * (tile + 18)
            if os.path.exists(f):
                im = Image.open(f).convert('RGB').resize((tile, tile), Image.LANCZOS)
                sheet.paste(im, (x, y))
            dr.text((x + 3, y + tile + 3), pt['id'], fill=(255, 220, 120))
        sheet.save(os.path.join(MEDIA, 'sheet.jpg'), 'JPEG', quality=85)
        print('sheet ok')
    except Exception as e:
        print('sheet fail', e)

    have = len([p for p in out_players if os.path.exists(os.path.join(MEDIA, p['id'] + '.webp'))])
    print('DONE players=%d/%d' % (have, len(pts)))


if __name__ == '__main__':
    main()
