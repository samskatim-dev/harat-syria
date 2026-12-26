#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""[v16] harat-syria: placeFpsGun() FPS weapon pose from updateCamera + hide soldier body in FPS,
runRigChecks restore view before applyHold/updateCamera, manual camera-space fps_gun_visible check,
shots: tier per URL + force startGame('syria') + chute in the air + fps_shoot flash, rigChecks before applyShot,
bots: 30s landing grace + p=0.28*(1-d/55) dmg 3-8 + botVsBot 24m/0.06/4.5-11s."""
import io, json, gzip, base64, hashlib

B64 = (
    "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"
    "8uyBG6j2NH+O+HJuQXk6/y9SZa6Qfi8AAA=="
)
B64 = "".join(B64.split())

def rd(p):
    with io.open(p, 'r', encoding='utf-8') as f: return f.read()
def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f: f.write(s)
def sha(s):
    return hashlib.sha256(s.encode('utf-8')).hexdigest()

OPS = json.loads(gzip.decompress(base64.b64decode(B64)).decode('utf-8'))

def apply_one(key, path, label):
    cur = rd(path)
    h = sha(cur)
    o = OPS[key]
    if h == o['dst_sha']:
        print(label, 'already patched')
        return
    if h != o['src_sha']:
        raise SystemExit(label + ' unexpected sha ' + h)
    s = cur
    for a, b in o['reps']:
        c = s.count(a)
        if c != 1:
            raise SystemExit(label + ' anchor count ' + str(c) + ' :: ' + a[:120])
        s = s.replace(a, b)
    h2 = sha(s)
    if h2 != o['dst_sha']:
        raise SystemExit(label + ' result sha mismatch ' + h2)
    wr(path, s)
    print(label, 'patched v16', len(s), h2[:12])

apply_one('game', 'demo/game.html', 'game.html')
apply_one('test', 'demo/tools/game_test.mjs', 'game_test.mjs')
