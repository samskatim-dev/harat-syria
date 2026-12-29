#!/usr/bin/env python3
# zareeba: reassemble app.js from base64-gz parts, inline Cairo font + app into one index.html
import base64, gzip, io, os, sys
ROOT = os.environ.get('REPO_ROOT', '.')
Z = os.path.join(ROOT, 'zareeba')
SRC = os.path.join(Z, 'src')
parts = sorted(f for f in os.listdir(SRC) if f.startswith('app.js.gz.b64.'))
if not parts:
    print('no parts'); sys.exit(1)
b64 = ''.join(io.open(os.path.join(SRC, p), encoding='ascii').read().strip() for p in parts)
app = gzip.decompress(base64.b64decode(b64)).decode('utf-8')
font_path = os.path.join(Z, 'fonts', 'Cairo-900.ttf')
if not os.path.exists(font_path):
    font_path = os.path.join(ROOT, 'football-zero', 'fonts', 'Cairo-900.ttf')
font = base64.b64encode(open(font_path, 'rb').read()).decode('ascii')
tpl = io.open(os.path.join(Z, 'template.html'), encoding='utf-8').read()
html = tpl.replace('__FONT__', font).replace('__APP__', app)
io.open(os.path.join(Z, 'index.html'), 'w', encoding='utf-8', newline='').write(html)
print('built zareeba/index.html', len(html), 'bytes; app', len(app), 'font_b64', len(font))
