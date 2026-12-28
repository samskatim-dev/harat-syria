/* rig.js — procedural world-space posing for the rigged human (Ready Player Me / Mixamo-style skeleton). */
import * as THREE from 'three';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
const _pq = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _q = new THREE.Quaternion();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

export class Rig {
  constructor(root) {
    this.root = root;
    this.bones = {};
    this.rest = {};
    this.restPos = {};
    this.all = [];
    root.traverse(o => {
      if (o.isBone) {
        const n = o.name.replace(/^mixamorig[:_]?/, '');
        this.bones[n] = o; this.all.push(o);
        this.rest[n] = o.quaternion.clone(); this.restPos[n] = o.position.clone();
      }
    });
    this.height = 1.873;
    this.side = root.getObjectByName('LeftShoulder') ? 'L' : 'L';
    root.updateMatrixWorld(true);
    this._initCurl();
  }
  has(n) { return !!this.bones[n]; }
  b(n) { return this.bones[n]; }

  _initCurl() {
    // For each hand: find curl axis in the HAND's local frame + sign, from the rest pose.
    this.curl = {};
    for (const s of ['Left', 'Right']) {
      const hand = this.bones[s + 'Hand']; if (!hand) continue;
      const i1 = this.bones[s + 'HandIndex1'], p1 = this.bones[s + 'HandPinky1'], m1 = this.bones[s + 'HandMiddle1'];
      if (!i1 || !p1) continue;
      const wp = (b) => b.getWorldPosition(new THREE.Vector3());
      const hi = wp(i1), hp = wp(p1), hm = wp(m1), hh = wp(hand);
      const fingerDir = hm.clone().sub(hh).normalize();               // hand -> knuckles
      const knuckle = hi.clone().sub(hp).normalize();                 // pinky -> index line
      // curl axis in world rest space, perpendicular to both
      const axisW = new THREE.Vector3().crossVectors(knuckle, fingerDir).normalize();
      // palm direction guess: toward the body midline (hands rest near the hips, palms facing in)
      const sign = hh.x > 0 ? -1 : 1;
      const palmDir = new THREE.Vector3(sign, -0.35, 0.15).normalize();
      const perf = new THREE.Vector3().crossVectors(axisW, fingerDir); // d(dir)/dθ
      const sgn = perf.dot(palmDir) >= 0 ? 1 : -1;
      // express axis in hand local space
      const hq = hand.getWorldQuaternion(new THREE.Quaternion());
      const axisL = axisW.clone().applyQuaternion(hq.clone().invert()).multiplyScalar(sgn).normalize();
      this.curl[s] = { axisL };
      this.curl[s[0]] = this.curl[s];
    }
  }

  reset() {
    for (const n in this.bones) { this.bones[n].quaternion.copy(this.rest[n]); }
    for (const n in this.bones) {
      const r = this.restPos[n], b = this.bones[n];
      if (b.position.distanceToSquared(r) > 1e-12) b.position.copy(r);
    }
  }
  /* rotate a bone by `ang` radians about a WORLD axis through its own origin (parents must be posed first) */
  rotW(bone, axis, ang) {
    if (!bone || Math.abs(ang) < 1e-7) return;
    if (bone.parent) bone.parent.getWorldQuaternion(_pq); else _pq.identity();
    bone.getWorldQuaternion(_wq);
    _q.setFromAxisAngle(axis, ang);
    _wq.premultiply(_q);
    bone.quaternion.copy(_pq.invert()).multiply(_wq);
  }
  rotN(name, axis, ang) { this.rotW(this.bones[name], axis, ang); }

  setHipsOffset(x, y, z) {
    const h = this.bones.Hips; if (!h) return;
    h.position.copy(this.restPos.Hips); h.position.x += x; h.position.y += y; h.position.z += z;
  }

