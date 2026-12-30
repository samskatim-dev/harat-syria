#!/usr/bin/env python3
# madrid-mg build hotfix (idempotent):
#  1) copy madrid-mg/index.html -> madrid-mg/site/index.html when the template is missing (pack.py needs it)
#  2) guard fetch_media.py against opencv without cv2.CascadeClassifier / cv2.data (opencv 5) -> fallback crop
#  3) drop bottom-band face false positives (suit/tie detections) so crops fall back to the headshot box
import os, io

HERE = os.path.dirname(os.path.abspath(__file__))
MG = os.path.dirname(HERE)


def ensure_site_index():
    src = os.path.join(MG, 'index.html')
    dst = os.path.join(MG, 'site', 'index.html')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if not os.path.exists(dst) and os.path.exists(src):
        io.open(dst, 'w', encoding='utf-8', newline='').write(io.open(src, encoding='utf-8').read())
        print('hotfix: copied index.html -> site/index.html')
    else:
        print('hotfix: site/index.html present')


OLD = '''_FACE = None


def face_detect(img):
    import cv2, numpy as np
    global _FACE
    if _FACE is None:
        p = os.path.join(cv2.data.haarcascades, 'haarcascade_frontalface_default.xml')
        _FACE = cv2.CascadeClassifier(p)
    W, H = img.size
    arr = np.array(img)
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    gray = cv2.equalizeHist(gray)
    faces = _FACE.detectMultiScale(gray, scaleFactor=1.08, minNeighbors=5, minSize=(max(26, int(min(W, H) * 0.05)),) * 2)
'''

NEW = '''_FACE = None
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
'''


def patch_fetch_media():
    p = os.path.join(HERE, 'fetch_media.py')
    s = io.open(p, encoding='utf-8').read()
    if '_face_clf' in s:
        print('hotfix: fetch_media.py already guarded')
    elif OLD not in s:
        print('hotfix: WARNING fetch_media.py anchor not found - guard skipped')
    else:
        s = s.replace(OLD, NEW)
        s = s.replace('_FACE.detectMultiScale', 'clf.detectMultiScale')
        io.open(p, 'w', encoding='utf-8', newline='').write(s)
        print('hotfix: fetch_media.py cv2 guard applied')
    patch_face_pick()


OLD2 = '''    if len(faces) == 0:
        return None
    # prefer a large face near the horizontal centre and upper-middle of the frame
    def score(f):
        fx, fy, fw, fh = f
        cx = fx + fw / 2.0
        cy = fy + fh / 2.0
        return fw * fh - 0.10 * abs(cx - W / 2.0) - 0.08 * abs(cy - H * 0.36)
    return max(faces, key=score)
'''

NEW2 = '''    if len(faces) == 0:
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
'''


def patch_face_pick():
    p = os.path.join(HERE, 'fetch_media.py')
    s = io.open(p, encoding='utf-8').read()
    if 'drop false positives in the bottom band' in s:
        print('hotfix: fetch_media.py face pick already patched')
        return
    if OLD2 not in s:
        print('hotfix: WARNING fetch_media.py face-pick anchor not found - skipped')
        return
    s = s.replace(OLD2, NEW2)
    io.open(p, 'w', encoding='utf-8', newline='').write(s)
    print('hotfix: fetch_media.py bottom-band face filter applied')


if __name__ == '__main__':
    ensure_site_index()
    patch_fetch_media()
