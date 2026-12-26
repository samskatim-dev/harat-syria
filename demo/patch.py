#!/usr/bin/env python3
"""patch v12 — unpack demo/game.html from parts"""
import io, os, glob, base64, gzip, hashlib

def rd(p):
    with io.open(p, 'r', encoding='utf-8') as f:
        return f.read()

parts = sorted(glob.glob('demo/game.b64.part*'))
if not parts:
    raise SystemExit('no parts')
b64 = ''.join(rd(p).strip() for p in parts)
data = gzip.decompress(base64.b64decode(b64)).decode('utf-8')
h = hashlib.sha256(data.encode('utf-8')).hexdigest()
if h != 'bd67dd4384c3e7f73f7510e2bd43614ab27ec895d732c9025f07ac7825ba90f2':
    raise SystemExit('sha mismatch ' + h)
with io.open('demo/game.html', 'w', encoding='utf-8') as f:
    f.write(data)
for p in parts:
    os.remove(p)
print('game.html ok', len(data))