  fingerCurl(side, curl, thumbCurl) {
    const c = this.curl[side]; if (!c) return;
    const hand = this.bones[side + 'Hand'];
    const hq = hand.getWorldQuaternion(new THREE.Quaternion());
    const axis = c.axisL.clone().applyQuaternion(hq).normalize();
    for (const f of FINGERS) {
      const b1 = this.bones[side + 'Hand' + f + '1']; if (!b1) continue;
      const a1 = axis;
      this.rotW(b1, a1, curl * 1.05);
      this.rotW(this.bones[side + 'Hand' + f + '2'], a1, curl * 1.25);
      this.rotW(this.bones[side + 'Hand' + f + '3'], a1, curl * 0.85);
    }
    const t1 = this.bones[side + 'HandThumb1'];
    if (t1) {
      const tc = thumbCurl == null ? curl : thumbCurl;
      if (tc > 0.001) {
        const ta = axis;
        const tdir = this.bones[side + 'HandThumb2'] ? this.bones[side + 'HandThumb2'].getWorldPosition(new THREE.Vector3()).sub(t1.getWorldPosition(new THREE.Vector3())).normalize() : null;
        // thumb curls across the palm: rotate about the axis perpendicular to thumb dir and the hand axis
        const hdir = this.bones[side + 'HandMiddle1'].getWorldPosition(new THREE.Vector3()).sub(hand.getWorldPosition(new THREE.Vector3())).normalize();
        const ax = tdir ? new THREE.Vector3().crossVectors(tdir, hdir).normalize() : ta;
        this.rotW(t1, ax, -tc * 0.55);
        this.rotW(this.bones[side + 'HandThumb2'], ax, -tc * 0.75);
        this.rotW(this.bones[side + 'HandThumb3'], ax, -tc * 0.55);
      }
    }
  }

  /* apply a pose object of channel -> number (degrees unless noted). Missing channels = 0. */
  applyPose(p) {
    this.reset();
    const R = Math.PI / 180;
    this.setHipsOffset(p.hipsX || 0, p.hipsY || 0, p.hipsZ || 0);
    if (p.hipsPitch) this.rotN('Hips', X, p.hipsPitch * R);
    if (p.hipsYaw) this.rotN('Hips', Y, p.hipsYaw * R);
    if (p.hipsRoll) this.rotN('Hips', Z, p.hipsRoll * R);
    const sp = p.spinePitch || 0, sy = p.spineYaw || 0, sr = p.spineRoll || 0;
    this.rotN('Spine', X, sp * 0.28 * R); this.rotN('Spine1', X, sp * 0.36 * R); this.rotN('Spine2', X, sp * 0.36 * R);
    if (sy) { this.rotN('Spine', Y, sy * 0.3 * R); this.rotN('Spine1', Y, sy * 0.35 * R); this.rotN('Spine2', Y, sy * 0.35 * R); }
    if (sr) { this.rotN('Spine', Z, sr * 0.3 * R); this.rotN('Spine1', Z, sr * 0.35 * R); this.rotN('Spine2', Z, sr * 0.35 * R); }
    const nk = p.neckPitch || 0;
    this.rotN('Neck', X, nk * 0.45 * R); this.rotN('Head', X, (nk * 0.55 + (p.headPitch || 0)) * R);
    if (p.headYaw) this.rotN('Head', Y, p.headYaw * R);
    if (p.headRoll) this.rotN('Head', Z, p.headRoll * R);
    for (const side of ['Left', 'Right']) {
      const k = side[0], s = k === 'L' ? 1 : -1;
      const g = (name) => p[name + k] || 0;
      this.rotW(this.bones[side + 'Shoulder'], Z, s * (g('shUp')) * R);
      this.rotW(this.bones[side + 'Shoulder'], X, -g('shFwd') * R);
      const up = this.bones[side + 'Arm'], fo = this.bones[side + 'ForeArm'], hd = this.bones[side + 'Hand'];
      if (g('armOut')) this.rotW(up, Z, s * g('armOut') * R);
      if (g('armFwd')) this.rotW(up, X, -g('armFwd') * R);
      if (g('armTwist')) this.rotW(up, Y, s * g('armTwist') * R);
      if (g('elbow')) this.rotW(fo, X, -g('elbow') * R);
      if (g('elbowTwist')) this.rotW(fo, Y, s * g('elbowTwist') * R);
      if (g('wristPitch')) this.rotW(hd, X, g('wristPitch') * R);
      if (g('wristYaw')) this.rotW(hd, Y, g('wristYaw') * R);
      if (g('wristRoll')) this.rotW(hd, Z, s * g('wristRoll') * R);
      const fc = p['finger' + k];
      if (fc) this.fingerCurl(side, fc, p['thumb' + k]);
    }
  }

  wp(name, out) { return this.bones[name].getWorldPosition(out || new THREE.Vector3()); }
}
