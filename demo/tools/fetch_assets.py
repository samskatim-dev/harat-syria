#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ينزّل مجسمات المشهد التجريبي من demo/assets.json إلى demo/assets/ ويكتب demo/assets_manifest.json
(الحجم، عدد المثلثات، العظام، الأنيميشن، المصدر المستخدم، والأخطاء). ما بيوقف عند رابط فاشل: يجرّب fallbacks وبعدها يكمّل."""
import hashlib
import io
import json
import os
import struct
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ASSETS_JSON = os.path.join(ROOT, 'demo', 'assets.json')
OUT_DIR = os.path.join(ROOT, 'demo', 'assets')
MANIFEST = os.path.join(ROOT, 'demo', 'assets_manifest.json')

UA = ('Mozilla/5.0 (Linux; Android 14; Infinix GT 30 Pro) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36')


def http_get(url, timeout=90):
    req = urllib.request.Request(url, headers={
        'User-Agent': UA,
        'Accept': 'model/gltf-binary,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
    })
    last = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data = r.read()
                ctype = r.headers.get('Content-Type', '')
                return data, ctype, r.geturl()
        except Exception as e:  # noqa
            last = e
            time.sleep(1.5 * (attempt + 1))
    raise last


def glb_info(data):
    """يقرأ شانك JSON من GLB ويرجّع إحصائيات."""
    if len(data) < 20 or data[:4] != b'glTF':
        raise ValueError('ليس GLB صالح (أول 4 بايتات: %r)' % data[:16])
    clen = struct.unpack('<I', data[12:16])[0]
    j = json.loads(data[20:20 + clen].decode('utf-8'))
    tris = 0
    prims = 0
    for m in j.get('meshes', []):
        for p in m.get('primitives', []):
            prims += 1
            if 'indices' in p:
                tris += j['accessors'][p['indices']]['count'] // 3
            elif 'POSITION' in p.get('attributes', {}):
                tris += j['accessors'][p['attributes']['POSITION']]['count'] // 3
    skins = j.get('skins', [])
    anims = [a.get('name', '?') for a in j.get('animations', [])]
    return {
        'triangles': tris,
        'primitives': prims,
        'meshes': len(j.get('meshes', [])),
        'materials': len(j.get('materials', [])),
        'textures': len(j.get('images', [])),
        'skinned': len(skins) > 0,
        'joints': len(skins[0].get('joints', [])) if skins else 0,
        'animations': anims,
        'generator': j.get('asset', {}).get('generator', ''),
    }


def main():
    with io.open(ASSETS_JSON, encoding='utf-8') as f:
        conf = json.load(f)
    assets = conf.get('assets', conf)
    os.makedirs(OUT_DIR, exist_ok=True)
    manifest = {'generated_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'assets': []}
    total_bytes = 0
    for a in assets:
        dst = os.path.join(OUT_DIR, a['file'])
        entry = {'id': a.get('id'), 'file': a['file'], 'title': a.get('title'), 'page': a.get('page'),
                 'license': a.get('license'), 'credit': a.get('credit'), 'requested_url': a.get('url')}
        if os.path.exists(dst) and os.path.getsize(dst) > 100:
            data = open(dst, 'rb').read()
            if data[:4] == b'glTF':
                info = glb_info(data)
                entry.update(info)
                entry.update({'status': 'cached', 'source_url': a.get('url'), 'fallback_used': False,
                              'bytes': len(data), 'mb': round(len(data) / 1e6, 2),
                              'sha256': hashlib.sha256(data).hexdigest()[:16]})
                total_bytes += len(data)
                manifest['assets'].append(entry)
                print('CACHED', a['file'], entry['mb'], 'MB', info['triangles'], 'tris')
                continue
        urls = [a.get('url')] + list(a.get('fallbacks') or [])
        got = False
        errors = []
        for i, url in enumerate(urls):
            try:
                print('GET', a['file'], '<-', url)
                data, ctype, final = http_get(url)
                info = glb_info(data)
                with open(dst, 'wb') as f:
                    f.write(data)
                entry.update(info)
                entry.update({
                    'status': 'downloaded' if i == 0 else 'fallback',
                    'source_url': final,
                    'fallback_used': i != 0,
                    'content_type': ctype,
                    'bytes': len(data), 'mb': round(len(data) / 1e6, 2),
                    'sha256': hashlib.sha256(data).hexdigest()[:16],
                })
                total_bytes += len(data)
                print('OK  ', a['file'], entry['mb'], 'MB', info['triangles'], 'tris', 'fallback' if i else '')
                got = True
                break
            except Exception as e:  # noqa
                errors.append('%s -> %s' % (url, e))
                print('FAIL', a['file'], url, e)
        if not got:
            entry.update({'status': 'failed', 'errors': errors})
            if os.path.exists(dst):
                try:
                    os.remove(dst)
                except OSError:
                    pass
        manifest['assets'].append(entry)
    manifest['total_mb'] = round(total_bytes / 1e6, 2)
    manifest['ok'] = all(x.get('status') in ('downloaded', 'cached', 'fallback') for x in manifest['assets'])
    with io.open(MANIFEST, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print('TOTAL', manifest['total_mb'], 'MB ok=', manifest['ok'])
    return 0


if __name__ == '__main__':
    sys.exit(main())
