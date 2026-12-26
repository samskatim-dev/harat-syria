#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ينزّل مجسمات المشهد التجريبي من demo/assets.json، يحسّنها بـgltf-transform
(join/flatten للثابتة، weld+simplify، خامات 512 + WebP، prune، Meshopt) ويكتب
demo/assets/*.glb + demo/assets_manifest.json (قبل/بعد، مثلثات، primitives، مواد، خامات، أخطاء).
ما بيوقف عند مجسم فاشل: يسجّل الخطأ ويكمّل الباقي، وإذا فشل التحسين يحط النسخة الخام."""
import hashlib
import io
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ASSETS_JSON = os.path.join(ROOT, 'demo', 'assets.json')
OUT_DIR = os.path.join(ROOT, 'demo', 'assets')
MANIFEST = os.path.join(ROOT, 'demo', 'assets_manifest.json')

GT = os.environ.get('GLTF_TRANSFORM', 'gltf-transform')

UA = ('Mozilla/5.0 (Linux; Android 14; Infinix GT 30 Pro) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36')


def http_get(url, timeout=120):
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
        'nodes': len(j.get('nodes', [])),
        'materials': len(j.get('materials', [])),
        'textures': len(j.get('images', [])),
        'skinned': len(skins) > 0,
        'joints': len(skins[0].get('joints', [])) if skins else 0,
        'animations': anims,
        'extensionsUsed': j.get('extensionsUsed', []),
        'extensionsRequired': j.get('extensionsRequired', []),
        'generator': j.get('asset', {}).get('generator', ''),
    }


def _glb_chunks(data):
    if len(data) < 20 or data[:4] != b'glTF':
        raise ValueError('not glb')
    off = 12
    chunks = []
    while off + 8 <= len(data):
        clen, ctype = struct.unpack('<II', data[off:off + 8])
        chunks.append((ctype, data[off + 8:off + 8 + clen]))
        off += 8 + clen
    return chunks


def _glb_rebuild(chunks):
    body = b''
    for ctype, cdata in chunks:
        pad = (4 - (len(cdata) % 4)) % 4
        cdata = cdata + (b'\x20' if ctype == 0x4E4F534A else b'\x00') * pad
        body += struct.pack('<II', len(cdata), ctype) + cdata
    return b'glTF' + struct.pack('<II', 2, 12 + len(body)) + body


def glb_nodes(data):
    """قائمة العقد مع mesh/bbox محلي (من accessor min/max) لمعرفة الأجزاء الزائدة."""
    chunks = _glb_chunks(data)
    j = json.loads(chunks[0][1].decode('utf-8'))
    out = []
    for i, n in enumerate(j.get('nodes', [])):
        e = {'i': i, 'name': n.get('name', ''), 't': n.get('translation')}
        if 'mesh' in n:
            m = j['meshes'][n['mesh']]
            tri = 0
            bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]
            for p in m.get('primitives', []):
                a = j['accessors'][p['attributes']['POSITION']]
                if 'indices' in p:
                    tri += j['accessors'][p['indices']]['count'] // 3
                if 'min' in a and 'max' in a:
                    for k in range(3):
                        bb[k] = min(bb[k], a['min'][k]); bb[k + 3] = max(bb[k + 3], a['max'][k])
            e['mesh'] = m.get('name', n['mesh']); e['tris'] = tri
            e['bbox'] = [round(v, 3) for v in bb]
        out.append(e)
    return out


def drop_nodes(data, names):
    """يحذف عقداً بأسمائها (مثل SpareMagazine) قبل التحسين."""
    if not names:
        return data, []
    pats = [re.compile(p, re.I) for p in names]
    chunks = _glb_chunks(data)
    j = json.loads(chunks[0][1].decode('utf-8'))
    rm = []
    for i, n in enumerate(j.get('nodes', [])):
        nm = n.get('name', '')
        if nm and any(p.search(nm) for p in pats):
            rm.append(i)
    if not rm:
        return data, []
    dropped = [j['nodes'][i].get('name', str(i)) for i in rm]
    for s in j.get('scenes', []):
        s['nodes'] = [i for i in s.get('nodes', []) if i not in rm]
    for n in j.get('nodes', []):
        if 'children' in n:
            n['children'] = [i for i in n['children'] if i not in rm]
    for i in rm:
        n = j['nodes'][i]
        for k in ('mesh', 'skin', 'children', 'translation', 'rotation', 'scale', 'matrix'):
            n.pop(k, None)
        n['name'] = '_dropped'
    newjson = json.dumps(j, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    chunks[0] = (0x4E4F534A, newjson)
    return _glb_rebuild(chunks), dropped


def gt(args, timeout=600):
    cmd = [GT] + args
    print('GT', ' '.join(os.path.basename(str(a)) if os.path.exists(str(a)) else str(a) for a in args), flush=True)
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if r.returncode != 0:
        tail = (r.stdout or '')[-1500:] + '\n' + (r.stderr or '')[-2500:]
        raise RuntimeError('gltf-transform failed (%s): %s' % (' '.join(args[:1]), tail.strip()))
    return r.stdout


def optimize_file(src, dst, opt, tmpdir, tag):
    """خط الأنابيب: dedup → flatten/join (اختياري) → weld/simplify (اختياري) → resize → webp → prune → meshopt."""
    steps = []
    cur = src
    n = 0

    def nx():
        nonlocal n
        n += 1
        return os.path.join(tmpdir, '%s_%02d.glb' % (tag, n))

    def run(label, argv, out=None):
        nonlocal cur
        o = out or nx()
        gt(argv + [cur, o])
        cur = o
        steps.append(label)

    run('dedup', ['dedup'])
    if opt.get('flatten', False):
        run('flatten', ['flatten'])
    if opt.get('join', False):
        run('join', ['join'])
    if opt.get('weld', True):
        run('weld', ['weld'])
    ratio = float(opt.get('simplifyRatio') or 0)
    if ratio > 0:
        err = str(opt.get('simplifyError', 0.005))
        run('simplify(%s, err %s)' % (ratio, err), ['simplify', '--ratio', str(ratio), '--error', err])
    ts = int(opt.get('textureSize') or 512)
    run('resize(%d)' % ts, ['resize', '--width', str(ts), '--height', str(ts)])
    q = int(opt.get('webpQuality') or 80)
    run('webp(q%d)' % q, ['webp', '--quality', str(q)])
    run('prune', ['prune'])
    comp = opt.get('compress', 'meshopt')
    if comp == 'meshopt':
        run('meshopt(medium)', ['meshopt', '--level', 'medium'])
    elif comp == 'draco':
        run('draco', ['draco'])
    shutil.copyfile(cur, dst)
    return steps


def main(conf_path=None, out_dir=None, manifest_path=None):
    conf_path = conf_path or ASSETS_JSON
    out_dir = out_dir or OUT_DIR
    manifest_path = manifest_path or MANIFEST
    with io.open(conf_path, encoding='utf-8') as f:
        conf = json.load(f)
    assets = conf.get('assets', conf)
    limits = conf.get('limits', {})
    os.makedirs(out_dir, exist_ok=True)
    manifest = {
        'generated_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'limits': limits,
        'assets': [],
    }
    total_bytes = 0
    total_raw_bytes = 0
    tmpdir = tempfile.mkdtemp(prefix='demoopt_')
    for a in assets:
        dst = os.path.join(out_dir, a['file'])
        entry = {'id': a.get('id'), 'file': a['file'], 'title': a.get('title'), 'page': a.get('page'),
                 'source': a.get('source'), 'license': a.get('license'), 'licenseUrl': a.get('licenseUrl'),
                 'credit': a.get('credit'), 'requested_url': a.get('url')}
        urls = [a.get('url')] + list(a.get('fallbacks') or [])
        raw_path = None
        raw_bytes = None
        errors = []
        for i, url in enumerate(urls):
            try:
                print('GET', a['file'], '<-', url, flush=True)
                data, ctype, final = http_get(url)
                info_raw = glb_info(data)  # يرفع إذا طلعت HTML
                raw_path = os.path.join(tmpdir, 'raw_' + a['file'])
                with open(raw_path, 'wb') as f:
                    f.write(data)
                raw_bytes = len(data)
                entry['raw'] = dict(info_raw, bytes=raw_bytes, mb=round(raw_bytes / 1e6, 2),
                                    sha256=hashlib.sha256(data).hexdigest()[:16])
                entry.update({'status': 'downloaded' if i == 0 else 'fallback',
                              'source_url': final, 'fallback_used': i != 0,
                              'content_type': ctype})
                break
            except Exception as e:  # noqa
                errors.append('%s -> %s' % (url, e))
                print('FAIL', a['file'], url, e, flush=True)
        if raw_path is None:
            entry.update({'status': 'failed', 'errors': errors})
            if os.path.exists(dst):
                try:
                    os.remove(dst)
                except OSError:
                    pass
            manifest['assets'].append(entry)
            continue

        opt = a.get('optimize') or {}
        try:
            rawb = open(raw_path, 'rb').read()
            entry['raw_nodes'] = glb_nodes(rawb)
            if opt.get('dropNodes'):
                rawb2, dropped = drop_nodes(rawb, opt.get('dropNodes'))
                if dropped:
                    with open(raw_path, 'wb') as f:
                        f.write(rawb2)
                    entry['dropped_nodes'] = dropped
                    print('DROP', a['file'], dropped, flush=True)
            steps = optimize_file(raw_path, dst, opt, tmpdir, a.get('id') or 'asset')
            out = open(dst, 'rb').read()
            info_out = glb_info(out)
            entry.update(info_out)
            entry.update({
                'optimized': True,
                'steps': steps,
                'bytes': len(out), 'mb': round(len(out) / 1e6, 2),
                'sha256': hashlib.sha256(out).hexdigest()[:16],
                'saved_pct': round(100.0 * (1 - len(out) / max(1, raw_bytes)), 1),
            })
            total_bytes += len(out)
            total_raw_bytes += raw_bytes
            print('OK  ', a['file'], entry['raw']['mb'], 'MB ->', entry['mb'], 'MB',
                  '| tris', entry['raw']['triangles'], '->', info_out['triangles'],
                  '| prims', entry['raw']['primitives'], '->', info_out['primitives'], flush=True)
        except Exception as e:  # noqa
            print('OPT FAIL', a['file'], e, flush=True)
            shutil.copyfile(raw_path, dst)
            out = open(dst, 'rb').read()
            entry.update(glb_info(out))
            entry.update({'optimized': False, 'optimize_error': str(e), 'steps': [],
                          'bytes': len(out), 'mb': round(len(out) / 1e6, 2),
                          'sha256': hashlib.sha256(out).hexdigest()[:16], 'saved_pct': 0.0})
            total_bytes += len(out)
            total_raw_bytes += raw_bytes
            errors.append('optimize: ' + str(e))
        if errors:
            entry['errors'] = errors
        manifest['assets'].append(entry)

    manifest['total_mb'] = round(total_bytes / 1e6, 2)
    manifest['total_raw_mb'] = round(total_raw_bytes / 1e6, 2)
    max_each = float(limits.get('each_model_mb_max') or 2)
    max_total = float(limits.get('total_mb_max') or 7)
    manifest['draw_calls_estimate'] = sum((x.get('primitives') or 0) for x in manifest['assets'])
    manifest['ok'] = all(x.get('status') in ('downloaded', 'fallback') and x.get('optimized') for x in manifest['assets'])
    manifest['checks'] = {
        'each_under_%s_mb' % max_each: all((x.get('mb') or 99) < max_each for x in manifest['assets']),
        'total_under_%s_mb' % max_total: manifest['total_mb'] < max_total,
    }
    with io.open(manifest_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print('TOTAL', manifest['total_raw_mb'], '->', manifest['total_mb'], 'MB ok=', manifest['ok'],
          'checks=', manifest['checks'], flush=True)
    return 0


if __name__ == '__main__':
    rc = main()
    street_conf = os.path.join(ROOT, 'demo', 'street_assets.json')
    if os.path.exists(street_conf):
        rc = rc or main(street_conf, os.path.join(ROOT, 'demo', 'street_assets'), os.path.join(ROOT, 'demo', 'street_assets_manifest.json'))
    sys.exit(rc)
