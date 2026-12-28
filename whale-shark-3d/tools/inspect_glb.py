import json, struct, sys, os

def inspect(path):
    with open(path, 'rb') as f:
        data = f.read()
    magic, ver, length = struct.unpack('<4sII', data[:12])
    assert magic == b'glTF', 'not glb'
    off = 12; js = None; binlen = 0
    while off < len(data):
        clen, ctype = struct.unpack('<II', data[off:off + 8]); off += 8
        chunk = data[off:off + clen]; off += clen
        if ctype == 0x4E4F534A: js = json.loads(chunk.decode('utf-8'))
        elif ctype == 0x004E4942: binlen = clen
    out = {}
    out['size'] = len(data); out['binBytes'] = binlen
    out['generator'] = js.get('asset', {}).get('generator'); out['version'] = js.get('asset', {}).get('version')
    nodes = js.get('nodes', [])
    out['nodeCount'] = len(nodes)
    out['nodes'] = [n.get('name') for n in nodes]
    out['skins'] = [{'name': s.get('name'), 'joints': len(s.get('joints', [])), 'jointNames': [nodes[j].get('name') for j in s.get('joints', [])]} for s in js.get('skins', [])]
    out['animations'] = [{'name': a.get('name'), 'channels': len(a.get('channels', []))} for a in js.get('animations', [])]
    meshes = js.get('meshes', []); acc = js.get('accessors', [])
    mio = {}
    for m in meshes:
        prims = m.get('primitives', [])
        tris = 0; verts = 0; targets = 0
        for p in prims:
            if 'indices' in p: tris += acc[p['indices']]['count'] // 3
            if 'POSITION' in p.get('attributes', {}): verts += acc[p['attributes']['POSITION']]['count']
            tg = p.get('targets', []); targets = max(targets, len(tg))
        nm = m.get('name')
        ex = m.get('extras') or {}
        mio[nm] = {'name': nm, 'prims': len(prims), 'tris': tris, 'verts': verts, 'morphTargets': targets,
                   'targetNames': ex.get('targetNames'), 'materials': [p.get('material') for p in prims],
                   'attrs': sorted(set(k for p in prims for k in p.get('attributes', {}).keys()))}
    out['meshes'] = list(mio.values())
    out['totalTris'] = sum(m['tris'] for m in mio.values())
    out['materials'] = [{'name': m.get('name'), 'alphaMode': m.get('alphaMode'), 'doubleSided': m.get('doubleSided'), 'hasTex': ('baseColorTexture' in m.get('pbrMetallicRoughness', {}))} for m in js.get('materials', [])]
    out['images'] = [{'mime': i.get('mimeType'), 'name': i.get('name'), 'bv': i.get('bufferView')} for i in js.get('images', [])]
    out['textures'] = len(js.get('textures', []))
    bvs = js.get('bufferViews', [])
    for im in out['images']:
        if im['bv'] is not None: im['bytes'] = bvs[im['bv']].get('byteLength')
    mins = [1e9] * 3; maxs = [-1e9] * 3
    for m in meshes:
        for p in m.get('primitives', []):
            a = acc[p['attributes']['POSITION']]
            if 'min' in a:
                for k in range(3):
                    mins[k] = min(mins[k], a['min'][k]); maxs[k] = max(maxs[k], a['max'][k])
    out['bounds'] = {'min': [round(v, 3) for v in mins], 'max': [round(v, 3) for v in maxs]}
    out['extensionsUsed'] = js.get('extensionsUsed')
    return out

if __name__ == '__main__':
    print(json.dumps(inspect(sys.argv[1]), ensure_ascii=False, indent=1))
