/* main.js — whale-shark 3D: renderer, post FX, 32-shot timeline, captions, scene A choreography. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as TX from './tex.js';
import { buildHome } from './home.js';
import { Actor, sampleKeys } from './character.js';
import { buildScene } from './scenes.js';

const W = 1080, H = 1920;
const DUR = window.WS_DUR || 7.0;
const CAPS = window.WS_CAPS || [];
const SHOTS = window.WS_SHOTS || [[0, DUR, 'home_tank']];
const Q = new URLSearchParams(location.search);

const errs = [];
window.addEventListener('error', e => errs.push(String(e.message || e)));
window.addEventListener('unhandledrejection', e => errs.push('rejection: ' + String(e.reason)));
window.__ERR = errs; window.__ready = false;

const canvas = document.getElementById('c');
const capEl = document.getElementById('capt'), capBox = document.getElementById('cap');
const loadEl = document.getElementById('load'), tmEl = document.getElementById('tm'), slEl = document.getElementById('t'), ppEl = document.getElementById('pp');
const holder = document.getElementById('holder');

/* ---------------- renderer ---------------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, stencil: false });
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

const QUAL = {
  low: { scale: 0.5, ao: false },
  mid: { scale: 0.72, ao: true },
  high: { scale: 1.0, ao: true }
};
let quality = Q.get('q') && QUAL[Q.get('q')] ? Q.get('q') : 'mid';

/* ---------------- scene A (home_tank) ---------------- */
const sceneA = new THREE.Scene();
sceneA.background = new THREE.Color(0x120d0a);
sceneA.environment = envTex;
const cameraA = new THREE.PerspectiveCamera(33, W / H, 0.08, 30);
const home = buildHome(sceneA);

const key = new THREE.DirectionalLight(0xffe0b4, 2.7);
key.position.set(-1.7, 2.55, 1.9); key.target.position.set(0, 1.0, 0.1); sceneA.add(key.target);
key.castShadow = true; key.shadow.mapSize.set(1536, 1536);
key.shadow.camera.left = -1.25; key.shadow.camera.right = 1.25; key.shadow.camera.top = 1.6; key.shadow.camera.bottom = -0.9;
key.shadow.camera.near = 0.3; key.shadow.camera.far = 9; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.022; key.shadow.radius = 5;
sceneA.add(key);
const fill = new THREE.DirectionalLight(0xa9c4ff, 0.55); fill.position.set(1.9, 1.6, 1.4); sceneA.add(fill);
const rim = new THREE.DirectionalLight(0xffd9a0, 0.85); rim.position.set(0.6, 2.2, -1.4); sceneA.add(rim);
const hemi = new THREE.HemisphereLight(0xfff2dd, 0x4a3324, 0.32); sceneA.add(hemi);
const tankLight = new THREE.PointLight(0x8fe3ff, 0.55, 1.2, 2); tankLight.position.set(0, home.TANK.baseY + 0.2, home.TANK.cz + 0.02); sceneA.add(tankLight);

/* character */
let actor = null;
const characterReady = (async () => {
  const gltf = await new GLTFLoader().loadAsync('assets/character.glb');
  actor = new Actor(gltf);
  actor.root.position.set(0.09, 0, -0.24);
  sceneA.add(actor.root);
  actor.update();
  return actor;
})();

