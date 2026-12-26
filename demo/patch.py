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
def cut(s, start_anchor, end_anchor, new, include_end=True):
    i = s.index(start_anchor)
    j = s.index(end_anchor, i)
    if include_end: j += len(end_anchor)
    return s[:i] + new + s[j:]

s = rd(IDX)

s = rep(s,
"let gunPivot = null, gunHeld = false;\nconst actions = {};",
"let gunPivot = null, gunHeld = false;\nconst gunAnchor = new THREE.Vector3(), gunAnchorQ = new THREE.Quaternion();\nlet gunAnchorReady = false;\nlet palmLocalL = null, palmLocalR = null;\nlet guardPts = [], gripPts = [];\nconst placedRoots = {};\nconst actions = {};")

s = rep(s,
"const foregripTarget = new THREE.Vector3(0, 0.04, 0.10);",
"const foregripTarget = new THREE.Vector3(0.009, 0.032, 0.15);")

NEW_HOLD = r"""const _m4 = new THREE.Matrix4();
function readVec3(attr, i, out) {
  const a = attr.array, n = attr.itemSize, o = i * n;
  let x = a[o], y = a[o + 1], z = a[o + 2];
  if (attr.normalized) {
    const d = (a instanceof Int16Array) ? 32767 : (a instanceof Uint16Array) ? 65535 : (a instanceof Int8Array) ? 127 : 255;
    x /= d; y /= d; z /= d;
  }
  return out.set(x, y, z);
}
function computePalmLocal(bone) {
  if (!bone || !soldierRoot) return null;
  const sum = new THREE.Vector3(); let cnt = 0; const v = new THREE.Vector3();
  soldierRoot.updateMatrixWorld(true);
  soldierRoot.traverse(o => {
    if (!o.isSkinnedMesh || !o.geometry) return;
    const g = o.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!pos || !si || !sw || !o.skeleton) return;
    const ji = o.skeleton.bones.indexOf(bone);
    if (ji < 0) return;
    const step = Math.max(1, Math.floor(pos.count / 800));
    const wArr = sw.array, wNorm = sw.normalized, siArr = si.array;
    const wDen = (wArr instanceof Uint8Array) ? 255 : (wArr instanceof Uint16Array) ? 65535 : 1;
    for (let i = 0; i < pos.count; i += step) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (siArr[i * 4 + k] === ji) w += wNorm ? wArr[i * 4 + k] / wDen : wArr[i * 4 + k];
      if (w <= 0.5) continue;
      readVec3(pos, i, v);
      if (o.applyBoneTransform) o.applyBoneTransform(i, v); else if (o.boneTransform) o.boneTransform(i, v);
      v.applyMatrix4(o.matrixWorld);
      sum.add(v); cnt++;
    }
  });
  if (!cnt) return null;
  sum.multiplyScalar(1 / cnt);
  return bone.worldToLocal(sum.clone());
}
function solveHandIK(upper, lower, hand, palmLocal, targetGunLocal, poleLocal) {
  if (!gunPivot) return;
  const targetW = targetGunLocal.clone().applyMatrix4(gunPivot.matrixWorld);
  const wristTarget = targetW.clone();
  for (let it = 0; it < 4; it++) {
    solveArmIK(upper, lower, hand, wristTarget, _aq, poleLocal);
    if (!palmLocal) break;
    const pw = palmLocal.clone(); hand.localToWorld(pw);
    const err = targetW.clone().sub(pw);
    const el = err.length();
    if (el < 0.0025 || el > 0.35) break;
    wristTarget.add(err);
  }
}
function applyHold() {
  if (!soldierRoot) return;
  actor.updateMatrixWorld(true);
  actor.getWorldQuaternion(_aq);
  if (gunPivot && gunAnchorReady) {
    gunPivot.position.copy(gunAnchor);
    gunPivot.quaternion.copy(gunAnchorQ);
    gunPivot.updateMatrixWorld(true);
  }
  if (gunPivot && gunAnchorReady && upR && loR && handR) {
    solveHandIK(upR, loR, handR, palmLocalR, gripPoint, poleR);
  } else if (upR) {
    setBoneWorldQuat(upR, _aq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.12, 0.0, 0.12))));
    if (loR) setBoneWorldQuat(loR, _aq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.72, 0.0, 0.0))));
  }
  soldierRoot.updateMatrixWorld(true);
  if (gunPivot && gunAnchorReady && upL && loL && handL) {
    solveHandIK(upL, loL, handL, palmLocalL, foregripTarget, poleL);
    soldierRoot.updateMatrixWorld(true);
  }
}

"""
s = cut(s, "const _m4 = new THREE.Matrix4();\nfunction applyHold() {", "}\n\nfunction bboxOf(obj)", NEW_HOLD + "function bboxOf(obj)", include_end=True)

