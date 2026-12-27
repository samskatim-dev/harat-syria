import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const W = 1080, H = 1920, FPS = 30, DUR = 10.0, DEG = Math.PI / 180, S = 1.65;
const errors = [];
window.__ERR = errors; window.__ready = false;
const el = (id) => document.getElementById(id);
const canvas = el('c'), statusEl = el('load'), tmEl = el('tm'), slEl = el('t'), ppEl = el('pp');
function setLoad(s) { if (statusEl) statusEl.textContent = s; }
function showErr(s) { if (statusEl) { statusEl.style.display = 'flex'; statusEl.textContent = 'خطأ: ' + s; } }
window.addEventListener('error', e => { errors.push(String(e.message || e)); showErr(String(e.message || e)); });
window.addEventListener('unhandledrejection', e => { errors.push('rejection: ' + String(e.reason)); showErr(String(e.reason)); });
if (console && console.error) { const _ce = console.error.bind(console); console.error = function () { try { errors.push(Array.prototype.slice.call(arguments).map(String).join(' ').slice(0, 600)); } catch (x) {} _ce.apply(null, arguments); }; }

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t, a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(ix, iz) { let n = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); n = n ^ (n >>> 16); return ((n >>> 0) % 100000) / 100000; }
function vnoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz; const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function groundH(x, z) {
  const r = Math.hypot(x, z);
  const bowl = -0.36 * (1 - smooth(r, 2.0, 5.2));
  const bank = 0.12 * smooth(r, 4.5, 12.0);
  const n = (vnoise(x * 0.35 + 3.1, z * 0.35 - 1.7) - 0.5) * 0.10 + (vnoise(x * 1.4, z * 1.4) - 0.5) * 0.025;
  return bowl + bank + n * (0.35 + 0.65 * smooth(r, 2.0, 6.0));
}

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = true;

const scene = new THREE.Scene();
const FOGCOL = [0.78, 0.74, 0.63];
scene.fog = new THREE.FogExp2(new THREE.Color().setRGB(FOGCOL[0], FOGCOL[1], FOGCOL[2], THREE.LinearSRGBColorSpace), 0.0052);
const camera = new THREE.PerspectiveCamera(37, W / H, 0.03, 900);

// ---------------------------------------------------------------- palette (env)
const ENV = {
  sunDir: new THREE.Vector3(-0.48, 0.56, 0.60).normalize(),
  sunCol: [1.0, 0.85, 0.63], sunInt: 2.55,
  ambSky: [0.30, 0.40, 0.57], ambGnd: [0.27, 0.19, 0.10],
  zenith: [0.075, 0.25, 0.62], horizon: [0.74, 0.76, 0.76],
  fogCol: FOGCOL, fogDen: 0.0052,
  exp: 1.0, bloom: 0.24, sunGlow: 0.55, sunSize: 0.042,
};
const exp = ENV.exp;

// ---------------------------------------------------------------- sky dome
const skyU = {
  uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color() }, uSunGlow: { value: 0.5 }, uSunSize: { value: 0.045 }, uExp: { value: 1 },
};
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    varying vec3 vDir; uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol;
    uniform float uSunGlow; uniform float uSunSize; uniform float uExp;
    void main(){
      vec3 d = normalize(vDir); float dy = d.y;
      float t = pow(max(dy, 0.0), 0.6);
      vec3 col = mix(uHor, uZen, t);
      float ca = clamp(dot(d, uSunDir), -1.0, 1.0); float ang = acos(ca);
      float g = (exp(-pow(ang / (uSunSize * 2.2), 2.0)) * 1.4 + exp(-pow(ang / (uSunSize * 9.0), 2.0)) * 0.45) * uSunGlow;
      float disc = ang < uSunSize ? uSunGlow * 2.6 : 0.0;
      float hz = exp(-max(dy, 0.0) / 0.07) * 0.22;
      col += g * uSunCol + disc * uSunCol + hz * uHor * 1.2;
      gl_FragColor = vec4(col * uExp, 1.0);
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 40, 24), skyMat);
sky.renderOrder = -1000; sky.frustumCulled = false; scene.add(sky);
skyU.uZen.value.setRGB(ENV.zenith[0], ENV.zenith[1], ENV.zenith[2], THREE.LinearSRGBColorSpace);
skyU.uHor.value.setRGB(ENV.horizon[0], ENV.horizon[1], ENV.horizon[2], THREE.LinearSRGBColorSpace);
skyU.uSunDir.value.copy(ENV.sunDir);
skyU.uSunCol.value.setRGB(ENV.sunCol[0] * ENV.sunInt, ENV.sunCol[1] * ENV.sunInt, ENV.sunCol[2] * ENV.sunInt, THREE.LinearSRGBColorSpace);
skyU.uSunGlow.value = ENV.sunGlow; skyU.uSunSize.value = ENV.sunSize; skyU.uExp.value = exp;