const REST_R = { armOutR: -15, armFwdR: 8, elbowR: 28, armTwistR: 0, fingerR: 0.86, thumbR: 0.72 };
const REST_L = { armOutL: -15, armFwdL: 5, elbowL: 16, fingerL: 0.28, thumbL: 0.1 };
const KEYS_A = [
  { t: 0.0, p: { spinePitch: 2, neckPitch: 3, headPitch: 1, headRoll: -2, ...REST_R, ...REST_L } },
  { t: 0.9, p: { spinePitch: 3, neckPitch: 5, headPitch: 3, headRoll: -3, ...REST_R, ...REST_L } },
  { t: 1.55, p: { spinePitch: 5, neckPitch: 8, headPitch: 6, headRoll: -2, ...REST_R, armOutR: -26, armFwdR: 26, elbowR: 38, ...REST_L } },
  { t: 2.30, p: { spinePitch: 9, spineYaw: -3, neckPitch: 10, headPitch: 13, headRoll: -1, armOutR: -34, armFwdR: 82, elbowR: 30, armTwistR: 0, wristPitchR: 4, fingerR: 1.0, thumbR: 0.95, armOutL: 2, armFwdL: 26, elbowL: 62, fingerL: 0.5, thumbL: 0.3 } },
  { t: 2.68, p: { spinePitch: 11, spineYaw: -4, neckPitch: 11, headPitch: 14, headRoll: 0, armOutR: -34, armFwdR: 82, elbowR: 30, armTwistR: 4, wristPitchR: 10, fingerR: 1.0, thumbR: 0.95, armOutL: 2, armFwdL: 26, elbowL: 62, fingerL: 0.5, thumbL: 0.3 } },
  { t: 3.15, p: { spinePitch: 10, spineYaw: -4, neckPitch: 10, headPitch: 13, headRoll: 0, armOutR: -34, armFwdR: 82, elbowR: 30, armTwistR: 4, wristPitchR: 10, fingerR: 1.0, thumbR: 0.95, armOutL: 2, armFwdL: 26, elbowL: 62, fingerL: 0.5, thumbL: 0.3 } },
  { t: 3.95, p: { spinePitch: 4, spineYaw: -2, neckPitch: 7, headPitch: 9, headRoll: -2, ...REST_R, elbowR: 34, armFwdR: 16, ...REST_L, elbowL: 22, armFwdL: 10 } },
  { t: 4.75, p: { spinePitch: 3, spineYaw: 0, neckPitch: 8, headPitch: 10, headRoll: 4, ...REST_R, ...REST_L } },
  { t: 5.35, p: { spinePitch: 3, spineYaw: 2, neckPitch: 7, headPitch: 8, headRoll: 8, ...REST_R, ...REST_L } },
  { t: 6.0, p: { spinePitch: 4, spineYaw: 3, neckPitch: 8, headPitch: 10, headRoll: 3, ...REST_R, ...REST_L } },
  { t: 7.2, p: { spinePitch: 3, spineYaw: 2, neckPitch: 7, headPitch: 8, headRoll: 10, ...REST_R, ...REST_L } }
];
const CAM_KEYS = [
  { t: 0.0, p: { x: 0.03, y: 1.62, z: 2.06, tx: 0.0, ty: 1.30, tz: 0.0 } },
  { t: 2.3, p: { x: 0.015, y: 1.59, z: 1.98, tx: 0.0, ty: 1.29, tz: 0.0 } },
  { t: 4.6, p: { x: 0.0, y: 1.56, z: 1.92, tx: 0.0, ty: 1.27, tz: 0.02 } },
  { t: 7.2, p: { x: 0.012, y: 1.46, z: 1.62, tx: 0.0, ty: 1.24, tz: 0.07 } }
];

const _grip = new THREE.Vector3(), _lip = new THREE.Vector3(), _imp = new THREE.Vector3(), _q1 = new THREE.Quaternion();
const ZAX = new THREE.Vector3(0, 0, 1), XAX = new THREE.Vector3(1, 0, 0);

function waterLevelA(t) {
  const r = TX.sm(t, 2.45, 3.15);
  let h = 0.105 + 0.175 * r;
  if (t > 3.15) h += 0.012 * Math.sin((t - 3.15) * 7) * Math.exp(-(t - 3.15) * 2.2);
  return h;
}
function pourAmountA(t) { return TX.sm(t, 2.40, 2.70) * (1 - TX.sm(t, 3.12, 3.45)); }

function poseA(t) {
  const p = sampleKeys(KEYS_A, t);
  const br = Math.sin(t * 1.9) * 0.5 + 0.5;
  p.spinePitch = (p.spinePitch || 0) + Math.sin(t * 1.7) * 0.45;
  p.hipsY = Math.sin(t * 1.7) * 0.002;
  p.shUpL = br * 0.8; p.shUpR = br * 0.8;
  p.headYaw = (p.headYaw || 0) + Math.sin(t * 0.9 + 0.4) * 1.2;
  p.wristRollR = (p.wristRollR || 0) - 18;   // turn palm toward the handle
  actor.rig.applyPose(p);
  actor.update();
  actor.setExpression(TX.sm(t, 3.9, 4.9) * (1 - 0.35 * TX.sm(t, 5.0, 5.6)), 0.10 * TX.sm(t, 5.4, 6.0), 6 * TX.sm(t, 1.8, 2.4) - 2 * TX.sm(t, 4.2, 5.0), -2);
}