s = rep(s,
"  root.traverse(o => { if (o.isMesh && o.material && /map/i.test(o.material.name || '')) o.visible = false; });",
"""  DEMO.soldierMeshes = [];
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const pos = o.geometry.attributes.position;
    const step = Math.max(1, Math.ceil(pos.count / 400));
    const bb = new THREE.Box3(); const pv = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += step) { readVec3(pos, i, pv); bb.expandByPoint(pv); }
    const sz = bb.getSize(new THREE.Vector3());
    DEMO.soldierMeshes.push({
      name: o.name || (o.parent && o.parent.name) || '?', mat: (o.material && o.material.name) || '',
      tris: Math.round((o.geometry.index ? o.geometry.index.count : pos.count) / 3),
      size: sz.toArray().map(v => Math.round(v * 100) / 100)
    });
  });
  root.traverse(o => { if (o.isMesh && o.material && /map/i.test(o.material.name || '')) o.visible = false; });""")

s = rep(s,
"""  applyHold();
  DEMO.soldier = {
    bones: 0, anims: (gltf.animations || []).map(a => a.name), playing: currentAnimName,""",
"""  applyHold();
  palmLocalL = computePalmLocal(handL);
  palmLocalR = computePalmLocal(handR);
  const rr3 = v => Math.round(v * 1000) / 1000;
  DEMO.soldier = {
    palmL: palmLocalL ? palmLocalL.toArray().map(rr3) : null,
    palmR: palmLocalR ? palmLocalR.toArray().map(rr3) : null,
    bones: 0, anims: (gltf.animations || []).map(a => a.name), playing: currentAnimName,""")

