#!/usr/bin/env python3
# madrid-mg: pack site/data.js + site/app.js -> gzip+base64 parts (pNN.txt) + index.html
import os, io, re, gzip, json, base64

HERE = os.path.dirname(os.path.abspath(__file__))
MG = os.path.dirname(HERE)
SITE = os.path.join(MG, 'site')
OUT = os.environ.get('MG_OUT') or MG
CH = 9000
FILES = ['data.js', 'app.js']
payload = {f: io.open(os.path.join(SITE, f), encoding='utf-8').read() for f in FILES}
raw = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
gz = gzip.compress(raw, 9, mtime=0)
b64 = base64.b64encode(gz).decode('ascii')
parts = [b64[i:i + CH] for i in range(0, len(b64), CH)]
parts = [('\n' + p) if len(p) % 4 == 0 else p for p in parts]
os.makedirs(OUT, exist_ok=True)
keep = set('p%02d.txt' % (i + 1) for i in range(len(parts)))
for f in os.listdir(OUT):
    if re.match(r'^p\d+\.txt$', f) and f not in keep:
        os.remove(os.path.join(OUT, f))
for i, p in enumerate(parts):
    io.open(os.path.join(OUT, 'p%02d.txt' % (i + 1)), 'w', encoding='ascii', newline='').write(p)
html = io.open(os.path.join(SITE, 'index.html'), encoding='utf-8').read()
html2 = re.sub(r'window\.__NPARTS = \d+;', 'window.__NPARTS = %d;' % len(parts), html)
if html2 == html and ('window.__NPARTS = %d;' % len(parts)) not in html:
    raise SystemExit('NPARTS placeholder not found in site/index.html')
io.open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='').write(html2)
print(json.dumps({'raw': len(raw), 'gz': len(gz), 'b64': len(b64), 'parts': len(parts)}))
