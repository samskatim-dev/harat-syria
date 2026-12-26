#!/usr/bin/env python3
"""[v14] game.html: سوريا بحدود حقيقية (world.geo.json) + لوت وأسلحة (AK-M / AK القنّاص) + درع/إسعاف/رمانات + منظار + سلاح منظور أول على الكاميرا + HUD/إعدادات + إصلاح قبّة السماء +点时 systest"""
import io, os, json, gzip, base64, hashlib, re

def rd(p):
    with io.open(p, 'r', encoding='utf-8') as f:
        return f.read()

def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f:
        f.write(s)

b64 = re.sub(r'[^A-Za-z0-9+/=]', '', rd('demo/ops.b64'))
ops = json.loads(gzip.decompress(base64.b64decode(b64)).decode('utf-8'))

cur = rd('demo/game.html')
h = hashlib.sha256(cur.encode('utf-8')).hexdigest()
if h == ops['dst_sha']:
    print('game.html already v14')
elif h == ops['src_sha']:
    lines = cur.split('\n')
    out = []
    pos = 0
    for start, dl, new in ops['hunks']:
        out.extend(lines[pos:start])
        out.extend(new)
        pos = start + dl
    out.extend(lines[pos:])
    s2 = '\n'.join(out)
    h2 = hashlib.sha256(s2.encode('utf-8')).hexdigest()
    if h2 != ops['dst_sha']:
        raise SystemExit('result sha mismatch ' + h2)
    wr('demo/game.html', s2)
    print('game.html patched v14', len(s2), h2[:12])
else:
    raise SystemExit('game.html unexpected sha ' + h)

m = ops['mjs']
if hashlib.sha256(m.encode('utf-8')).hexdigest() != ops['mjs_sha']:
    raise SystemExit('mjs self sha mismatch')
wr('demo/tools/game_test.mjs', m)
print('game_test.mjs updated', len(m))

p = 'demo/street.html'
s = rd(p)
a = '      <button id="snd">صوت</button>'
if a in s and 'game.html' not in s:
    s = s.replace(a, a + '\n      <button id="goGame" onclick="location.href=\'game.html\'">اللعبة الكاملة \u25b6</button>')
    wr(p, s)
    print('street link ok')

os.remove('demo/ops.b64')
print('patch v14 done')