NEW_GUN_TAIL = r"""  verts = collectVerts(gunPivot, 40000);
  let fg = sliceCenter(verts, 0.09, 0.21, null);
  if (!fg) fg = new THREE.Vector3(0, 0.05, 0.16);
  const gripSlice = sliceCenter(verts, -0.17, -0.055, null);
  let gp = gripSlice ? sliceCenter(verts, -0.17, -0.055, v => v.y <= gripSlice.y) : null;
  if (!gp) gp = new THREE.Vector3(0, -0.06, -0.11);
  gripPoint.copy(gp);
  foregripPoint.copy(fg);
  {
    let yMin = Infinity, xSum = 0, nHg = 0;
    for (const v of verts) {
      if (v.z < 0.10 || v.z > 0.20) continue;
      if (Math.abs(v.x) > 0.045) continue;
      if (v.y < -0.01 || v.y > 0.12) continue;
      if (v.y < yMin) yMin = v.y;
      xSum += v.x; nHg++;
    }
    if (nHg > 8 && isFinite(yMin)) foregripTarget.set(Math.round(xSum / nHg * 1000) / 1000, Math.round((yMin - 0.008) * 1000) / 1000, 0.15);
    else foregripTarget.set(0.009, 0.032, 0.15);
  }
  guardPts = []; gripPts = [];
  {
    const step = Math.max(1, Math.ceil(verts.length / 260));
    for (let i = 0; i < verts.length; i += step) {
      const v = verts[i];
      if (v.z > 0.09 && v.z < 0.21 && v.y > 0.02 && v.y < 0.11 && Math.abs(v.x) < 0.045) guardPts.push(v.clone());
      if (v.z > -0.17 && v.z < -0.07 && v.y < -0.005 && v.y > -0.10 && Math.abs(v.x) < 0.05) gripPts.push(v.clone());
    }
  }
  scene.add(gunPivot);
  scene.updateMatrixWorld(true);
  actor.add(gunPivot);
  gunPivot.position.set(0, 0, 0); gunPivot.quaternion.identity(); gunPivot.scale.set(1, 1, 1);
  actor.updateMatrixWorld(true);
  const aqW = new THREE.Quaternion(); actor.getWorldQuaternion(aqW);
  const chestP = new THREE.Vector3(); actor.getWorldPosition(chestP);
  if (chestBone) chestBone.getWorldPosition(chestP);
  const gripW = chestP.clone().add(handROffset.clone().applyQuaternion(aqW)).add(palmOffLocal.clone().applyQuaternion(aqW));
  const qGunW = aqW.clone().multiply(GUN_ORIENT);
  const posGunW = gripW.clone().sub(gripPoint.clone().applyQuaternion(qGunW));
  gunAnchor.copy(actor.worldToLocal(posGunW.clone()));
  gunAnchorQ.copy(aqW.clone().invert().multiply(qGunW));
  gunAnchorReady = true;
  gunHeld = true;
  applyHold();
  gunPivot.updateMatrixWorld(true);
  tuneGunMaterials(gunPivot);
  const parts = [];
  {
    gunPivot.updateMatrixWorld(true);
    const inv = gunPivot.matrixWorld.clone().invert();
    const mm = new THREE.Matrix4(), pv = new THREE.Vector3();
    gunPivot.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const pos = o.geometry.attributes.position;
      o.updateWorldMatrix(true, false);
      mm.multiplyMatrices(inv, o.matrixWorld);
      const bb = new THREE.Box3();
      for (let i = 0; i < pos.count; i++) { readVec3(pos, i, pv); pv.applyMatrix4(mm); bb.expandByPoint(pv); }
      const sz = bb.getSize(new THREE.Vector3());
      const mmats = Array.isArray(o.material) ? o.material : [o.material];
      parts.push({
        name: o.name || (o.parent && o.parent.name) || '?', parent: (o.parent && o.parent.name) || '',
        mat: mmats.map(x => x && x.name).join('+'),
        tris: Math.round((o.geometry.index ? o.geometry.index.count : pos.count) / 3), verts: pos.count,
        min: bb.min.toArray().map(v => Math.round(v * 1000) / 1000), max: bb.max.toArray().map(v => Math.round(v * 1000) / 1000),
        size: sz.toArray().map(v => Math.round(v * 1000) / 1000)
      });
    });
  }
  DEMO.gunParts = parts;
  const fbb = bboxOf(gunPivot); const fsz = fbb.getSize(new THREE.Vector3());
  DEMO.gun = {
    heldBy: gunHeld ? 'actor-anchor' : null,
    length: GUN_LEN,
    bbox: [Math.round(fsz.x * 1000) / 1000, Math.round(fsz.y * 1000) / 1000, Math.round(fsz.z * 1000) / 1000],
    gripPoint: gripPoint.toArray().map(v => Math.round(v * 1000) / 1000),
    foregripPoint: foregripPoint.toArray().map(v => Math.round(v * 1000) / 1000),
    foregripTarget: foregripTarget.toArray().map(v => Math.round(v * 1000) / 1000),
    anchor: gunAnchor.toArray().map(v => Math.round(v * 1000) / 1000),
    guardPts: guardPts.length, gripPts: gripPts.length,
    muzzleEndArea: Math.round(aPos * 10000) / 10000,
    stockEndArea: Math.round(aNeg * 10000) / 10000,
    flipped: aPos > aNeg * 1.05,
    meshes: 0
  };
  gunPivot.traverse(o => { if (o.isMesh) DEMO.gun.meshes++; });
}"""
s = cut(s, "  // 4)", "  gunPivot.traverse(o => { if (o.isMesh) DEMO.gun.meshes++; });\n}", NEW_GUN_TAIL, include_end=True)

s = rep(s,
"let carPos = new THREE.Vector3(3.6, 0, 2.6), bldPos = new THREE.Vector3(-5.2, 0, -3.2), palmPos = new THREE.Vector3(2.6, 0, -3.4);",
"""function tuneGunMaterials(root) {
  root.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      const n = (m.name || '').toLowerCase();
      if (n.indexOf('wood') >= 0) { m.color.setRGB(26, 22, 19); m.metalness = 0; m.roughness = 0.62; }
      else if (n.indexOf('bakelite') >= 0) { m.color.setRGB(30, 27, 26); m.metalness = 0.05; m.roughness = 0.6; }
      else if (n.indexOf('buttpad') >= 0 || n.indexOf('rubber') >= 0) { m.color.setRGB(9, 9, 9); }
      else { m.color.setRGB(20, 22, 24); }
      if ('envMap' in m) { m.envMap = envTex; m.envMapIntensity = 1.7; }
      m.needsUpdate = true;
    }
  });
}

let carPos = new THREE.Vector3(3.6, 0, 2.6), bldPos = new THREE.Vector3(-5.2, 0, -3.2), palmPos = new THREE.Vector3(2.6, 0, -3.4);""")

