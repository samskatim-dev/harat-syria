# -*- coding: utf-8 -*-
# v19: أزرار اللمس (bView/bMenu/bMap/bJumpPlane) + الخريطة الكبيرة + الميني-ماب بالوقت + تخفيف الأخضر
# + بيئات المدن (أشجار/حقول/أرضية) + العلم السوري الجديد وبوسترات + apt8 diagnostics + وميض أطول
# + الطيارة الواقعية + مسار طيارة عشوائي كل جولة + سقوط حر حقيقي ووضعيات
import io, json, base64, hashlib, lzma

GAME_OLD = 'b352542ae4e5c54e8fed07b88626c20e931de167dac48b193c11525f0af5cdc7'
GAME_NEW = 'b73c6625a6f9747f04f734a3bd78c6b3b48dbc8c5f7228fc8398a88294410660'
GT_OLD = 'd5f29bc39381954ac4b37114842bbb2927096902c945eb2b5742e8c5b7263443'
GT_NEW = '7dd166c0c385496c5452ba839b8d02893902a6615bb7a02e1f6c96d3bf0ebad8'
PAYLOAD_SHA = '01cd2701d24e32ef12083eaafcee36790cfd10795bb9a2fd06250a5e4d028f0b'
NCH = 6

def load_payload():
    parts = []
    for n in range(1, NCH + 1):
        parts.append(io.open('demo/p19_%d.txt' % n, 'r', encoding='ascii').read().strip())
    b85 = ''.join(parts)
    h = hashlib.sha256(b85.encode('ascii')).hexdigest()
    if h != PAYLOAD_SHA:
        for i, q in enumerate(parts, 1):
            print('chunk', i, len(q), hashlib.sha256(q.encode('ascii')).hexdigest()[:12])
        raise SystemExit('payload sha mismatch ' + h)
    return json.loads(lzma.decompress(base64.b85decode(b85)).decode('utf-8'))

def main():
    p = 'demo/game.html'
    s = io.open(p, 'r', encoding='utf-8').read()
    h = hashlib.sha256(s.encode('utf-8')).hexdigest()
    pl = None
    if h == GAME_NEW:
        print('v19 game already applied')
    elif h == GAME_OLD:
        pl = load_payload()
        for idx, item in enumerate(pl['pairs']):
            start, end, new = item[0], item[1], item[2]
            if s.count(start) != 1:
                raise SystemExit('anchor start %d count %d :: %r' % (idx, s.count(start), start[:70]))
            i = s.index(start)
            if s.count(end) != 1:
                raise SystemExit('anchor end %d count %d :: %r' % (idx, s.count(end), end[:70]))
            j = s.index(end, i) + len(end)
            s = s[:i] + new + s[j:]
        h2 = hashlib.sha256(s.encode('utf-8')).hexdigest()
        if h2 != GAME_NEW:
            raise SystemExit('game result sha mismatch ' + h2)
        io.open(p, 'w', encoding='utf-8').write(s)
        print('v19 game patched', len(s), h2[:12])
    else:
        raise SystemExit('game.html unexpected sha ' + h)
    g = 'demo/tools/game_test.mjs'
    t = io.open(g, 'r', encoding='utf-8').read()
    th = hashlib.sha256(t.encode('utf-8')).hexdigest()
    if th == GT_NEW:
        print('gt already v19')
    elif th == GT_OLD:
        if pl is None:
            pl = load_payload()
        t2 = base64.b64decode(pl['gt']).decode('utf-8')
        if hashlib.sha256(t2.encode('utf-8')).hexdigest() != GT_NEW:
            raise SystemExit('gt content mismatch')
        io.open(g, 'w', encoding='utf-8').write(t2)
        print('gt v19 applied')
    else:
        print('game_test.mjs unexpected sha (left untouched): ' + th)

if __name__ == '__main__':
    main()