function updateHome(t) {
  if (actor) poseA(t);
  home.setWaterLevel(waterLevelA(t));
  home.setTime(t);
  home.updateMotes(t);
  const dive = TX.sm(t, 2.35, 2.55) * (1 - TX.sm(t, 3.35, 4.3));
  const a = t * 0.62;
  const fx = TX.mix(0.115 * Math.sin(a), 0.175, dive) + Math.sin(t * 7.3) * 0.003 * dive;
  const fz = TX.mix(-0.045 * Math.sin(a * 1.7 + 0.6), 0.03, dive);
  const level = waterLevelA(t);
  const fy = TX.mix(level * 0.55 + 0.03, level * 0.5, dive) + Math.sin(t * 2.3) * 0.008;
  const fish = home.fish.g;
  const vx = Math.cos(a) * 0.115 * 0.62, vz = -Math.cos(a * 1.7 + 0.6) * 0.045 * 1.7 * 0.62;
  fish.position.set(fx, fy, fz);
  fish.rotation.set(0, Math.atan2(-vz * (1 - dive), vx * (1 - dive) + 0.0001) + Math.sin(t * 13) * 0.16 * (1 - dive * 0.6), 0);
  home.fish.tail.rotation.y = Math.sin(t * 13 - 0.9) * 0.55;
  if (actor) {
    actor.gripPoint('Right', _grip);
    home.bucket.position.copy(_grip).add(new THREE.Vector3(0, -0.018, 0.006));
    const pour = pourAmountA(t);
    const tilt = -98 * pour + Math.sin(t * 9.5) * 1.2 * pour;
    _q1.setFromAxisAngle(ZAX, tilt * Math.PI / 180);
    _q1.multiply(new THREE.Quaternion().setFromAxisAngle(XAX, Math.sin(t * 4.2) * 0.02 * (1 - pour)));
    home.bucket.quaternion.copy(_q1);
    home.bucket.updateMatrixWorld(true);
    const on = t > 2.44 && t < 3.22;
    _lip.set(0.096, -0.112, 0); home.bucket.localToWorld(_lip);
    const wTop = home.TANK.baseY + home.W_BASE + level;
    _imp.set(Math.min(0.2, Math.max(-0.2, _lip.x + 0.04)), wTop, home.TANK.cz + 0.015);
    home.setStream(_lip, _imp, on, t);
    home.updateSplash(t, on, _imp);
    home.updateRipples(t, on, _imp);
    home.bucket.userData.innerWater.visible = pour < 0.35;
    // keep the bucket from sinking through the tank rim: clamp stream start to the surface
    if (_lip.y < wTop + 0.02) _lip.y = wTop + 0.02;
  }
  const c = sampleKeys(CAM_KEYS, t);
  cameraA.position.set(c.x, c.y, c.z); cameraA.lookAt(c.tx, c.ty, c.tz);
  cameraA.updateMatrixWorld(true);
}

/* ---------------- composers ---------------- */
const activeRT = () => new THREE.WebGLRenderTarget(Math.round(W * QUAL[quality].scale), Math.round(H * QUAL[quality].scale), { type: THREE.HalfFloatType, samples: 4 });
function makeComposer(scene, camera, withAO) {
  const s = QUAL[quality].scale;
  renderer.setSize(Math.round(W * s), Math.round(H * s), false);
  const rt = activeRT();
  const comp = new EffectComposer(renderer, rt);
  comp.setSize(Math.round(W * s), Math.round(H * s));
  comp.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (withAO) {
    gtao = new GTAOPass(scene, camera, Math.round(W * s), Math.round(H * s));
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.updateGtaoMaterial({ radius: 0.22, distanceExponent: 1.1, thickness: 1.0, scale: 1.0, samples: 16, distanceFallOff: 1.0 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 12 });
    gtao.enabled = QUAL[quality].ao;
    comp.addPass(gtao);
  }
  comp.addPass(new OutputPass());
  return { comp, gtao };
}

/* ---------------- multi-shot manager ---------------- */
let active = null; // { name, update, render }
function activate(name, dur) {
  if (active && active.name === name) return;
  if (active && active.composer) { try { active.composer.dispose(); } catch (e) { } }
  if (name === 'home_tank') {
    const { comp, gtao } = makeComposer(sceneA, cameraA, true);
    active = { name, gt: 'home', composer: comp, gtao, render(t) { updateHome(t); comp.render(); } };
  } else {
    const obj = buildScene(name);
    const { comp } = makeComposer(obj.scene, obj.camera, false);
    active = { name, gt: '3d', composer: comp, obj, render(t, lt, d) { obj.update(lt, d); comp.render(); } };
  }
}

