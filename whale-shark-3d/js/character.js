/* character.js — loads the rigged human GLB, restyles its materials, and plays the procedural performance. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Rig } from './rig.js';
import * as TX from './tex.js';

const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

export class Actor {
  constructor(gltf, opt = {}) {
    this.root = gltf.scene;
    this.root.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        if (o.material) { o.material.envMapIntensity = 0.55; if (o.material.map) o.material.map.anisotropy = 8; }
      }
    });
    this.rig = new Rig(this.root);
    this.morphs = {};
    this.root.traverse(o => { if (o.isMesh && o.morphTargetDictionary) for (const k in o.morphTargetDictionary) (this.morphs[k] = this.morphs[k] || []).push([o, o.morphTargetDictionary[k]]); });

    // style: hide beard, keep hair but drop the hat (hat + hair share the Wolf3D_Headwear mesh)
    const hide = ['Mesh', 'Wolf3D_Beard'];
    this.root.traverse(o => { if (o.isMesh && hide.includes(o.name)) o.visible = false; });
    this.root.traverse(o => {
      if (o.isMesh && o.name === 'Wolf3D_Headwear' && o.geometry && o.geometry.index && o.geometry.attributes.position) {
        const g = o.geometry, pos = g.attributes.position, ix = g.index;
        const n = pos.count, par = new Int32Array(n);
        for (let i = 0; i < n; i++) par[i] = i;
        const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
        for (let i = 0; i < ix.count; i += 3) {
          const a = find(ix.getX(i)), b = find(ix.getX(i + 1));
          if (b !== a) par[b] = a;
          const c = find(ix.getX(i + 2)); if (c !== a) par[c] = a;
        }
        const rootOf = new Int32Array(n), minY = new Map();
        for (let i = 0; i < n; i++) { const r = find(i); rootOf[i] = r; const y = pos.getY(i); const m = minY.get(r); if (m === undefined || y < m) minY.set(r, y); }
        const keep = [];
        for (let i = 0; i < ix.count; i += 3) {
          const a0 = ix.getX(i), a1 = ix.getX(i + 1), a2 = ix.getX(i + 2);
          if (minY.get(rootOf[a0]) < 1.70) keep.push(a0, a1, a2);
        }
        g.setIndex(keep);
        g.computeBoundingSphere();
      }
    });
    this.root.traverse(o => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        m.metalness = 0;
        if (m.name === 'Wolf3D_Outfit_Top') { m.color.set('#f0b13a'); m.roughness = 0.82; }
        else if (m.name === 'Wolf3D_Outfit_Bottom') { m.color.set('#3b4a63'); m.roughness = 0.85; }
        else if (m.name === 'Wolf3D_Skin') { m.roughness = 0.52; m.color.setRGB(1, 1, 1); }
        else if (m.name === 'Wolf3D_Body') { m.roughness = 0.55; }
        else if (m.name === 'Wolf3D_Outfit_Footwear') { m.roughness = 0.45; }
        else if (m.name === 'Wolf3D_Eye') { m.roughness = 0.12; }
      }
    });
    this.scale = 0.96;
    this.root.scale.setScalar(this.scale);
    this.root.updateMatrixWorld(true);
  }

  setMorph(name, w) {
    const arr = this.morphs[name]; if (!arr) return;
    for (const [mesh, idx] of arr) { if (!mesh.morphTargetInfluences) continue; mesh.morphTargetInfluences[idx] = w; }
  }
  setExpression(smile, open, eyePitch, eyeYaw) {
    this.setMorph('mouthSmile', smile || 0); this.setMorph('mouthOpen', open || 0);
    if (eyePitch || eyeYaw) {
      for (const n of ['LeftEye', 'RightEye']) { const b = this.rig.b(n); if (b) { this.rig.rotW(b, new THREE.Vector3(1, 0, 0), (eyePitch || 0) * Math.PI / 180); this.rig.rotW(b, new THREE.Vector3(0, 1, 0), (eyeYaw || 0) * Math.PI / 180); } }
    }
  }
  /* world-space grip point (palm centre) of a hand */
  gripPoint(side, out) {
    const hand = this.rig.b(side + 'Hand'); const kn = this.rig.b(side + 'HandMiddle1');
    out = out || new THREE.Vector3();
    if (kn) { hand.getWorldPosition(out); kn.getWorldPosition(_v); out.addScaledVector(_v.sub(out), 0.62); } else hand.getWorldPosition(out);
    return out;
  }
  update() { this.root.updateMatrixWorld(true); }
}

export function sampleKeys(keys, t) {
  const out = {};
  if (t <= keys[0].t) return Object.assign(out, keys[0].p);
  if (t >= keys[keys.length - 1].t) return Object.assign(out, keys[keys.length - 1].p);
  let i = 0; while (i < keys.length - 2 && keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[i + 1];
  const x = (t - a.t) / (b.t - a.t); const s = x * x * (3 - 2 * x);
  const names = new Set([...Object.keys(a.p), ...Object.keys(b.p)]);
  for (const n of names) { const va = a.p[n] || 0, vb = b.p[n] || 0; out[n] = va + (vb - va) * s; }
  return out;
}
