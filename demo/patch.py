# -*- coding: utf-8 -*-
import io, os
ROOT = os.environ.get('PATCH_ROOT', os.getcwd())
IDX = os.path.join(ROOT, 'demo', 'index.html')
TST = os.path.join(ROOT, 'demo', 'tools', 'demo_test.mjs')
def rd(p):
    with io.open(p, encoding='utf-8') as f: return f.read()
def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f: f.write(s)
def rep(s, old, new, count=1):
    assert old in s, 'NOT FOUND: ' + old[:90]
    return s.replace(old, new, count)

s = rd(IDX)

# 1) readVec3: استخدم getX/getY/getZ (يتعامل مع الـ interleaved والـ normalized)
s = rep(s,
"""function readVec3(attr, i, out) {
  const a = attr.array, n = attr.itemSize, o = i * n;
  let x = a[o], y = a[o + 1], z = a[o + 2];
  if (attr.normalized) {
    const d = (a instanceof Int16Array) ? 32767 : (a instanceof Uint16Array) ? 65535 : (a instanceof Int8Array) ? 127 : 255;
    x /= d; y /= d; z /= d;
  }
  return out.set(x, y, z);
}""",
"""function readVec3(attr, i, out) {
  return out.set(attr.getX(i), attr.getY(i), attr.getZ(i));
}
function getComp(attr, i, k) {
  if (k === 0) return attr.getX(i);
  if (k === 1) return attr.getY(i);
  if (k === 2) return attr.getZ(i);
  return attr.getW ? attr.getW(i) : 0;
}""")

# 2) computePalmLocal: اقرأ skinIndex/skinWeight عبر getComp
s = rep(s,
"""    const step = Math.max(1, Math.floor(pos.count / 800));
    const wArr = sw.array, wNorm = sw.normalized, siArr = si.array;
    const wDen = (wArr instanceof Uint8Array) ? 255 : (wArr instanceof Uint16Array) ? 65535 : 1;
    for (let i = 0; i < pos.count; i += step) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (siArr[i * 4 + k] === ji) w += wNorm ? wArr[i * 4 + k] / wDen : wArr[i * 4 + k];""",
"""    const step = Math.max(1, Math.floor(pos.count / 800));
    for (let i = 0; i < pos.count; i += step) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (Math.round(getComp(si, i, k)) === ji) w += getComp(sw, i, k);""")

# 3) stripHandProps + call in setupSoldier
s = rep(s,
"""function solveHandIK(upper, lower, hand, palmLocal, targetGunLocal, poleLocal) {""",
"""function stripHandProps(root) {
  // يحذف الأغراض الممسوكة باليد من مجسم الجندي (خريطة/جراب Olive_Dark) لأن الجندي حامل AK
  const props = /^map_paper$|^olive_dark$/i;
  root.traverse(o => {
    if (!o.isSkinnedMesh || !o.geometry || !o.geometry.index) return;
    const mname = (o.material && o.material.name) || '';
    if (!props.test(mname)) return;
    const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!si || !sw || !o.skeleton) return;
    const handIdx = [];
    o.skeleton.bones.forEach((b, i) => { if (b === handL || b === handR) handIdx.push(i); });
    if (!handIdx.length) return;
    const isHand = new Uint8Array(si.count);
    for (let i = 0; i < si.count; i++) {
      let wHand = 0, wAll = 0;
      for (let k = 0; k < 4; k++) {
        const w = getComp(sw, i, k);
        wAll += w;
        if (handIdx.indexOf(Math.round(getComp(si, i, k))) >= 0) wHand += w;
      }
      isHand[i] = (wAll > 0 && wHand / wAll > 0.6) ? 1 : 0;
    }
    const idx = g.index.array, keep = [];
    for (let t = 0; t < idx.length; t += 3) {
      if (isHand[idx[t]] && isHand[idx[t + 1]] && isHand[idx[t + 2]]) continue;
      keep.push(idx[t], idx[t + 1], idx[t + 2]);
    }
    if (keep.length !== idx.length) {
      const Arr = keep.length > 65535 ? Uint32Array : Uint16Array;
      g.setIndex(new THREE.BufferAttribute(new Arr(keep), 1));
      DEMO.stripped = (DEMO.stripped || 0) + (idx.length - keep.length) / 3;
    }
  });
}
function solveHandIK(upper, lower, hand, palmLocal, targetGunLocal, poleLocal) {""")