// ---------------------------------------------------------------- lights
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
const SH_EXT = 7.0;
{ const sc = sun.shadow.camera; sc.left = -SH_EXT; sc.right = SH_EXT; sc.top = SH_EXT; sc.bottom = -SH_EXT; sc.near = 0.5; sc.far = 70; sc.updateProjectionMatrix(); }
scene.add(sun); scene.add(sun.target);
sun.color.setRGB(ENV.sunCol[0], ENV.sunCol[1], ENV.sunCol[2], THREE.LinearSRGBColorSpace);
sun.intensity = ENV.sunInt * 0.8 * Math.PI * exp;
sun.position.copy(ENV.sunDir).multiplyScalar(24); sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld();
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
hemi.color.setRGB(ENV.ambSky[0], ENV.ambSky[1], ENV.ambSky[2], THREE.LinearSRGBColorSpace);
hemi.groundColor.setRGB(ENV.ambGnd[0], ENV.ambGnd[1], ENV.ambGnd[2], THREE.LinearSRGBColorSpace);
hemi.intensity = 1.15 * Math.PI * exp; scene.add(hemi);

// env map (procedural sky -> PMREM) for subtle reflections on the skin
const pmrem = new THREE.PMREMGenerator(renderer);
{
  const EQ_W = 64, EQ_H = 32, data = new Uint16Array(EQ_W * EQ_H * 4);
  for (let j = 0; j < EQ_H; j++) {
    const elv = (0.5 - (j + 0.5) / EQ_H) * Math.PI, ce = Math.cos(elv), se = Math.sin(elv);
    for (let i = 0; i < EQ_W; i++) {
      const az = ((i + 0.5) / EQ_W) * Math.PI * 2, dx = ce * Math.cos(az), dy = se, dz = ce * Math.sin(az);
      const t = Math.pow(Math.max(dy, 0), 0.6);
      let r = ENV.horizon[0] * (1 - t) + ENV.zenith[0] * t, g = ENV.horizon[1] * (1 - t) + ENV.zenith[1] * t, b = ENV.horizon[2] * (1 - t) + ENV.zenith[2] * t;
      if (dy < 0) { const k = Math.min(1, -dy * 1.4); r = r * (1 - k) + ENV.ambGnd[0] * k; g = g * (1 - k) + ENV.ambGnd[1] * k; b = b * (1 - k) + ENV.ambGnd[2] * k; }
      const ca = Math.max(-1, Math.min(1, dx * ENV.sunDir.x + dy * ENV.sunDir.y + dz * ENV.sunDir.z));
      const ang = Math.acos(ca), gl = (Math.exp(-Math.pow(ang / (ENV.sunSize * 2.2), 2)) * 1.4 + Math.exp(-Math.pow(ang / (ENV.sunSize * 9), 2)) * 0.45) * ENV.sunGlow;
      r += gl * ENV.sunCol[0] * ENV.sunInt * 0.55; g += gl * ENV.sunCol[1] * ENV.sunInt * 0.55; b += gl * ENV.sunCol[2] * ENV.sunInt * 0.55;
      const k = (j * EQ_W + i) * 4;
      data[k] = THREE.DataUtils.toHalfFloat(Math.min(20, Math.max(0, r)));
      data[k + 1] = THREE.DataUtils.toHalfFloat(Math.min(20, Math.max(0, g)));
      data[k + 2] = THREE.DataUtils.toHalfFloat(Math.min(20, Math.max(0, b)));
      data[k + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  const tex = new THREE.DataTexture(data, EQ_W, EQ_H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const rt = pmrem.fromEquirectangular(tex); tex.dispose();
  scene.environment = rt.texture;
}

// ---------------------------------------------------------------- ground (cracked mud, canvas texture)
function makeCrackTex() {
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), d = img.data;
  const G = 9; // voronoi cells per tile
  function seed(i, j) {
    const wi = ((i % G) + G) % G, wj = ((j % G) + G) % G;
    const ox = Math.floor(i / G) * G, oz = Math.floor(j / G) * G;
    return [ox + (wi + 0.5 + (hash2(wi + 11, wj + 37) - 0.5) * 0.85), oz + (wj + 0.5 + (hash2(wi + 53, wj + 7) - 0.5) * 0.85)];
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const cx = (x + 0.5) / N * G, cz = (y + 0.5) / N * G;
      const ix = Math.floor(cx), iz = Math.floor(cz);
      let f1 = 1e9, f2 = 1e9;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const s = seed(ix + di, iz + dj); const dd = Math.hypot(cx - s[0], cz - s[1]);
        if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
      }
      const edge = f2 - f1;
      const crack = 1 - smooth(edge, 0.0, 0.085);
      const big = vnoise(x * 0.02 + 1.3, y * 0.02 + 4.7), med = vnoise(x * 0.08 + 9.1, y * 0.08 + 2.2);
      const grain = hash2(x * 7 + 3, y * 7 + 5);
      let r = 0.70 + 0.16 * (big - 0.5) + 0.12 * (med - 0.5) + 0.05 * (grain - 0.5);
      let g = 0.58 + 0.14 * (big - 0.5) + 0.10 * (med - 0.5) + 0.05 * (grain - 0.5);
      let b = 0.40 + 0.10 * (big - 0.5) + 0.08 * (med - 0.5) + 0.04 * (grain - 0.5);
      const k = 1 - 0.72 * crack;
      r *= k; g *= k; b *= k;
      const o = (y * N + x) * 4;
      d[o] = clamp(r, 0, 1) * 255; d[o + 1] = clamp(g, 0, 1) * 255; d[o + 2] = clamp(b, 0, 1) * 255; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
const crackTex = makeCrackTex();
crackTex.repeat.set(15, 15);
{
  const gGeo = new THREE.PlaneGeometry(110, 110, 150, 150); gGeo.rotateX(-Math.PI / 2);
  const p = gGeo.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); const h = groundH(x, z); p.setY(i, h);
    const wet = smooth(-h, 0.05, 0.22); // deeper = wetter/darker
    const n = vnoise(x * 0.4 + 5, z * 0.4 + 9);
    let lr = 1.0 - 0.36 * wet - 0.10 * (n - 0.5); let lg = 1.0 - 0.40 * wet - 0.10 * (n - 0.5); let lb = 1.0 - 0.44 * wet - 0.10 * (n - 0.5);
    col[i * 3] = Math.pow(clamp(lr, 0, 1), 2.2); col[i * 3 + 1] = Math.pow(clamp(lg, 0, 1), 2.2); col[i * 3 + 2] = Math.pow(clamp(lb, 0, 1), 2.2);
  }
  gGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  gGeo.computeVertexNormals();
  const gMat = new THREE.MeshStandardMaterial({ map: crackTex, vertexColors: true, roughness: 0.96, metalness: 0 });
  const ground = new THREE.Mesh(gGeo, gMat); ground.receiveShadow = true; scene.add(ground);
}

// ---------------------------------------------------------------- water plane
const waterU = {
  uTime: { value: 0 }, uAmp: { value: 0.012 }, uLen: { value: 0.9 }, uDeep: { value: new THREE.Color() },
  uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFogDen: { value: 0.0052 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uExp: { value: 1 },
};
const waterMat = new THREE.ShaderMaterial({
  uniforms: waterU, fog: false,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    varying vec3 vW; uniform float uTime; uniform float uAmp; uniform float uLen; uniform vec3 uDeep;
    uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uFogCol; uniform float uFogDen;
    uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uExp;
    void main(){
      float wx = vW.x, wz = vW.z; float k1 = 6.28318 / uLen; float a = uAmp;
      float ph = (wx * 0.8 + wz * 0.6) * k1 + uTime * 1.35;
      float gx = 0.8 * k1 * a * 0.60 * cos(ph); float gz = 0.6 * k1 * a * 0.60 * cos(ph);
      ph = (wx * -0.5 + wz * 0.86) * k1 * 1.7 + uTime * 1.95;
      gx += -0.5 * k1 * 1.7 * a * 0.36 * cos(ph); gz += 0.86 * k1 * 1.7 * a * 0.36 * cos(ph);
      ph = (wx * 0.95 + wz * -0.3) * k1 * 3.1 + uTime * 2.7;
      gx += 0.95 * k1 * 3.1 * a * 0.20 * cos(ph); gz += -0.3 * k1 * 3.1 * a * 0.20 * cos(ph);
      vec3 N = normalize(vec3(-gx, 1.0, -gz));
      vec3 V = vW - cameraPosition; float dist = length(V); vec3 D = V / max(dist, 1e-5);
      float dn = dot(D, N); float ndv = max(-dn, 0.0); float f5 = 1.0 - ndv; float fres = 0.03 + 0.97 * f5 * f5 * f5 * f5 * f5;
      vec3 R = D - 2.0 * dn * N; float t2 = pow(max(R.y, 0.0), 0.6); vec3 refl = mix(uHor, uZen, t2);
      float ca = max(dot(R, uSunDir), 0.0); float glint = pow(ca, 220.0) * 6.0 + pow(ca, 36.0) * 0.45;
      vec3 col = fres * refl + (1.0 - fres) * uDeep + glint * uSunCol;
      float fa = 1.0 - exp(-pow(uFogDen * dist, 2.0)); col = col * (1.0 - fa) + uFogCol * fa;
      gl_FragColor = vec4(col * uExp, 1.0);
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), waterMat);
water.geometry.rotateX(-Math.PI / 2);
water.position.set(0, 0.03, 0); water.scale.set(11, 1, 11); water.frustumCulled = false; scene.add(water);
waterU.uDeep.value.setRGB(0.13, 0.13, 0.09, THREE.LinearSRGBColorSpace);
waterU.uZen.value.copy(skyU.uZen.value); waterU.uHor.value.copy(skyU.uHor.value);
waterU.uFogCol.value.copy(scene.fog.color); waterU.uFogDen.value = ENV.fogDen;
waterU.uSunDir.value.copy(ENV.sunDir);
waterU.uSunCol.value.setRGB(ENV.sunCol[0] * ENV.sunInt, ENV.sunCol[1] * ENV.sunInt, ENV.sunCol[2] * ENV.sunInt, THREE.LinearSRGBColorSpace);
waterU.uExp.value = exp;

// ---------------------------------------------------------------- grass clumps (merged)
function buildGrass() {
  const rnd = mulberry32(20261227);
  const P = [], C = [], I = []; let vi = 0;
  function addClump(cx, cz, scale) {
    const n = 7 + Math.floor(rnd() * 6);
    for (let b = 0; b < n; b++) {
      const ang = rnd() * 6.2832, lean = 0.22 + rnd() * 0.5, h = (0.65 + rnd() * 0.8) * scale, w = 0.016 + rnd() * 0.012;
      const ox = (rnd() - 0.5) * 0.30 * scale, oz = (rnd() - 0.5) * 0.30 * scale;
      const dx = Math.cos(ang), dz = Math.sin(ang), sx = -dz, sz = dx;
      const segs = 4, base = vi, y0 = groundH(cx + ox, cz + oz) - 0.03;
      for (let j = 0; j <= segs; j++) {
        const t = j / segs, ww = w * (1 - 0.9 * t) + 0.001, bend = lean * h * t * t * 0.85;
        const px = cx + ox + dx * bend, pz = cz + oz + dz * bend, yy = y0 + h * t * (1 - 0.15 * lean * t);
        P.push(px - sx * ww, yy, pz - sz * ww, px + sx * ww, yy, pz + sz * ww);
        const cr = 0.34 + 0.62 * t, cg = 0.28 + 0.56 * t, cb = 0.10 + 0.26 * t;
        C.push(Math.pow(cr, 2.2), Math.pow(cg, 2.2), Math.pow(cb, 2.2), Math.pow(cr, 2.2), Math.pow(cg, 2.2), Math.pow(cb, 2.2));
        vi += 2;
      }
      for (let j = 0; j < segs; j++) { const a = base + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  // ring around the pool + further field
  for (let k = 0; k < 170; k++) {
    const ang = rnd() * 6.2832, rr = 5.4 + Math.pow(rnd(), 0.7) * 17.0;
    addClump(Math.cos(ang) * rr, Math.sin(ang) * rr, 0.75 + rnd() * 0.7);
  }
  for (let k = 0; k < 50; k++) { // isolated clumps near the rim
    const ang = rnd() * 6.2832, rr = 4.9 + rnd() * 1.6;
    addClump(Math.cos(ang) * rr, Math.sin(ang) * rr, 0.6 + rnd() * 0.35);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; scene.add(m);
}
buildGrass();

// ---------------------------------------------------------------- acacia silhouettes
function makeAcacia(x, z, s, seed) {
  const rnd = mulberry32(seed), g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a26, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5a6a2c, roughness: 0.95 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x6d7a36, roughness: 0.95 });
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.17 * s, 2.9 * s, 7), trunkMat);
  tr.position.y = 1.45 * s; tr.rotation.z = (rnd() - 0.5) * 0.16; tr.castShadow = true; g.add(tr);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + rnd() * 0.4, br = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.075 * s, 1.9 * s, 6), trunkMat);
    br.position.set(Math.cos(a) * 0.45 * s, 2.7 * s, Math.sin(a) * 0.45 * s);
    br.rotation.set(Math.sin(a) * 0.72, 0, -Math.cos(a) * 0.72); br.castShadow = true; g.add(br);
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + rnd(), rr = (0.2 + rnd() * 1.5) * s;
    const c = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), k % 2 ? leafMat : leafMat2);
    c.scale.set((1.1 + rnd() * 0.8) * s, (0.24 + rnd() * 0.16) * s, (0.9 + rnd() * 0.7) * s);