s = rep(s,
"""  const root = gltf.scene;
  tuneMaterials(root, a.id === 'ak47' || a.id === 'car');""",
"""  const root = gltf.scene;
  placedRoots[a.id] = root;
  tuneMaterials(root, a.id === 'ak47' || a.id === 'car');""")

s = rep(s,
"""  } else if (name === 'wide') {
    camera.position.set(11.5, 5.6, 15.5);
    camera.lookAt(-0.6, 1.7, -0.8);
  }
}""",
"""  } else if (name === 'wide') {
    camera.position.set(11.5, 5.6, 15.5);
    camera.lookAt(-0.6, 1.7, -0.8);
  } else if (name === 'gun') {
    const gv = new THREE.Vector3(0, 1.1, 0.3);
    if (gunPivot) gunPivot.getWorldPosition(gv);
    camera.position.set(gv.x + 1.95, gv.y + 0.22, gv.z + 0.75);
    camera.lookAt(gv.x, gv.y - 0.01, gv.z);
  } else if (name === 'close') {
    const cv = new THREE.Vector3(0, 1.2, 0.3);
    if (gunPivot) gunPivot.getWorldPosition(cv);
    camera.position.set(cv.x - 0.95, cv.y + 0.34, cv.z + 1.25);
    camera.lookAt(cv.x + 0.02, cv.y + 0.04, cv.z);
  }
}""")

s = rep(s,
"""const actor = new THREE.Group();
scene.add(actor);""",
"""const actor = new THREE.Group();
scene.add(actor);
const gunFill = new THREE.PointLight(0xffeacc, 0.6, 2.2, 2);
gunFill.position.set(0.34, 1.28, 0.58);
actor.add(gunFill);""")

s = rep(s,
"""  if (shot) {
    if (mixer) { mixer.setTime(shotTime); applyHold(); }
    setShot(shot);""",
"""  const hide = (params.get('hide') || '').split(',').filter(Boolean);
  if (shot === 'gun') hide.push('soldier', 'car', 'building', 'palm');
  for (const id of hide) {
    if (id === 'soldier' && soldierRoot) soldierRoot.visible = false;
    if (id === 'ak47' && gunPivot) gunPivot.visible = false;
    if (placedRoots[id]) placedRoots[id].visible = false;
  }
  const gpart = params.get('gpart');
  if (gpart && gunPivot) {
    gunPivot.traverse(o => {
      if (!o.isMesh) return;
      const nm = ((o.name || '') + '|' + ((o.parent && o.parent.name) || '')).toLowerCase();
      if (nm.indexOf(gpart.toLowerCase()) < 0) o.visible = false;
    });
  }
  if (shot) {
    if (mixer) { mixer.setTime(shotTime); applyHold(); }
    setShot(shot);""")