s = rep(s,
"""  chestBone = findBone(root, 'Chest');
  upL = findBone(root, 'UpperArm_L'); loL = findBone(root, 'LowerArm_L'); handL = findBone(root, 'Hand_L');""",
"""  chestBone = findBone(root, 'Chest');
  upL = findBone(root, 'UpperArm_L'); loL = findBone(root, 'LowerArm_L'); handL = findBone(root, 'Hand_L');
  stripHandProps(root);""")

# 4) guardPts/gripPts: اختيار بالنقاط المحيطة بمركز المقدمة/القبضة + foregripTarget أدنى بـ2سم
s = rep(s,
"""  guardPts = []; gripPts = [];
  {
    const step = Math.max(1, Math.ceil(verts.length / 260));
    for (let i = 0; i < verts.length; i += step) {
      const v = verts[i];
      if (v.z > 0.09 && v.z < 0.21 && v.y > 0.02 && v.y < 0.11 && Math.abs(v.x) < 0.045) guardPts.push(v.clone());
      if (v.z > -0.17 && v.z < -0.07 && v.y < -0.005 && v.y > -0.10 && Math.abs(v.x) < 0.05) gripPts.push(v.clone());
    }
  }""",
"""  guardPts = []; gripPts = [];
  {
    const step = Math.max(1, Math.ceil(verts.length / 700));
    for (let i = 0; i < verts.length; i += step) {
      const v = verts[i];
      if (guardPts.length < 160 && v.distanceTo(foregripPoint) < 0.085 && v.y <= foregripPoint.y + 0.03 && v.y >= foregripPoint.y - 0.07) guardPts.push(v.clone());
      if (gripPts.length < 160 && v.distanceTo(gripPoint) < 0.08) gripPts.push(v.clone());
    }
  }""")
s = rep(s,
"foregripTarget.set(Math.round(xSum / nHg * 1000) / 1000, Math.round((yMin - 0.008) * 1000) / 1000, 0.15);",
"foregripTarget.set(Math.round(xSum / nHg * 1000) / 1000, Math.round((yMin - 0.02) * 1000) / 1000, 0.15);")

# 5) خامة السلاح: معايرة أخف للـ bakelite
s = rep(s,
"""      if (n.indexOf('wood') >= 0) { m.color.setRGB(26, 22, 19); m.metalness = 0; m.roughness = 0.62; }
      else if (n.indexOf('bakelite') >= 0) { m.color.setRGB(30, 27, 26); m.metalness = 0.05; m.roughness = 0.6; }
      else if (n.indexOf('buttpad') >= 0 || n.indexOf('rubber') >= 0) { m.color.setRGB(9, 9, 9); }
      else { m.color.setRGB(20, 22, 24); }""",
"""      if (n.indexOf('wood') >= 0) { m.color.setRGB(21, 18, 16); m.metalness = 0; m.roughness = 0.62; }
      else if (n.indexOf('bakelite') >= 0) { m.color.setRGB(13, 11, 10); m.metalness = 0.05; m.roughness = 0.6; }
      else if (n.indexOf('buttpad') >= 0 || n.indexOf('rubber') >= 0) { m.color.setRGB(9, 9, 9); }
      else { m.color.setRGB(18, 20, 22); }""")

wr(IDX, s)

t = rd(TST)
t = rep(t,
"      gun: window.__demo.gun, gunParts: window.__demo.gunParts, rigChecks: window.__demo.rigChecks, soldier: window.__demo.soldier, soldierMeshes: window.__demo.soldierMeshes",
"      gun: window.__demo.gun, gunParts: window.__demo.gunParts, rigChecks: window.__demo.rigChecks, soldier: window.__demo.soldier, soldierMeshes: window.__demo.soldierMeshes, stripped: window.__demo.stripped || 0")
wr(TST, t)
print('PATCH v5 OK')