/* ---------------- captions ---------------- */
let lastCap = null;
function setCaption(t) {
  let w = null;
  for (let i = 0; i < CAPS.length; i++) { const c = CAPS[i]; if (t >= c[0] && t < c[1]) { w = c[2]; break; } }
  if (!capEl) return;
  if (!w) { if (lastCap !== null) { capBox.style.opacity = '0'; lastCap = null; } return; }
  if (w !== lastCap) { capEl.textContent = w; lastCap = w; capBox.style.opacity = '1'; capBox.classList.remove('pop'); void capBox.offsetWidth; capBox.classList.add('pop'); }
}
function sizeCaption() { if (!capBox || !holder) return; const w = holder.clientWidth || 360; capBox.style.fontSize = Math.round(w * 0.125) + 'px'; }
window.addEventListener('resize', sizeCaption); sizeCaption();

/* ---------------- timeline ---------------- */
function shotAt(t) {
  for (let i = 0; i < SHOTS.length; i++) { const s = SHOTS[i]; if (t >= s[0] && t < s[1]) return s; }
  return SHOTS[SHOTS.length - 1];
}
function renderAt(t) {
  t = Math.max(0, Math.min(DUR, t));
  const s = shotAt(t); const dur = s[1] - s[0]; const lt = t - s[0];
  activate(s[2], dur);
  if (active.gt === 'home') active.render(lt);
  else active.render(t, lt, dur);
  setCaption(t);
  if (tmEl) tmEl.textContent = fmt(t);
  if (slEl && document.activeElement !== slEl) slEl.value = String(t);
}
function fmt(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + ('0' + s).slice(-2); }
let playing = false, tPlay = 0, lastNow = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (!playing) { lastNow = now; return; }
  const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
  tPlay += dt;
  if (tPlay > DUR) tPlay = 0;
  renderAt(tPlay);
}

/* ---------------- boot ---------------- */
(async function boot() {
  try {
    if (loadEl) loadEl.textContent = 'جاري تجهيز المشهد…';
    await characterReady;
    window.__ready = true;
    if (loadEl) loadEl.style.display = 'none';
    const t0 = parseFloat(Q.get('t'));
    renderAt(isFinite(t0) ? t0 : 0);
    if (!isFinite(t0)) { playing = true; tPlay = 0; if (ppEl) ppEl.textContent = '❚❚'; }
    requestAnimationFrame(loop);
  } catch (e) { errs.push('boot: ' + (e && e.stack || e)); if (loadEl) { loadEl.style.display = 'flex'; loadEl.textContent = 'خطأ: ' + (e && e.message || e); } }
})();

/* UI */
if (ppEl) ppEl.addEventListener('click', () => { playing = !playing; ppEl.textContent = playing ? '❚❚' : '▶'; if (playing) { lastNow = performance.now(); } });
if (slEl) { slEl.max = String(DUR); slEl.addEventListener('input', () => { playing = false; if (ppEl) ppEl.textContent = '▶'; tPlay = parseFloat(slEl.value); renderAt(tPlay); }); }

/* QA hooks */
window.__seek = (t) => { playing = false; if (ppEl) ppEl.textContent = '▶'; tPlay = t; renderAt(t); return true; };
window.__play = (b) => { playing = !!b; if (ppEl) ppEl.textContent = playing ? '❚❚' : '▶'; if (playing) lastNow = performance.now(); return playing; };
window.__dur = DUR;
window.__shots = SHOTS;
window.__diag = () => {
  const d = { quality, shot: active && active.name, size: [canvas.width, canvas.height], errors: errs.slice(0, 10) };
  if (active && active.gt === 'home' && actor) {
    const g = (n) => { const v = actor.rig.wp(n); return [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)]; };
    d.bones = {};
    for (const n of ['Head', 'RightArm', 'RightForeArm', 'RightHand', 'RightHandIndex1', 'RightHandIndex2', 'RightHandIndex3', 'RightHandMiddle1']) if (actor.rig.has(n)) d.bones[n] = g(n);
    d.palm = actor.gripPoint('Right', new THREE.Vector3()).toArray().map(v => +v.toFixed(3));
    d.bucket = home.bucket.position.toArray().map(v => +v.toFixed(3));
  }
  return d;
};
window.__probe = (t) => {
  renderAt(t);
  const c2 = document.createElement('canvas'); c2.width = 54; c2.height = 96; const g2 = c2.getContext('2d');
  g2.drawImage(canvas, 0, 0, 54, 96);
  const d = g2.getImageData(0, 0, 54, 96).data; let sum = 0, nb = 0;
  for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += l; if (l > 12) nb++; }
  return { mean: Math.round(sum / (d.length / 4)), nonblack: Math.round(nb / (d.length / 4) * 100) };
};
window.__bench = (t, n) => {
  const t0 = performance.now(); const gl = renderer.getContext();
  for (let i = 0; i < (n || 3); i++) { renderAt(t); gl.finish(); }
  return { ms: (performance.now() - t0) / (n || 3), quality };
};
