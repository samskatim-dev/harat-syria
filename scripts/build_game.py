#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Rebuilds the Harat Syria bundle from the current r*.txt chunks:
   - decodes current game.js (multi-member gzip inside base64 chunks, any count)
   - if not already patched, applies the GLB-assets patch (scripts/patch_assets.py)
   - wraps window.initGame so the game waits for the GLB assets to load (with % on the loading screen)
   - re-encodes to exactly 14 chunks r1..r14 (index.html loader unchanged)
   Usage: python3 scripts/build_game.py /path/to/GLTFLoader.js
"""
import base64, gzip, io, os, re, subprocess, sys, zlib

ROOT = os.getcwd()
CH = 14
MARK = 'AST = {'
WRAP_MARK = '__astWrapDone'

WRAP = """window.__astWrapDone = true;
window.__initGameReal = initGame;
window.initGame = function(){
  var started = false;
  function go(){ if(started) return; started = true; initGame(); window.__gameLoaded = true; }
  function showPct(f){
    var ld = document.getElementById('loading'); var box = ld ? ld.lastChild : null;
    if(box && box.innerHTML !== undefined){ var pct = Math.round(f*100); box.innerHTML='عم نحمّل المجسمات '+pct+'%<div style="width:200px;height:6px;background:rgba(232,178,74,.18);border-radius:4px;margin:8px auto 0;overflow:hidden"><div style="height:100%;width:'+pct+'%;background:#e8b24a;transition:width .2s"></div></div>'; }
  }
  if(typeof window.__astLoad === 'function'){
    try{ window.__astLoad(showPct).then(go, go); }catch(e){ go(); }
    setTimeout(go, 16000);
  } else { go(); }
};
"""

def read_chunks():
    items = []
    for f in os.listdir(ROOT):
        m = re.match(r'^r(\d+)\.txt$', f)
        if m: items.append((int(m.group(1)), f))
    items.sort()
    return ''.join(io.open(os.path.join(ROOT, f), encoding='utf-8').read().strip() for _, f in items)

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
    raw = gunzip_all(base64.b64decode(read_chunks()))
    js = raw.decode('utf-8', 'ignore')
    print('base game.js chars:', len(js), 'patched already:', MARK in js)

    if MARK not in js:
        io.open('/tmp/base_game.js', 'w', encoding='utf-8').write(js)
        subprocess.check_call([sys.executable, 'scripts/patch_assets.py', '/tmp/base_game.js', '/tmp/new_game.js',
                               'scripts/assets_module.js', loader_path])
        js = io.open('/tmp/new_game.js', encoding='utf-8').read()
        print('patched game.js chars:', len(js))

    if WRAP_MARK not in js:
        anchor = 'window.initGame = initGame;'
        if anchor not in js: raise SystemExit('initGame anchor missing')
        js = js.replace(anchor, anchor + '\n' + WRAP, 1)
        print('wrapped initGame')

    gz = gzip.compress(js.encode('utf-8'), 9)
    b64 = base64.b64encode(gz).decode('ascii')
    size = -(-len(b64) // CH)
    chunks = [b64[i*size:(i+1)*size] for i in range(CH)]
    chunks[-1] = b64[(CH-1)*size:]
    for i, c in enumerate(chunks, 1):
        io.open(os.path.join(ROOT, 'r%d.txt' % i), 'w', encoding='utf-8').write(c)
    for f in os.listdir(ROOT):
        m = re.match(r'^r(\d+)\.txt$', f)
        if m and int(m.group(1)) > CH:
            os.remove(os.path.join(ROOT, f))
    print('chunks', CH, 'b64', len(b64), 'gz', len(gz))

if __name__ == '__main__':
    main()
