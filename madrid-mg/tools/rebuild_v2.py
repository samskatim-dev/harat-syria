#!/usr/bin/env python3
# madrid-mg v2: rebuild source (site/app.js + site/data.js) from the deployed v1 payload
# and apply the v2 patch (real club crests + real player photos). Idempotent: if site/ exists, skips patching.
import os, io, re, gzip, base64, json

HERE = os.path.dirname(os.path.abspath(__file__))
MG = os.path.dirname(HERE)
SITE = os.path.join(MG, 'site')

APP_OPS_B64 = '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'

KEYS = ['mou', 'arn', 'dum', 'cor', 'kon', 'bel', 'val', 'mas', 'vin', 'end', 'dia', 'rod', 'mba']


def decode_old():
    html = io.open(os.path.join(MG, 'index.html'), encoding='utf-8').read()
    n = int(re.search(r'__NPARTS = (\d+);', html).group(1))
    b = ''
    for i in range(1, n + 1):
        t = io.open(os.path.join(MG, 'p%02d.txt' % i), encoding='ascii').read().strip()
        if t.startswith('B:'):
            t = t[2:]
        b += t
    d = json.loads(gzip.decompress(base64.b64decode(b)).decode('utf-8'))
    return d['data.js'], d['app.js']


def add_ids(s):
    parts = s.split(' a:{ar:')
    assert len(parts) == 14, 'a-anchors %d' % len(parts)
    out = parts[0]
    for i, part in enumerate(parts[1:]):
        out += " a:{id:'%s_a', ar:" % KEYS[i] + part
    parts = out.split(' b:{ar:')
    assert len(parts) == 14, 'b-anchors %d' % len(parts)
    out = parts[0]
    for i, part in enumerate(parts[1:]):
        out += " b:{id:'%s_b', ar:" % KEYS[i] + part
    return out


def apply_ops(old, ops):
    L = old.splitlines(True)
    for i1, i2, txt in reversed(ops):
        L[i1:i2] = txt.splitlines(True)
    return ''.join(L)


def main():
    os.makedirs(SITE, exist_ok=True)
    app_p = os.path.join(SITE, 'app.js')
    data_p = os.path.join(SITE, 'data.js')
    if os.path.exists(app_p) and os.path.exists(data_p):
        print('site source already present - skipping patch')
        return
    od, oa = decode_old()
    ops = json.loads(gzip.decompress(base64.b64decode(APP_OPS_B64)).decode('utf-8'))
    na = apply_ops(oa, ops)
    nd = add_ids(od)
    io.open(app_p, 'w', encoding='utf-8', newline='').write(na)
    io.open(data_p, 'w', encoding='utf-8', newline='').write(nd)
    print('patched source written: app.js %d -> %d chars, data.js %d -> %d chars' % (len(oa), len(na), len(od), len(nd)))


if __name__ == '__main__':
    main()
