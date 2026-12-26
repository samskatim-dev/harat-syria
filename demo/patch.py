# -*- coding: utf-8 -*-
import io, os
ROOT = os.environ.get('PATCH_ROOT', os.getcwd())
IDX = os.path.join(ROOT, 'demo', 'index.html')

def rd(p):
    with io.open(p, encoding='utf-8') as f: return f.read()
def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f: f.write(s)

s = rd(IDX)
old = "if (!(a.gunRotDriftDeg < res.thresholds.gunRotDriftDegMax)) fails.push(n + ':gunRot=' + a.gunRotDriftDeg);"
new = "if (!(a.gunRotDriftDeg < (res.thresholds.gunRotDriftDegMax || res.thresholds.gunRotDriftDeg || 0.5))) fails.push(n + ':gunRot=' + a.gunRotDriftDeg);"
assert old in s, 'rig check line not found'
s = s.replace(old, new, 1)
wr(IDX, s)
print('PATCH v8 OK')