NEW_CHECKS = r"""function runRigChecks() {
  if (!mixer || !gunPivot || !handL || !handR) return null;
  const r3 = v => Math.round(v * 1000) / 1000;
  const res = {
    anims: {},
    thresholds: { palmLGuardMax: 0.055, palmRGripMax: 0.045, gunPosDriftMax: 0.005, gunRotDriftDeg: 0.5 },
    guardPts: guardPts.length, gripPts: gripPts.length,
    palmL: palmLocalL ? palmLocalL.toArray().map(r3) : null, palmR: palmLocalR ? palmLocalR.toArray().map(r3) : null,
    hold: { foregripTarget: foregripTarget.toArray().map(r3), gripPoint: gripPoint.toArray().map(r3) }
  };
  const nearest = (p, pts) => { let m = 9e9; for (let i = 0; i < pts.length; i++) { const d = p.distanceToSquared(pts[i]); if (d < m) m = d; } return Math.sqrt(m); };
  const keepKey = currentAnimName || 'idle';
  const keys = Object.keys(actions);
  const palmPoint = (bone, palm) => { if (palm) { const v = palm.clone(); bone.localToWorld(v); return v; } return bone.getWorldPosition(new THREE.Vector3()); };
  for (const name of ['idle', 'walk', 'run']) {
    const act = actions[name];
    if (!act) continue;
    for (const k of keys) actions[k].stop();
    act.reset(); act.play();
    const dur = act.getClip().duration || 1;
    let dLmax = 0, dLmin = 9, dRmax = 0, dRmin = 9, driftP = 0, driftR = 0, wristL = 0;
    const N = 24;
    for (let i = 0; i < N; i++) {
      mixer.setTime(dur * i / N);
      applyHold();
      soldierRoot.updateMatrixWorld(true);
      gunPivot.updateMatrixWorld(true);
      const gW = guardPts.map(p => p.clone().applyMatrix4(gunPivot.matrixWorld));
      const rW = gripPts.map(p => p.clone().applyMatrix4(gunPivot.matrixWorld));
      const plcL = palmPoint(handL, palmLocalL), plcR = palmPoint(handR, palmLocalR);
      const dL = nearest(plcL, gW), dR = nearest(plcR, rW);
      dLmax = Math.max(dLmax, dL); dLmin = Math.min(dLmin, dL);
      dRmax = Math.max(dRmax, dR); dRmin = Math.min(dRmin, dR);
      const holdW = foregripTarget.clone().applyMatrix4(gunPivot.matrixWorld);
      const wl = new THREE.Vector3(); handL.getWorldPosition(wl);
      wristL = Math.max(wristL, wl.distanceTo(holdW));
      driftP = Math.max(driftP, gunPivot.position.distanceTo(gunAnchor));
      driftR = Math.max(driftR, THREE.MathUtils.radToDeg(gunPivot.quaternion.angleTo(gunAnchorQ)));
    }
    res.anims[name] = {
      palmLToHandguardMin: r3(dLmin), palmLToHandguardMax: r3(dLmax),
      palmRToGripMin: r3(dRmin), palmRToGripMax: r3(dRmax),
      wristLToHandguardMax: r3(wristL),
      gunPosDrift: r3(driftP), gunRotDriftDeg: Math.round(driftR * 100) / 100
    };
  }
  res.ok = Object.keys(res.anims).length === 3 && Object.values(res.anims).every(a =>
    a.palmLToHandguardMax < res.thresholds.palmLGuardMax &&
    a.palmRToGripMax < res.thresholds.palmRGripMax &&
    a.gunPosDrift < res.thresholds.gunPosDriftMax &&
    a.gunRotDriftDeg < res.thresholds.gunRotDriftDegMax);
  for (const k of keys) actions[k].stop();
  const back = actions[keepKey] || actions.idle || actions[keys[0]];
  if (back) { back.reset(); back.play(); }
  currentAnimName = actions[keepKey] ? keepKey : (actions.idle ? 'idle' : (keys[0] || ''));
  mixer.setTime(0);
  applyHold();
  return res;
}

"""
s = cut(s, "function runRigChecks() {", "  return res;\n}\n\nfunction setLoad", NEW_CHECKS + "function setLoad", include_end=True)

wr(IDX, s)

t = rd(TST)
t = rep(t,
"      gun: window.__demo.gun, rigChecks: window.__demo.rigChecks, soldier: window.__demo.soldier",
"      gun: window.__demo.gun, gunParts: window.__demo.gunParts, rigChecks: window.__demo.rigChecks, soldier: window.__demo.soldier, soldierMeshes: window.__demo.soldierMeshes")
t = rep(t,
"""  ['char_run', 'shot=char&anim=run&t=0.2'],""",
"""  ['char_run', 'shot=char&anim=run&t=0.2'],
  ['gun', 'shot=gun'],
  ['char_close_idle', 'shot=close&anim=idle&t=0.5'],
  ['char_close_walk', 'shot=close&anim=walk&t=0.35'],
  ['char_close_run', 'shot=close&anim=run&t=0.2'],""")
t = rep(t,
"""  no_console_errors: m.consoleErrors ? m.consoleErrors.length === 0 : null,
  rig_ok: rc.anims ? !!rc.ok : null
};""",
"""  no_console_errors: m.consoleErrors ? m.consoleErrors.length === 0 : null,
  rig_ok: rc.anims ? !!rc.ok : null,
  gun_parts_ok: (m.gunParts && m.gunParts.length) ? m.gunParts.every(p => p.size[0] < 0.16 && p.size[1] < 0.34 && p.size[2] < 0.98) : null
};""")
wr(TST, t)
print('PATCH OK')
