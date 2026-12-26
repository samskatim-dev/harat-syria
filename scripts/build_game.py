#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Rebuilds the Harat Syria bundle from the current r1..r18 chunks:
   - decodes current game.js (multi-member gzip inside base64 chunks)
   - if not already patched, applies the GLB-assets patch (scripts/patch_assets.py)
   - re-encodes to exactly 18 chunks r1..r18 (index.html loader unchanged)
   - patches index.html once to await window.__astLoad() with % progress + credits line
   Usage: python3 scripts/build_game.py /path/to/GLTFLoader.js
"""
import base64, gzip, io, os, re, subprocess, sys, zlib

ROOT = os.getcwd()
CH = 18
MARK = 'AST = {'

def read_chunks():
    parts = []
    for i in range(1, CH + 1):
        p = os.path.join(ROOT, 'r%d.txt' % i)
        parts.append(io.open(p, encoding='utf-8').read().strip())
    return ''.join(parts)

def gunzip_all(data):
    out = b''
    while data:
        d = zlib.decompressobj(47)
        out += d.decompress(data)
        if not d.unused_data:
            break
        data = d.unused_data
    return out

def main():
    loader_path = sys.argv[1]
    html = io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()

    raw = gunzip_all(base64.b64decode(read_chunks()))
    js = raw.decode('utf-8', 'ignore')
    print('base game.js chars:', len(js), 'patched already:', MARK in js)

    if MARK not in js:
        io.open('/tmp/base_game.js', 'w', encoding='utf-8').write(js)
        subprocess.check_call([sys.executable, 'scripts/patch_assets.py', '/tmp/base_game.js', '/tmp/new_game.js',
                               'scripts/assets_module.js', loader_path])
        js = io.open('/tmp/new_game.js', encoding='utf-8').read()
        print('patched game.js chars:', len(js))

    gz = gzip.compress(js.encode('utf-8'), 9)
    b64 = base64.b64encode(gz).decode('ascii')
    size = -(-len(b64) // CH)
    chunks = [b64[i*size:(i+1)*size] for i in range(CH)]
    chunks[-1] = b64[(CH-1)*size:]
    for i, c in enumerate(chunks, 1):
        io.open(os.path.join(ROOT, 'r%d.txt' % i), 'w', encoding='utf-8').write(c)
    print('chunks', CH, 'b64', len(b64), 'gz', len(gz))

    if '__astLoad' not in html:
        old_call = "      window.initGame();\n      window.__gameLoaded=true;"
        new_call = ("      if(window.__astLoad){\n"
                    "        try{\n"
                    "          await window.__astLoad(function(f){\n"
                    "            var pct=Math.round(f*100);\n"
                    "            var box=ld? ld.lastChild : null;\n"
                    "            if(box) box.innerHTML='عم نحمّل المجسمات '+pct+'%<div style=\"width:200px;height:6px;background:rgba(232,178,74,.18);border-radius:4px;margin:8px auto 0;overflow:hidden\"><div style=\"height:100%;width:'+pct+'%;background:#e8b24a;transition:width .2s\"></div></div>';\n"
                    "          });\n"
                    "        }catch(e){}\n"
                    "      }\n"
                    "      if(ld) ld.lastChild.textContent='عم نجهّز الحارة…';\n"
                    "      window.initGame();\n"
                    "      window.__gameLoaded=true;")
        if old_call not in html:
            raise SystemExit('index.html anchor missing')
        html = html.replace(old_call, new_call, 1)
        html = html.replace('<div id="credits">حارات سوريا · كل الرسوم والأصوات بالكود · Three.js</div>',
                            '<div id="credits">حارات سوريا · مجسمات 3D حقيقية (Quaternius · Ultimate Guns Pack — CC0) · Three.js</div>')
        io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(html)
        print('index.html patched')
    else:
        print('index.html already patched')

if __name__ == '__main__':
    main()
