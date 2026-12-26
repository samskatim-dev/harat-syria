// كعك رانر — سبونوي الكعك على كورنيش بيروت (three.js r160)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const L = window.KaakRunnerLogic;
const { RunnerCore, LANES, CFG, OBSTACLES, UPGRADES, SAVE_KEY, defaultSave, normalizeSave, mulberry32 } = L;
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const NOGLB = params.get('noglb') === '1';
const fmt = n => Math.round(n).toLocaleString('en-US');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const nextTick = () => new Promise(r => setTimeout(r, 0));

const jsErrors = [];
window.addEventListener('error', e => jsErrors.push(String((e && e.message) || e)));

// ------------------------------------------------------------------ save / core
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? normalizeSave(JSON.parse(raw)) : defaultSave();
  } catch (e) { return defaultSave(); }
}
function writeSave(s) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) {}
}
const core = new RunnerCore({
  seed: params.get('seed') ? (+params.get('seed') >>> 0) : undefined,
  save: loadSave(),
  onSave: s => writeSave(s),
});
let botAuto = params.get('bot') === '1';
let manual = false;
let paused = false;
let shopOpen = false;
let hintTimer = 0;

// ------------------------------------------------------------------ renderer / scene
const app = $('app');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  app.appendChild(renderer.domElement);
} catch (e) {
  jsErrors.push('webgl: ' + e.message);
}

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd98a5e, 34, 112);
const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 420);
camera.position.set(0, 2.35, 4.9);
camera.lookAt(0, 1.15, -9);

const SUN_DIR = new THREE.Vector3(-0.3, 0.12, -1).normalize();
const SUN_LIGHT_DIR = new THREE.Vector3(-0.34, 0.52, -0.78).normalize();
const LOOP = 160;

// ------------------------------------------------------------------ textures
function mkCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); return c; }
function mkTex(w, h, draw, rx, ry) {
  const t = new THREE.CanvasTexture(mkCanvas(w, h, draw));
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry || rx); }
  return t;
}

const pavingTex = mkTex(256, 256, (g) => {
  const r = mulberry32(7);
  g.fillStyle = '#9b8a73'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 136 + ((r() * 26) | 0);
    g.fillStyle = `rgb(${v + 16},${v - 2},${v - 22})`;
    g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
  }
  g.strokeStyle = 'rgba(60,44,30,.5)'; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
  for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(50,38,26,${r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 2, 2); }
}, 6, 120);

const asphaltTex = mkTex(256, 256, (g) => {
  const r = mulberry32(19);
  g.fillStyle = '#3a3532'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { const v = 40 + ((r() * 46) | 0); g.fillStyle = `rgba(${v},${v - 4},${v - 8},.5)`; g.fillRect(r() * 256, r() * 256, 2 + r() * 2, 2 + r() * 2); }
  g.fillStyle = 'rgba(240,220,150,.8)'; g.fillRect(124, 0, 8, 128);
}, 1, 70);

const concreteTex = mkTex(128, 128, (g) => {
  const r = mulberry32(31);
  g.fillStyle = '#a8a094'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) { const v = 130 + ((r() * 50) | 0); g.fillStyle = `rgba(${v},${v - 4},${v - 10},.35)`; g.fillRect(r() * 128, r() * 128, 2, 2); }
  for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(70,62,52,.25)'; g.lineWidth = 1; g.beginPath(); const x = r() * 128, y = r() * 128; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 40, y + r() * 40); g.stroke(); }
});

const woodTex = mkTex(256, 256, (g) => {
  const r = mulberry32(11);
  for (let p = 0; p < 4; p++) {
    const y = p * 64, base = 96 + ((r() * 26) | 0);
    g.fillStyle = `rgb(${base + 46},${base},${base - 44})`; g.fillRect(0, y, 256, 64);
    g.fillStyle = 'rgba(40,22,8,.55)'; g.fillRect(0, y, 256, 3);
    for (let i = 0; i < 24; i++) {
      g.strokeStyle = `rgba(58,30,10,${0.08 + r() * 0.14})`; g.lineWidth = 1 + r() * 1.4;
      g.beginPath(); const yy = y + 6 + r() * 54; g.moveTo(0, yy); g.bezierCurveTo(80, yy + (r() - 0.5) * 8, 170, yy + (r() - 0.5) * 8, 256, yy); g.stroke();
    }
  }
});

const metalTex = mkTex(128, 128, (g) => {
  const r = mulberry32(43);
  g.fillStyle = '#2f6e73'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, 128, 2); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, y + 2, 128, 2); }
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(150,70,30,${0.12 + r() * 0.25})`; g.beginPath(); g.ellipse(r() * 128, r() * 128, 3 + r() * 9, 2 + r() * 6, r() * 3, 0, 6.3); g.fill(); }
});

const stripeTex = mkTex(128, 128, (g) => {
  g.fillStyle = '#f3e7cf'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#c23b32';
  for (let i = 0; i < 4; i++) g.fillRect(i * 32, 0, 16, 128);
  g.fillStyle = 'rgba(60,20,10,.12)'; g.fillRect(0, 0, 128, 10);
}, 3, 1);

const stoneTex = mkTex(256, 128, (g) => {
  const r = mulberry32(57);
  g.fillStyle = '#8f7d63'; g.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) {
    const v = 120 + ((r() * 30) | 0);
    g.fillStyle = `rgb(${v + 20},${v + 4},${v - 18})`;
    g.fillRect(x * 32 + ((y % 2) * 16) + 1, y * 32 + 1, 30, 30);
  }
}, 4, 1);

const smokeTex = new THREE.CanvasTexture(mkCanvas(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}));

const skylineTex = mkTex(1024, 256, (g) => {
  const r = mulberry32(23); g.clearRect(0, 0, 1024, 256);
  const bl = []; let x = 0;
  while (x < 1024) { const w = 16 + r() * 46, h = 42 + r() * 140; bl.push([x, 256 - h, w, h]); x += w + r() * 8; }
  g.fillStyle = '#2b1b25'; for (const b of bl) g.fillRect(b[0], b[1], b[2], b[3]);
  for (const b of bl) for (let wy = b[1] + 6; wy < 250; wy += 9) for (let wx = b[0] + 3; wx < b[0] + b[2] - 2; wx += 6) if (r() < 0.3) { g.fillStyle = r() < 0.75 ? 'rgba(255,190,105,.9)' : 'rgba(255,232,180,.95)'; g.fillRect(wx, wy, 2.2, 3); }
  g.fillStyle = '#2b1b25'; g.fillRect(280, 44, 5, 212); g.fillRect(704, 62, 5, 194);
  g.beginPath(); g.arc(282.5, 42, 5, 0, 6.3); g.fill(); g.beginPath(); g.arc(706.5, 60, 5, 0, 6.3); g.fill();
});

// ------------------------------------------------------------------ lights / sky / sea
let skyGroup = null, seaMat = null, sunLight = null;

function buildLights() {
  scene.add(new THREE.HemisphereLight(0xffc48c, 0x2c2338, 0.95));
  sunLight = new THREE.DirectionalLight(0xffb264, 2.5);
  const target = new THREE.Object3D(); target.position.set(0, 0, -16); scene.add(target);
  sunLight.target = target;
  sunLight.position.copy(target.position).add(SUN_LIGHT_DIR.clone().multiplyScalar(72));
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  const sc = sunLight.shadow.camera;
  sc.left = -16; sc.right = 16; sc.top = 30; sc.bottom = -22; sc.near = 1; sc.far = 160;
  sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  const fill = new THREE.DirectionalLight(0xffcfa6, 0.55);
  fill.position.set(5, 4, 9); scene.add(fill);
}

function buildSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      cTop: { value: new THREE.Color(0x121c45) }, cMid: { value: new THREE.Color(0xc85a62) }, cBot: { value: new THREE.Color(0xffb25c) },
      cSun: { value: new THREE.Color(0xffd792) }, sunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 cTop, cMid, cBot, cSun, sunDir; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.05, 0.5);
        vec3 col = mix(cBot, cMid, smoothstep(0.0, 0.14, h));
        col = mix(col, cTop, smoothstep(0.10, 0.36, h));
        float sd = max(dot(d, sunDir), 0.0);
        col += cSun * (pow(sd, 700.0) * 1.6 + pow(sd, 40.0) * 0.5 + pow(sd, 6.0) * 0.22);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  skyGroup = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(190, 24, 16), mat);
  sky.frustumCulled = false;
  skyGroup.add(sky);

  const sunPos = SUN_DIR.clone().multiplyScalar(150);
  const g1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xffd28a, transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  g1.position.copy(sunPos); g1.scale.set(34, 34, 1); skyGroup.add(g1);
  const g2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xfff1cc, transparent: true, opacity: 1, depthWrite: false, fog: false }));
  g2.position.copy(sunPos); g2.scale.set(9, 9, 1); skyGroup.add(g2);

  const r = mulberry32(51);
  for (let i = 0; i < 9; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: i % 2 ? 0xf2a184 : 0xd27a8e, transparent: true, opacity: 0.24 + r() * 0.14, depthWrite: false, fog: false }));
    const az = -Math.PI * (0.08 + r() * 0.85);
    sp.position.set(Math.cos(az) * 150, 14 + r() * 34, Math.sin(az) * 150);
    sp.scale.set(36 + r() * 26, 5 + r() * 5, 1);
    skyGroup.add(sp);
  }
  scene.add(skyGroup);
}

function buildSea() {
  const geo = new THREE.PlaneGeometry(180, 320, 1, 1);
  geo.rotateX(-Math.PI / 2);
  seaMat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      t: { value: 0 }, cDeep: { value: new THREE.Color(0x0a2238) }, cMid: { value: new THREE.Color(0x1a4a63) },
      cHor: { value: new THREE.Color(0xd97a55) }, cSun: { value: new THREE.Color(0xffc274) }, sunX: { value: 34.0 },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform float t; uniform vec3 cDeep, cMid, cHor, cSun; uniform float sunX; varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        float w = sin(p.x * 0.85 + t * 1.1) * 0.5 + sin(p.y * 1.45 - t * 0.8 + p.x * 0.2) * 0.5;
        float w2 = sin(p.x * 2.3 - t * 1.6) * sin(p.y * 1.9 + t * 0.6) * 0.5 + 0.5;
        vec3 col = mix(cDeep, cMid, clamp(smoothstep(-0.8, 0.8, w) * 0.65 + w2 * 0.35, 0.0, 1.0));
        float depth = clamp((-p.y - 4.0) / 70.0, 0.0, 1.0);
        col = mix(col, cHor, depth * 0.72);
        float band = exp(-pow((p.x - sunX + sin(p.y * 0.25 + t * 0.5) * 2.6) / (3.0 + abs(p.y) * 0.1), 2.0));
        float sparkle = step(0.74, w2);
        col += cSun * band * (0.22 + 0.85 * sparkle) * depth;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sea = new THREE.Mesh(geo, seaMat);
  sea.position.set(52, -0.55, -70);
  scene.add(sea);
}

// ------------------------------------------------------------------ ground / corniche
let pavingMesh = null;
function buildGround() {
  const walkMat = new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.95, metalness: 0 });
  pavingMesh = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 270), walkMat);
  pavingMesh.rotation.x = -Math.PI / 2;
  pavingMesh.position.set(0, 0, -95);
  pavingMesh.receiveShadow = true;
  scene.add(pavingMesh);

  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex.clone(), roughness: 1, metalness: 0 });
  roadMat.map.wrapS = roadMat.map.wrapT = THREE.RepeatWrapping; roadMat.map.repeat.set(1, 70);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 270), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(-10.1, -0.03, -95);
  road.receiveShadow = true;
  scene.add(road);
  window.__roadMat = roadMat;

  const sideMat = new THREE.MeshStandardMaterial({ color: 0x8d7f6b, roughness: 1 });
  const side = new THREE.Mesh(new THREE.PlaneGeometry(8, 270), sideMat);
  side.rotation.x = -Math.PI / 2;
  side.position.set(-17.8, -0.02, -95);
  side.receiveShadow = true;
  scene.add(side);

  // sea wall + railing (long, tiled copies)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb9a58b, roughness: 0.9, map: concreteTex });
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  const wallGeo = new THREE.BoxGeometry(0.5, 0.55, LOOP);
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.set(6.45, 0.275, 0); wall.castShadow = true; wall.receiveShadow = true;
  scene.add(wall); // moves as part of long scenery list

  // railing: merged posts + 2 rails spanning LOOP
  function buildRailMesh() {
    const parts = [];
    const N = 100, stepL = LOOP / N;
    for (let i = 0; i < N; i++) {
      const p = new THREE.CylinderGeometry(0.032, 0.042, 0.95, 8);
      p.translate(6.2, 1.02, -LOOP / 2 + i * stepL); parts.push(p);
    }
    const r1 = new THREE.BoxGeometry(0.055, 0.055, LOOP); r1.translate(6.2, 1.48, 0); parts.push(r1);
    const r2 = new THREE.BoxGeometry(0.04, 0.04, LOOP); r2.translate(6.2, 1.0, 0); parts.push(r2);
    // merge by hand
    let pos = [], norm = [], idx = []; let offset = 0;
    for (const g of parts) {
      const gi = g.index ? g.toNonIndexed() : g;
      const pa = gi.attributes.position.array, na = gi.attributes.normal.array;
      for (let i = 0; i < pa.length; i++) { pos.push(pa[i]); norm.push(na[i]); }
      offset += pa.length / 3;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x27525e, roughness: 0.5, metalness: 0.45 }));
    m.castShadow = true;
    return m;
  }
  const railA = buildRailMesh(), railB = buildRailMesh();
  scene.add(railA); scene.add(railB);
  longScenery.push({ mesh: wall, len: LOOP }, { mesh: railA, len: LOOP }, { mesh: railB, len: LOOP });

  // left fence between walkway and road
  const fence = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, LOOP), new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.5, metalness: 0.5 }));
    seg.position.set(-6.45, 0.35 + i * 0.3, 0); fence.add(seg);
  }
  scene.add(fence);
  longScenery.push({ mesh: fence, len: LOOP });

  // distant skyline (left, static)
  const skyline = new THREE.Mesh(new THREE.PlaneGeometry(240, 34), new THREE.MeshBasicMaterial({ map: skylineTex, transparent: true, depthWrite: false, fog: false }));
  skyline.rotation.y = Math.PI / 2;
  skyline.position.set(-46, 13, -60);
  scene.add(skyline);

  // pigeon rocks (right, far)
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6e5a4a, roughness: 1, flatShading: true });
  for (const [sx, sy, sz, x, y, z, seed] of [[5.2, 5.8, 4.4, 26, 1.3, -38, 3], [2.6, 2.6, 2.8, 19, 0.5, -32, 5], [3.4, 3.6, 3.0, 34, 0.8, -64, 9]]) {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const pos = geo.attributes.position; const rr = mulberry32(seed);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const n = 1 + (Math.sin(vx * 3.1 + seed) * 0.09 + Math.sin(vy * 4.3 + vz * 2.1) * 0.08 + (rr() - 0.5) * 0.1);
      pos.setXYZ(i, vx * n, vy * n, vz * n);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rockMat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); scene.add(m);
  }
}

// ------------------------------------------------------------------ GLB loading + templates
const TPL = { kaak: null, palm: null, building: null, car: null };
const loaded = { kaak: 'none', palm: 'none', building: 'none', car: 'none' };

function loadGLB(urls, timeoutMs = 16000) {
  return new Promise(resolve => {
    if (!renderer) return resolve(null);
    let done = false;
    const finish = v => { if (!done) { done = true; resolve(v); } };
    const loader = new GLTFLoader();
    try { loader.setMeshoptDecoder(MeshoptDecoder); } catch (e) {}
    let guard = 0;
    const tryUrl = i => {
      if (i >= urls.length) return finish(null);
      clearTimeout(guard);
      guard = setTimeout(() => finish(null), timeoutMs);
      try {
        loader.load(urls[i], g => { clearTimeout(guard); finish(g); }, undefined, () => { clearTimeout(guard); tryUrl(i + 1); });
      } catch (e) { clearTimeout(guard); tryUrl(i + 1); }
    };
    tryUrl(0);
  });
}

function normalizeTemplate(sceneRoot, opts = {}) {
  sceneRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sceneRoot);
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const inner = new THREE.Group();
  inner.add(sceneRoot);
  inner.position.set(-c.x, -box.min.y, -c.z);
  const wrap = new THREE.Group();
  wrap.add(inner);
  wrap.traverse(o => {
    if (o.isMesh) {
      o.castShadow = opts.shadow !== false;
      o.receiveShadow = false;
      if (o.material) { o.material.side = THREE.FrontSide; }
    }
  });
  wrap.userData.size = size;
  return wrap;
}

function cloneTemplate(tpl, scale) {
  const c = tpl.clone(true);
  c.scale.setScalar(scale);
  return c;
}

// fallback kaak if glb missing
function buildFallbackKaak() {
  // كعكة احتياطية واقفة عمودياً ووجهها للكاميرا (المستوى XY)
  const geo = new THREE.TorusGeometry(0.046, 0.026, 10, 28);
  geo.scale(1.0, 1.35, 0.62);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xc07a36, roughness: 0.8 }));
  m.castShadow = true;
  return m;
}
function buildFallbackPalm() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 4.4, 8), new THREE.MeshStandardMaterial({ color: 0x7a5836, roughness: 0.95 }));
  trunk.position.y = 2.2; trunk.castShadow = true; g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f8545, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 4, 1, true), leafMat);
    f.position.set(Math.cos(i * 0.785) * 0.9, 4.6, Math.sin(i * 0.785) * 0.9);
    f.rotation.z = Math.cos(i * 0.785) * 0.95; f.rotation.x = -Math.sin(i * 0.785) * 0.95;
    g.add(f);
  }
  return g;
}

// ------------------------------------------------------------------ scenery pools
const longScenery = [];
const sceneryPools = [];
let sceneryPhase = 0;

function addSceneryPool(items, len) {
  sceneryPools.push({ items, len });
}

function buildScenery() {
  // palms along both sides
  const palmItems = [];
  const palmSrc = TPL.palm ? cloneTemplate(TPL.palm, 2.3) : buildFallbackPalm();
  if (TPL.palm) palmSrc.scale.setScalar(2.3);
  for (let i = 0; i < 8; i++) {
    const m = palmSrc.clone(true);
    const side = i % 2 === 0 ? 1 : -1;
    m.position.x = side === 1 ? 5.5 : -5.9;
    if (side === -1) m.rotation.y = Math.PI * 0.6;
    palmItems.push({ mesh: m, baseZ: (i * LOOP) / 8, sway: i * 1.3 });
    scene.add(m);
  }
  addSceneryPool(palmItems, LOOP);

  // lamp posts
  const lampItems = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c2a30, roughness: 0.55, metalness: 0.5 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffd6a0, emissive: 0xffb45a, emissiveIntensity: 2.6, roughness: 0.4 });
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.2, 8), poleMat);
    pole.position.y = 2.1; pole.castShadow = true; g.add(pole);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.9, 6), poleMat);
    arm.rotation.z = Math.PI / 2; arm.position.set(-0.42, 4.15, 0); g.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), bulbMat);
    bulb.position.set(-0.86, 4.05, 0); g.add(bulb);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xffc070, transparent: true, opacity: 0.6, depthWrite: false }));
    glow.position.set(-0.86, 4.05, 0); glow.scale.set(1.6, 1.6, 1); g.add(glow);
    g.position.x = 5.75;
    lampItems.push({ mesh: g, baseZ: (i * LOOP) / 8 + 8 });
    scene.add(g);
  }
  addSceneryPool(lampItems, LOOP);

  // buildings (left)
  if (TPL.building) {
    const bItems = [];
    const N = 5;
    const r = mulberry32(77);
    for (let i = 0; i < N; i++) {
      const m = cloneTemplate(TPL.building, 7.6 + r() * 1.6);
      m.rotation.y = Math.PI / 2 + (r() - 0.5) * 0.06;
      m.position.x = -18.2;
      bItems.push({ mesh: m, baseZ: (i * LOOP) / N + r() * 6 });
      scene.add(m);
    }
    addSceneryPool(bItems, LOOP);
  }

  // parked cars (on road, left)
  if (TPL.car) {
    const cItems = [];
    const N = 4;
    const r = mulberry32(91);
    for (let i = 0; i < N; i++) {
      const m = cloneTemplate(TPL.car, 2.25);
      m.rotation.y = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.04;
      m.position.x = -9.6 - r() * 1.2;
      cItems.push({ mesh: m, baseZ: (i * LOOP) / N + r() * 10 });
      scene.add(m);
    }
    addSceneryPool(cItems, LOOP);
  }
}

function updateLongScenery(ds) {
  sceneryPhase = (sceneryPhase + ds) % LOOP;
  for (const s of longScenery) {
    // two copies per long mesh
    if (!s.copyB) {
      s.copyB = s.mesh.clone();
      scene.add(s.copyB);
    }
    s.mesh.position.z = sceneryPhase;
    s.copyB.position.z = sceneryPhase - s.len;
  }
  for (const pool of sceneryPools) {
    const n = pool.items.length;
    const sp = pool.len / n;
    for (let i = 0; i < n; i++) {
      const it = pool.items[i];
      let z = ((it.baseZ + sceneryPhase) % pool.len) - pool.len * 0.72;
      it.mesh.position.z = z;
    }
  }
}

// ------------------------------------------------------------------ hero
let heroRoot = null, heroSpin = null, heroModel = null;
// faceTilt: زاوية نظر الكاميرا للبطل (~١٥°) — بتميل الكعكة لورا قد ما لازم حتى يكون وجهها عمودي تماماً على نظر الكاميرا
const HERO = { baseY: 1.04, scale: 11.5, radius: 0.9, faceTilt: Math.atan2(2.35 - 1.04, 4.9) };
let heroAirSpin = 0;
let heroBobT = 0;

function buildHero() {
  heroRoot = new THREE.Group();
  heroSpin = new THREE.Group();
  heroRoot.add(heroSpin);
  let model;
  if (TPL.kaak) {
    model = TPL.kaak.clone(true);
    // تكبير موحّد (uniform) على المحاور الثلاثة — نفس نسبة المجسم الأصلي بلا أي تشويه
    model.scale.setScalar(HERO.scale);
    const s = TPL.kaak.userData.size;
    // توسيط سماكة الرغيف على المحور (المجسم الأصلي قاعدته بـy=0) حتى يدور على مركزه
    model.position.set(0, -(s.y * HERO.scale) / 2, 0);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    // وقوف صحيح: دوران 90° حول X يخلّي وجه الكعكة (الوجه اللي بصورة الكعك) للكاميرا،
    // وناقص زاوية نظر الكاميرا يخلّي الوجه عمودي تماماً على نظر الكاميرا متل المجسم الأصلي
    const stand = new THREE.Group();
    stand.add(model);
    stand.rotation.x = Math.PI / 2 - HERO.faceTilt;
    heroSpin.add(stand);
    heroModel = model;
  } else {
    model = buildFallbackKaak();
    model.scale.setScalar(12.0);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    heroSpin.add(model);
    heroModel = model;
  }
  heroRoot.position.set(0, HERO.baseY, 0);
  scene.add(heroRoot);

}

// ------------------------------------------------------------------ obstacles: builders + pools
const pools = {}; // type -> [mesh,...]
const entityMeshes = new Map(); // id -> {mesh,type}

function extrudeRounded(w, h, d, r, mat) {
  const sh = new THREE.Shape();
  const x = -w / 2, y = 0;
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r);
  sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r);
  sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 4 });
  geo.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function buildCartMesh() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82, metalness: 0.02 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x5a3418, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.45, metalness: 0.65 });
  const body = extrudeRounded(1.45, 0.7, 1.35, 0.09, wood);
  body.position.y = 0.36; g.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 1.48), new THREE.MeshStandardMaterial({ color: 0xcaa26a, roughness: 0.6 }));
  top.position.y = 1.1; top.castShadow = true; g.add(top);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ef, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.42 });
  const case_ = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.4, 1.28), glassMat);
  case_.position.y = 1.34; g.add(case_);
  // frame of display case
  for (const sx of [-0.68, 0.68]) for (const sz of [-0.64, 0.64]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), metal);
    post.position.set(sx, 1.34, sz); g.add(post);
  }
  const caseTop = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.04, 1.36), dark);
  caseTop.position.y = 1.56; caseTop.castShadow = true; g.add(caseTop);
  // wheels
  for (const sx of [-0.76, 0.76]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 20), metal);
    wheel.rotation.y = Math.PI / 2; wheel.position.set(sx, 0.3, 0.15); wheel.castShadow = true; g.add(wheel);
    const spokes = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.56, 6), dark);
    spokes.rotation.x = Math.PI / 2; spokes.position.set(sx, 0.3, 0.15); g.add(spokes);
  }
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), metal);
  handle.rotation.z = Math.PI / 2; handle.position.set(0, 0.92, 0.82); g.add(handle);
  return g;
}
function buildContainerMesh() {
  const g = new THREE.Group();
  metalTex.wrapS = metalTex.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({ map: metalTex, roughness: 0.62, metalness: 0.35 });
  const body = extrudeRounded(1.7, 1.86, 2.3, 0.07, mat);
  body.position.y = 0.08; g.add(body);
  // ribs
  for (const sx of [-0.78, 0.78]) {
    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.55, 0.08), mat);
      rib.position.set(sx, 1.0, i * 0.42); g.add(rib);
    }
  }
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 2.38), new THREE.MeshStandardMaterial({ color: 0x24565a, roughness: 0.6, metalness: 0.4 }));
  lid.position.y = 2.02; lid.castShadow = true; g.add(lid);
  return g;
}
function buildPalmObstacleMesh() {
  const g = new THREE.Group();
  const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.66, 0.62, 16), new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.95 }));
  planter.position.y = 0.31; planter.castShadow = true; planter.receiveShadow = true; g.add(planter);
  const dirt = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0x4a3624, roughness: 1 }));
  dirt.position.y = 0.61; g.add(dirt);
  let palm;
  if (TPL.palm) { palm = cloneTemplate(TPL.palm, 1.75); palm.position.y = 0.6; }
  else { palm = buildFallbackPalm(); palm.scale.setScalar(0.72); palm.position.y = 0.6; }
  g.add(palm);
  return g;
}
function buildBarrierMesh() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.4, 0); shape.lineTo(0.4, 0); shape.lineTo(0.34, 0.18); shape.lineTo(0.14, 0.34);
  shape.lineTo(0.11, 0.75); shape.lineTo(-0.11, 0.75); shape.lineTo(-0.14, 0.34); shape.lineTo(-0.34, 0.18); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.8, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 });
  geo.translate(0, 0, -0.9);
  geo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.95 }));
  body.castShadow = true; body.receiveShadow = true; g.add(body);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd9432f, roughness: 0.7, emissive: 0x3a0a04, emissiveIntensity: 0.4 });
  for (const sz of [-0.3, 0.3]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.02), stripeMat);
    st.position.set(0, 0.5, sz); g.add(st);
  }
  return g;
}
function buildChairMesh() {
  const g = new THREE.Group();
  const plastic = new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: 0.5, metalness: 0.5 });
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 16), plastic);
  tableTop.position.y = 0.52; tableTop.castShadow = true; g.add(tableTop);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.5, 8), metal);
  leg.position.y = 0.26; g.add(leg);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 12), metal);
  base.position.y = 0.02; g.add(base);
  for (const sx of [-0.45, 0.45]) {
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.44, 12), new THREE.MeshStandardMaterial({ color: 0xc25a4a, roughness: 0.7 }));
    stool.position.set(sx, 0.22, 0.1); stool.castShadow = true; g.add(stool);
  }
  return g;
}
function buildWallMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.95 });
  const body = extrudeRounded(6.4, 0.68, 0.5, 0.05, mat);
  body.position.y = 0; g.add(body);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.1, 0.62), new THREE.MeshStandardMaterial({ color: 0xa89a82, roughness: 0.85 }));
  cap.position.y = 0.73; cap.castShadow = true; g.add(cap);
  return g;
}
function buildBarMesh() {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2c2a30, roughness: 0.5, metalness: 0.55 });
  const postGeo = new THREE.CylinderGeometry(0.07, 0.085, 2.1, 8);
  for (const sx of [-3.5, 3.5]) {
    const p = new THREE.Mesh(postGeo, frameMat); p.position.set(sx, 1.05, 0); p.castShadow = true; g.add(p);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.06, 0.06), frameMat);
  topBar.position.set(0, 2.08, 0); g.add(topBar);
  const lowBar = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.06, 0.06), frameMat);
  lowBar.position.set(0, 0.95, -0.35); g.add(lowBar);
  const clothMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.85, side: THREE.DoubleSide });
  const canopy = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.32), clothMat);
  canopy.rotation.x = -Math.PI / 2 + 0.93; // slanted from y~2.05 at back to ~0.92 at front
  canopy.position.set(0, 1.5, 0.05); canopy.castShadow = true; g.add(canopy);
  // front valance hanging down to y=0.9
  const val = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 0.28), clothMat);
  val.position.set(0, 0.9 + 0.14 - 0.12, 0.42); g.add(val);
  // small bulbs
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe0b0, emissive: 0xffb45a, emissiveIntensity: 2 });
  for (let i = -3; i <= 3; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bulbMat);
    b.position.set(i * 1.0, 0.88, 0.42); g.add(b);
  }
  return g;
}

const OB_BUILDERS = {
  cart: buildCartMesh, container: buildContainerMesh, palm: buildPalmObstacleMesh,
  barrier: buildBarrierMesh, chair: buildChairMesh, wall: buildWallMesh, bar: buildBarMesh,
};
const POOL_COUNT = { cart: 4, container: 3, palm: 4, barrier: 5, chair: 4, wall: 2, bar: 2, sesame: 60, kaak: 3, cheeseCube: 16, cheeseSlice: 16, akkawi: 14, cheeseTri: 16 };

// جبنة: مكعب جبنة بيضا، شرائح عشقوان، مثلثات جبنة — مجسمات ناعمة مش مكعبات بدائية
function roundedBoxGeo(sx, sy, sz, r, seg) {
  const geo = new THREE.BoxGeometry(sx, sy, sz, seg, seg, seg);
  const p = geo.attributes.position;
  const hx = sx / 2 - r, hy = sy / 2 - r, hz = sz / 2 - r;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const cx = clamp(x, -hx, hx), cy = clamp(y, -hy, hy), cz = clamp(z, -hz, hz);
    const dx = x - cx, dy = y - cy, dz = z - cz;
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-6) {
      const k = r / len;
      p.setXYZ(i, cx + dx * k, cy + dy * k, cz + dz * k);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
function buildCheeseCubeMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xfbf6e8, roughness: 0.34, metalness: 0.03, emissive: 0x4a4024, emissiveIntensity: 0.5 });
  const geo = roundedBoxGeo(0.46, 0.38, 0.46, 0.1, 4);
  // لمسة يد: تماسيح خفيفة على السطح
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.035 * Math.sin(x * 21 + y * 13) * Math.cos(z * 17 - y * 9);
    p.setXYZ(i, x * n, y * n, z * n);
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, mat);
  body.position.y = 0.02; body.castShadow = true;
  g.add(body);
  // وجه مقطوع أنعم (شريحة رقيقة فوق)
  const topSlice = new THREE.Mesh(roundedBoxGeo(0.38, 0.06, 0.38, 0.06, 3), new THREE.MeshStandardMaterial({ color: 0xfffdf6, roughness: 0.28, metalness: 0.02, emissive: 0x5a4d2a, emissiveIntensity: 0.5 }));
  topSlice.position.y = 0.24; topSlice.rotation.y = 0.35; g.add(topSlice);
  // رشة نعناع/زعتر أخضر صغيرة
  const herb = new THREE.MeshStandardMaterial({ color: 0x4f8a3c, roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), herb);
    h.position.set(Math.cos(i * 1.7) * 0.11, 0.3, Math.sin(i * 2.3) * 0.11);
    g.add(h);
  }
  return g;
}
function buildAkkawiMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf6dc90, roughness: 0.42, metalness: 0.02, emissive: 0x5c4715, emissiveIntensity: 0.52 });
  const crust = new THREE.MeshStandardMaterial({ color: 0xebc468, roughness: 0.5, emissive: 0x4a360f, emissiveIntensity: 0.42 });
  // 3 شرائح متراكمة مائلة شوي
  const offs = [[0, 0, 0, 0.08], [0.06, 0.085, 0.035, -0.11], [-0.05, 0.17, -0.035, 0.05]];
  for (let i = 0; i < offs.length; i++) {
    const [ox, oy, oz, ry] = offs[i];
    const slice = new THREE.Mesh(roundedBoxGeo(0.54, 0.07, 0.54, 0.06, 3), i === 1 ? crust : mat);
    slice.position.set(ox, oy, oz); slice.rotation.y = ry; slice.rotation.x = i === 2 ? 0.08 : 0;
    slice.castShadow = true; g.add(slice);
  }
  // ثقوب عشقوان صغيرة على الوجه
  const holeMat = new THREE.MeshStandardMaterial({ color: 0xd9b25a, roughness: 0.7 });
  for (const [hx, hz] of [[0.12, 0.1], [-0.11, 0.14], [0.04, -0.12], [-0.14, -0.06]]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.033, 0.024, 8), holeMat);
    h.position.set(hx, 0.21, hz); g.add(h);
  }
  return g;
}
function buildCheeseTriMesh() {
  const g = new THREE.Group();
  // مثلث بزوايا مدوّرة (Extrude) — جبنة مثلثة متل البيكون
  const R = 0.34;
  const sh = new THREE.Shape();
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + i * (Math.PI * 2 / 3);
    const x = Math.cos(a) * R, y = Math.sin(a) * R;
    if (i === 0) sh.moveTo(x, y);
    else {
      const pa = -Math.PI / 2 + (i - 1) * (Math.PI * 2 / 3);
      const px = Math.cos(pa) * R, py = Math.sin(pa) * R;
      const mx = (px + x) / 2, my = (py + y) / 2;
      // نقطة تحكّم مبعّدة شوي لبروز الزاوية بشكل مدوّر
      sh.quadraticCurveTo(px * 0.58 + x * 0.42, py * 0.58 + y * 0.42, x * 0.86 + mx * 0.14, y * 0.86 + my * 0.14);
    }
  }
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 6 });
  geo.translate(0, 0, -0.12);
  geo.rotateX(-Math.PI / 2);
  const cheese = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xfbeab6, roughness: 0.36, metalness: 0.02, emissive: 0x5c4c1c, emissiveIntensity: 0.5 }));
  cheese.castShadow = true; g.add(cheese);
  // غلاف فويل أزرق على الزاوية العريضة (بلا أي كتابة/لوجو)
  const foil = new THREE.Mesh(roundedBoxGeo(0.38, 0.14, 0.24, 0.05, 3), new THREE.MeshStandardMaterial({ color: 0x1f66b0, roughness: 0.32, metalness: 0.55, emissive: 0x0a2648, emissiveIntensity: 0.42 }));
  foil.position.set(0, 0.095, 0.13); g.add(foil);
  const foilRim = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 14), new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.3, metalness: 0.7 }));
  foilRim.rotation.x = Math.PI / 2; foilRim.position.set(0.15, 0.175, 0.13); g.add(foilRim);
  return g;
}

function buildCheeseSliceMesh() {
  const g = new THREE.Group();
  // شريحة جبنة: مربّع مدوّر الأطراف رقيق، أصفر-بيضا ولمّاع شوي
  const mat = new THREE.MeshStandardMaterial({ color: 0xfdea9e, roughness: 0.32, metalness: 0.03, emissive: 0x604910, emissiveIntensity: 0.55 });
  const slice = new THREE.Mesh(roundedBoxGeo(0.52, 0.075, 0.52, 0.075, 3), mat);
  slice.castShadow = true; slice.rotation.y = 0.4; slice.position.y = 0.02; g.add(slice);
  // حافّة أفتح شوي
  const crust = new THREE.Mesh(roundedBoxGeo(0.56, 0.03, 0.56, 0.08, 3), new THREE.MeshStandardMaterial({ color: 0xf6d87a, roughness: 0.45, emissive: 0x4e3a0c, emissiveIntensity: 0.4 }));
  crust.rotation.y = 0.4; g.add(crust);
  // ثقوب جبنة صغيرة
  const holeMat = new THREE.MeshStandardMaterial({ color: 0xe6c463, roughness: 0.65 });
  for (const [hx, hz] of [[0.13, 0.09], [-0.11, 0.13], [0.02, -0.12], [-0.13, -0.06]]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.11, 8), holeMat);
    h.position.set(hx * 0.85, 0.02, hz * 0.85); g.add(h);
  }
  return g;
}

const PICKUP_BUILDERS = { cheeseCube: buildCheeseCubeMesh, cheeseSlice: buildCheeseSliceMesh, akkawi: buildAkkawiMesh, cheeseTri: buildCheeseTriMesh };
function buildPools() {
  for (const type of Object.keys(OB_BUILDERS)) {
    const arr = [];
    for (let i = 0; i < POOL_COUNT[type]; i++) {
      const m = OB_BUILDERS[type]();
      m.visible = false;
      scene.add(m);
      arr.push(m);
    }
    pools[type] = arr;
  }
  // cheese pickups
  for (const type of Object.keys(PICKUP_BUILDERS)) {
    const arr = [];
    for (let i = 0; i < POOL_COUNT[type]; i++) {
      const m = PICKUP_BUILDERS[type]();
      m.visible = false;
      scene.add(m);
      arr.push(m);
    }
    pools[type] = arr;
  }
  // sesame
  const sesGeo = new THREE.SphereGeometry(0.17, 12, 10);
  sesGeo.scale(1.0, 0.62, 1.42);
  const sesMat = new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.26, metalness: 0.2, emissive: 0xcf9000, emissiveIntensity: 1.05 });
  pools.sesame = [];
  for (let i = 0; i < POOL_COUNT.sesame; i++) {
    const m = new THREE.Mesh(sesGeo, sesMat);
    m.visible = false; m.castShadow = false;
    scene.add(m); pools.sesame.push(m);
  }
  // kaak pickups
  pools.kaak = [];
  for (let i = 0; i < POOL_COUNT.kaak; i++) {
    const g = new THREE.Group();
    let k;
    if (TPL.kaak) { k = TPL.kaak.clone(true); k.scale.setScalar(4.6); const s = TPL.kaak.userData.size; k.position.y = -(s.y * 4.6) / 2; } // الكعكة الجامَعة بنفس اتجاه المجسم الأصلي: رغيف مسطّح يدور مثل العملة
    else { k = buildFallbackKaak(); k.scale.setScalar(5.4); }
    k.traverse(o => { if (o.isMesh) o.castShadow = false; });
    g.add(k);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xffc46a, transparent: true, opacity: 0.65, depthWrite: false }));
    glow.scale.set(2.6, 2.6, 1); g.add(glow);
    g.visible = false;
    scene.add(g); pools.kaak.push(g);
  }
}

function acquireMesh(type) {
  const pool = pools[type];
  if (!pool) return null;
  for (const m of pool) if (!m.visible) { m.visible = true; return m; }
  // pool exhausted: reuse first
  return pool[0];
}
function releaseMesh(m) { if (m) m.visible = false; }
function clearEntityMeshes() {
  for (const [, rec] of entityMeshes) releaseMesh(rec.mesh);
  entityMeshes.clear();
}

// ------------------------------------------------------------------ particles + speed lines
const PT_N = 90;
let ptGeo = null, ptMat = null, ptPoints = null;
const ptState = [];
let ptCursor = 0;
function buildParticles() {
  ptGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(PT_N * 3);
  const col = new Float32Array(PT_N * 3);
  for (let i = 0; i < PT_N; i++) {
    pos[i * 3 + 1] = -999;
    col[i * 3] = 1; col[i * 3 + 1] = 0.85; col[i * 3 + 2] = 0.6;
    ptState.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0 });
  }
  ptGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  ptGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ptMat = new THREE.PointsMaterial({ size: 0.36, map: smokeTex, transparent: true, opacity: 0.85, depthWrite: false, vertexColors: true, sizeAttenuation: true });
  ptPoints = new THREE.Points(ptGeo, ptMat);
  ptPoints.frustumCulled = false;
  scene.add(ptPoints);
}
function spawnParticles(x, y, z, n, color, spread, up, life) {
  const pos = ptGeo.attributes.position.array;
  const col = ptGeo.attributes.color.array;
  const c = new THREE.Color(color);
  for (let k = 0; k < n; k++) {
    const i = ptCursor; ptCursor = (ptCursor + 1) % PT_N;
    const st = ptState[i];
    st.life = st.max = life || 0.55;
    st.vx = (Math.random() - 0.5) * spread;
    st.vy = 0.6 + Math.random() * up;
    st.vz = (Math.random() - 0.5) * spread + 1.5;
    pos[i * 3] = x + (Math.random() - 0.5) * 0.3;
    pos[i * 3 + 1] = y + Math.random() * 0.15;
    pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.3;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  ptGeo.attributes.color.needsUpdate = true;
}
function updateParticles(dt, worldDz) {
  const pos = ptGeo.attributes.position.array;
  for (let i = 0; i < PT_N; i++) {
    const st = ptState[i];
    if (st.life <= 0) continue;
    st.life -= dt;
    if (st.life <= 0) { pos[i * 3 + 1] = -999; continue; }
    pos[i * 3] += st.vx * dt;
    pos[i * 3 + 1] += st.vy * dt;
    pos[i * 3 + 2] += st.vz * dt + worldDz;
    st.vy -= 2.2 * dt;
  }
  ptGeo.attributes.position.needsUpdate = true;
}

let speedLines = null, speedLineMat = null;
const SL_N = 46;
const slData = [];
function buildSpeedLines() {
  const pos = new Float32Array(SL_N * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  speedLineMat = new THREE.LineBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0 });
  speedLines = new THREE.LineSegments(geo, speedLineMat);
  speedLines.frustumCulled = false;
  scene.add(speedLines);
  const r = mulberry32(123);
  for (let i = 0; i < SL_N; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    slData.push({
      x: side * (2.6 + r() * 3.4),
      y: 0.5 + r() * 3.4,
      z: -34 + r() * 38,
      len: 1.6 + r() * 3.6,
    });
  }
}
function updateSpeedLines(dt, ds) {
  const pos = speedLines.geometry.attributes.position.array;
  for (let i = 0; i < SL_N; i++) {
    const d = slData[i];
    d.z += ds * 1.7 + dt * 6;
    if (d.z > 7) d.z -= 40;
    pos[i * 6] = d.x; pos[i * 6 + 1] = d.y; pos[i * 6 + 2] = d.z;
    pos[i * 6 + 3] = d.x; pos[i * 6 + 4] = d.y; pos[i * 6 + 5] = d.z - d.len;
  }
  speedLines.geometry.attributes.position.needsUpdate = true;
  const target = core.mode === 'running' ? clamp((core.speed - 17) / 15, 0, 1) * 0.34 : 0;
  speedLineMat.opacity = lerp(speedLineMat.opacity, target, Math.min(1, dt * 6));
}

// ------------------------------------------------------------------ audio (WebAudio)
let gestured = false;
window.addEventListener('pointerdown', () => { gestured = true; }, true);
window.addEventListener('keydown', () => { gestured = true; }, true);
const SFX = (() => {
  let ctx = null, master = null, noiseBuf = null, ambGain = null, on = core.save.sound !== false;
  function ensure() {
    if (!on || !gestured) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
        ambGain = ctx.createGain(); ambGain.gain.value = 0.045;
        src.connect(f); f.connect(ambGain); ambGain.connect(master); src.start();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, type, gain, delay, slideTo) {
    const c = ensure(); if (!c) return;
    try {
      const t0 = c.currentTime + (delay || 0);
      const o = c.createOscillator(); const g = c.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) {}
  }
  function burst(dur, freq, q, gain, delay) {
    const c = ensure(); if (!c) return;
    try {
      const t0 = c.currentTime + (delay || 0);
      const s = c.createBufferSource(); s.buffer = noiseBuf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = q || 1;
      const g = c.createGain();
      g.gain.setValueAtTime(gain || 0.15, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  return {
    get on() { return on; },
    setOn(v) { on = !!v; if (master) master.gain.value = on ? 0.55 : 0; if (on) ensure(); },
    jump() { tone(380, 0.16, 'square', 0.08, 0, 720); },
    slide() { burst(0.22, 850, 0.7, 0.16); },
    swipe() { burst(0.07, 1400, 1.2, 0.07); },
    land() { burst(0.09, 240, 0.9, 0.1); },
    coin() { tone(980, 0.08, 'sine', 0.09); tone(1420, 0.11, 'sine', 0.07, 0.055); },
    kaak() { tone(660, 0.1, 'triangle', 0.11); tone(880, 0.1, 'triangle', 0.1, 0.08); tone(1320, 0.16, 'triangle', 0.1, 0.16); },
    cheese() { tone(760, 0.06, 'triangle', 0.08); tone(1180, 0.09, 'sine', 0.06, 0.045); },
    hit() { tone(170, 0.26, 'sawtooth', 0.16, 0, 60); burst(0.22, 180, 0.8, 0.24); },
    shield() { tone(1100, 0.26, 'triangle', 0.12, 0, 420); burst(0.18, 2400, 1.5, 0.1); },
    gameover() { tone(420, 0.22, 'sawtooth', 0.12, 0, 300); tone(300, 0.26, 'sawtooth', 0.12, 0.2, 200); tone(200, 0.5, 'sawtooth', 0.12, 0.42, 70); },
    buy() { tone(700, 0.09, 'triangle', 0.1); tone(1050, 0.14, 'triangle', 0.1, 0.07); },
    best() { tone(660, 0.1, 'triangle', 0.1); tone(880, 0.1, 'triangle', 0.1, 0.09); tone(1320, 0.2, 'triangle', 0.11, 0.18); },
  };
})();

// ------------------------------------------------------------------ UI
let heartsKey = '';
function buildHearts(n) {
  const el = $('hHearts');
  let html = '';
  for (let i = 0; i < CFG.maxHearts; i++) html += `<span class="heart${i < n ? '' : ' lost'}">♥</span>`;
  el.innerHTML = html;
  heartsKey = String(n);
}
function setText(id, v) { const el = $(id); if (el && el.textContent !== String(v)) el.textContent = String(v); }
function updateHud() {
  const sc = Math.floor(core.score);
  setText('hScore', fmt(sc));
  setText('hBest', fmt(Math.max(core.save.best, core.mode === 'running' ? sc : 0)));
  setText('hSesame', fmt(core.save.sesame));
  if (heartsKey !== String(core.hearts)) buildHearts(core.hearts);
  const sh = $('hShield');
  if (core.shield > 0) { sh.classList.remove('hidden'); setText('hShieldN', core.shield); }
  else sh.classList.add('hidden');
}
function updateMenus() {
  setText('mBest', fmt(core.save.best));
  setText('mSesame', fmt(core.save.sesame));
  const bs = $('bSound');
  if (bs) bs.textContent = SFX.on ? 'الصوت: شغّال' : 'الصوت: صامت';
}
let toastT = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 1400);
}
let flashT2 = 0;
function flash(shield) {
  const el = $('flash');
  el.classList.toggle('shield', !!shield);
  el.classList.add('on');
  clearTimeout(flashT2);
  flashT2 = setTimeout(() => el.classList.remove('on'), 70);
}

function renderShop() {
  const list = $('shopList');
  let html = '';
  for (const id of Object.keys(UPGRADES)) {
    const u = UPGRADES[id];
    const lvl = core.save.upgrades[id];
    const max = lvl >= u.max;
    const cost = max ? 0 : u.costs[lvl];
    const can = !max && core.save.sesame >= cost;
    let dots = '';
    for (let i = 0; i < u.max; i++) dots += `<i class="${i < lvl ? 'on' : ''}"></i>`;
    html += `<div class="shop-item">
      <div class="info">
        <div class="nm">${u.name}</div>
        <div class="ds">${u.desc}</div>
        <div class="lvl">المستوى ${lvl}/${u.max} ${dots}</div>
      </div>
      <button class="buy-btn" id="buy-${id}" data-up="${id}" ${can ? '' : 'disabled'}>${max ? 'مكتمل' : 'طوّر · ' + fmt(cost)}</button>
    </div>`;
  }
  list.innerHTML = html;
  setText('shopSesame', fmt(core.save.sesame));
  for (const id of Object.keys(UPGRADES)) {
    const b = $('buy-' + id);
    if (b) b.addEventListener('click', () => { if (core.buyUpgrade(id)) { SFX.buy(); core.events.length = 0; } renderShop(); updateMenus(); updateHud(); });
  }
}

function openShop() {
  shopOpen = true;
  $('shop').classList.remove('hidden');
  renderShop();
}
function closeShop() {
  shopOpen = false;
  $('shop').classList.add('hidden');
  updateMenus();
}

function showMenu() {
  paused = false; shopOpen = false;
  $('shop').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('gameover').classList.add('hidden');
  $('menu').classList.remove('hidden');
  document.body.classList.remove('playing');
  clearEntityMeshes();
  core.toMenu();
  updateMenus();
  updateHud();
}
function startGame() {
  $('menu').classList.add('hidden');
  $('gameover').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('shop').classList.add('hidden');
  shopOpen = false; paused = false;
  clearEntityMeshes();
  document.body.classList.add('playing');
  core.startRun();
  botAuto = false;
  heroAirSpin = 0;
  lastNow = performance.now();
  const h = $('hint');
  h.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => h.classList.remove('show'), 5200);
  updateHud();
}
function showGameOver(ev) {
  document.body.classList.remove('playing');
  const sc = Math.floor(ev.score);
  setText('goScore', fmt(sc));
  setText('goBestScore', fmt(core.save.best));
  setText('goDist', fmt(core.distance) + ' م');
  setText('goSesame', fmt(core.runSesame));
  $('goBest').classList.toggle('hidden', !ev.newBest);
  $('gameover').classList.remove('hidden');
  if (ev.newBest) SFX.best();
  updateMenus();
}
function setPaused(v) {
  if (core.mode !== 'running') return;
  paused = !!v;
  $('pause').classList.toggle('hidden', !paused);
  if (!paused) lastNow = performance.now();
}

function bindUI() {
  $('bStart').addEventListener('click', startGame);
  $('bRestart').addEventListener('click', startGame);
  $('bMenu').addEventListener('click', showMenu);
  $('bShop').addEventListener('click', openShop);
  $('bShopGO').addEventListener('click', openShop);
  $('bShopHud').addEventListener('click', openShop);
  $('bCloseShop').addEventListener('click', closeShop);
  $('bResume').addEventListener('click', () => setPaused(false));
  $('bQuit').addEventListener('click', showMenu);
  $('bPause').addEventListener('click', () => setPaused(!paused));
  $('bSound').addEventListener('click', () => { core.setSound(!SFX.on); SFX.setOn(core.save.sound); updateMenus(); });

  const cvs = renderer.domElement;
  let drag = null, lastPtrT = 0, tDrag = null;
  const doSwipe = (dx, dy) => {
    if (Math.abs(dx) > Math.abs(dy)) core.moveLane(dx > 0 ? 1 : -1);
    else if (dy < 0) core.jump();
    else core.slide();
  };
  const ptDown = e => {
    lastPtrT = performance.now();
    if (core.mode !== 'running' || paused || shopOpen) { drag = null; return; }
    drag = { x: e.clientX, y: e.clientY, done: false };
  };
  const ptMove = e => {
    if (!drag || drag.done) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) < 26) return;
    drag.done = true;
    doSwipe(dx, dy);
  };
  const ptUp = () => { drag = null; };
  cvs.addEventListener('pointerdown', ptDown);
  cvs.addEventListener('pointermove', ptMove);
  cvs.addEventListener('pointerup', ptUp);
  cvs.addEventListener('pointercancel', ptUp);
  // fallback for touch events without pointer events
  cvs.addEventListener('touchstart', e => {
    if (performance.now() - lastPtrT < 150) return;
    if (core.mode !== 'running' || paused || shopOpen) { tDrag = null; return; }
    const t = e.changedTouches[0];
    tDrag = { x: t.clientX, y: t.clientY, done: false };
  }, { passive: true });
  cvs.addEventListener('touchmove', e => {
    if (!tDrag || tDrag.done) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - tDrag.x, dy = t.clientY - tDrag.y;
    if (Math.hypot(dx, dy) < 26) return;
    tDrag.done = true;
    doSwipe(dx, dy);
  }, { passive: true });
  cvs.addEventListener('touchend', () => { tDrag = null; }, { passive: true });
  cvs.addEventListener('touchcancel', () => { tDrag = null; }, { passive: true });

  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { if (core.mode === 'running' && !paused && !shopOpen) core.moveLane(-1); e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { if (core.mode === 'running' && !paused && !shopOpen) core.moveLane(1); e.preventDefault(); }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') {
      if (core.mode === 'running' && !paused && !shopOpen) core.jump();
      else if ((core.mode === 'menu' || core.mode === 'over') && !shopOpen) startGame();
      e.preventDefault();
    }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { if (core.mode === 'running' && !paused && !shopOpen) core.slide(); e.preventDefault(); }
    else if (k === 'Enter') { if ((core.mode === 'menu' || core.mode === 'over') && !shopOpen) startGame(); e.preventDefault(); }
    else if (k === 'r' || k === 'R') { if (core.mode === 'running' || core.mode === 'over') startGame(); }
    else if (k === 'Escape' || k === 'p' || k === 'P') {
      if (shopOpen) closeShop();
      else if (core.mode === 'running') setPaused(!paused);
    }
    else if (k === 'm' || k === 'M') { core.setSound(!SFX.on); SFX.setOn(core.save.sound); updateMenus(); }
    else if (k === 'u' || k === 'U') { if (!shopOpen) openShop(); else closeShop(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && core.mode === 'running' && !paused) setPaused(true);
  });
  window.addEventListener('resize', onResize);
  onResize();
}

function onResize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  // widen fov a bit on narrow portrait screens
  camera.fov = clamp(54 * Math.max(1, (1.55 / camera.aspect) * 0.72), 54, 78);
  camera.updateProjectionMatrix();
}

// ------------------------------------------------------------------ events
let shakeT = 0, shakeAmp = 0;
let speedFxOn = false;
function drainEvents() {
  const evs = core.drainEvents();
  for (const ev of evs) {
    switch (ev.type) {
      case 'start':
        $('menu').classList.add('hidden');
        $('gameover').classList.add('hidden');
        document.body.classList.add('playing');
        break;
      case 'swipe': SFX.swipe(); break;
      case 'jump': SFX.jump(); spawnParticles(heroRoot.position.x, 0.15, 0.2, 5, 0xf4d9ae, 1.2, 0.8, 0.45); break;
      case 'slide': SFX.slide(); spawnParticles(heroRoot.position.x, 0.15, 0.4, 7, 0xf4d9ae, 1.6, 0.5, 0.5); break;
      case 'dive': SFX.slide(); break;
      case 'land': SFX.land(); spawnParticles(heroRoot.position.x, 0.1, 0.2, 7, 0xf4d9ae, 1.5, 0.7, 0.45); break;
      case 'sesame': SFX.coin(); spawnParticles(ev.x, 0.9, ev.z, 4, 0xffd15a, 1.4, 1.6, 0.5); break;
      case 'cheese': SFX.cheese(); spawnParticles(ev.x, 0.9, ev.z, 3, 0xfff0c8, 1.1, 1.3, 0.45); break;
      case 'kaak':
        SFX.kaak();
        spawnParticles(ev.x, 1.0, ev.z, 10, 0xffe08a, 2.2, 2.4, 0.7);
        toast(ev.healed ? '+10 سمسم · قلب رجع!' : '+10 سمسم');
        break;
      case 'hit':
        SFX.hit(); shakeT = 0.35; shakeAmp = 0.26; flash(false);
        spawnParticles(ev.x, 0.7, 0, 10, 0xff8a6a, 2.4, 2.0, 0.6);
        break;
      case 'shieldBreak':
        SFX.shield(); shakeT = 0.2; shakeAmp = 0.14; flash(true);
        spawnParticles(ev.x, 0.8, 0, 12, 0x8ec9ff, 2.6, 2.2, 0.65);
        toast('الدرع صدّ الضربة');
        break;
      case 'gameover':
        SFX.gameover();
        showGameOver(ev);
        break;
      case 'upgrade':
        updateMenus(); updateHud();
        break;
      case 'menu':
        updateMenus();
        break;
      case 'save':
        updateMenus(); updateHud();
        break;
    }
  }
}

// ------------------------------------------------------------------ visuals sync
let fps = 0, fpsAcc = 0, fpsN = 0, fpsT = 0, persistClock = 0;
let lastNow = performance.now();
let simTime = 0;

function syncEntities(pausedFrame) {
  const alive = new Set();
  for (const e of core.entities) {
    if (e.dead || e.collected) continue;
    alive.add(e.id);
    let rec = entityMeshes.get(e.id);
    if (rec && rec.type !== e.type) { releaseMesh(rec.mesh); entityMeshes.delete(e.id); rec = null; }
    if (!rec) {
      const mesh = acquireMesh(e.type);
      if (!mesh) continue;
      rec = { mesh, type: e.type };
      entityMeshes.set(e.id, rec);
      if (e.cat === 'sesame' || e.cat === 'cheese' || e.cat === 'kaak') {
        // reset rotation
        mesh.rotation.set(0, 0, 0);
      }
    }
    const m = rec.mesh;
    if (e.cat === 'sesame') {
      m.position.set(e.x, 0.88 + Math.sin(simTime * 3.2 + (e.ph || 0)) * 0.14, e.z);
      m.rotation.y = simTime * 2.6 + (e.ph || 0);
      m.rotation.z = Math.sin(simTime * 1.7 + (e.ph || 0)) * 0.3;
    } else if (e.cat === 'cheese') {
      m.position.set(e.x, 0.86 + Math.sin(simTime * 2.8 + (e.ph || 0)) * 0.14, e.z);
      m.rotation.y = simTime * 1.9 + (e.ph || 0);
      m.rotation.z = Math.sin(simTime * 1.5 + (e.ph || 0)) * 0.18;
    } else if (e.cat === 'kaak') {
      m.position.set(e.x, 0.95 + Math.sin(simTime * 2.6 + (e.ph || 0)) * 0.14, e.z);
      m.rotation.y = simTime * 1.8;
      m.rotation.x = Math.sin(simTime * 1.4) * 0.18;
    } else {
      m.position.set(e.x, 0, e.z);
    }
  }
  for (const [id, rec] of entityMeshes) {
    if (!alive.has(id)) {
      releaseMesh(rec.mesh);
      entityMeshes.delete(id);
    }
  }
}

function syncHero(dt) {
  if (!heroRoot) return;
  heroBobT += dt;
  const moving = core.mode === 'running' || core.mode === 'menu';
  const hop = core.mode === 'running' ? Math.abs(Math.sin(heroBobT * 7.5)) * 0.06 : Math.abs(Math.sin(heroBobT * 2.4)) * 0.1;
  let targetY = HERO.baseY + core.y + hop - 0.03;
  let targetSY = 1;
  if (core.slideT > 0) { targetY = 0.55 + core.y; targetSY = 0.5; }
  const k = Math.min(1, dt * 16);
  heroRoot.position.x = core.x;
  heroRoot.position.y = lerp(heroRoot.position.y, targetY, k);
  heroRoot.position.z = 0;
  heroRoot.scale.y = lerp(heroRoot.scale.y, targetSY, k);
  heroRoot.scale.x = heroRoot.scale.z = lerp(heroRoot.scale.z, core.slideT > 0 ? 1.08 : 1, k);
  if (!core.onGround) heroAirSpin += dt * 9.5;
  else heroAirSpin = 0;
  const airTilt = core.onGround ? 0 : clamp(-core.vy * 0.05, -0.4, 0.4);
  heroRoot.rotation.x = -(heroAirSpin % (Math.PI * 2)) + airTilt;
  heroRoot.rotation.z = lerp(heroRoot.rotation.z, -(LANES[core.lane] - core.x) * 0.3, k);
  heroRoot.rotation.y = Math.sin(simTime * 2.1) * 0.035; // لفة خفيفة جداً — الوجه يضل للكاميرا
  // spin glow for invulnerability flicker
  if (core.invuln > 0 && core.mode === 'running') {
    heroModel.visible = Math.floor(simTime * 18) % 2 === 0 || core.slideT > 0 || !core.onGround;
  } else if (heroModel) heroModel.visible = true;
  // menu mode: hero idles in the middle lane
  if (core.mode === 'menu') {
    heroRoot.position.x = lerp(heroRoot.position.x, 0, k);
    heroRoot.rotation.y = Math.sin(simTime * 0.9) * 0.12;
  }
}

function render(dt) {
  // camera follow + shake
  const camX = core.x * 0.34;
  camera.position.x = lerp(camera.position.x, camX + Math.sin(heroRoot.rotation.z) * 0.2, Math.min(1, dt * 5));
  let shakeX = 0, shakeY = 0;
  if (shakeT > 0) {
    shakeT -= dt;
    const a = shakeAmp * (shakeT / 0.35);
    shakeX = (Math.random() - 0.5) * a; shakeY = (Math.random() - 0.5) * a;
  }
  const baseFov = camera.fovBase || (camera.fovBase = 54);
  const targetFov = camera.fovBase + (core.mode === 'running' ? clamp((core.speed - CFG.baseSpeed) / (CFG.maxSpeed - CFG.baseSpeed), 0, 1) * 9 : 0);
  camera.position.y = lerp(camera.position.y, 2.35 + shakeY + (core.mode === 'menu' ? 0.25 : 0), Math.min(1, dt * 4));
  camera.position.z = 4.9;
  camera.lookAt(core.x * 0.28 + shakeX, 1.15, -9);
  if (Math.abs(camera.fov - targetFov) > 0.05 && window.innerHeight > 0) {
    // keep portrait fov adjust from onResize: only apply in landscape-ish
    if (camera.aspect > 1.2) { camera.fov = lerp(camera.fov, targetFov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
  }
  // sky + sea
  if (skyGroup) skyGroup.position.set(camera.position.x, 0, camera.position.z);
  if (seaMat) seaMat.uniforms.t.value = simTime;
  // speed vignette
  const sfxOnNow = core.mode === 'running' && core.speed > 21;
  if (sfxOnNow !== speedFxOn) { speedFxOn = sfxOnNow; $('speedfx').classList.toggle('on', speedFxOn); }
  renderer.render(scene, camera);
}

let sceneryVisualPhase = 0;
function syncVisuals(dt) {
  const running = core.mode === 'running' && !paused && !shopOpen && !pausedFrameFlag;
  const worldSpeed = core.mode === 'menu' ? 5.5 : (core.mode === 'running' && !paused && !shopOpen ? core.speed : 0);
  const ds = worldSpeed * dt;
  simTime += dt;
  if (ds > 0) {
    sceneryVisualPhase = (sceneryVisualPhase + ds) % LOOP;
    updateLongScenery(ds);
    // ground textures scroll
    if (pavingMesh) pavingMesh.material.map.offset.y += ds / 2.25;
    if (window.__roadMat) window.__roadMat.map.offset.y += ds / 3.857;
  }
  // palm sway (cheap: only when nearby)
  for (const pool of sceneryPools) {
    for (const it of pool.items) {
      if (it.sway !== undefined && Math.abs(it.mesh.position.z) < 60) {
        it.mesh.rotation.z = Math.sin(simTime * 1.1 + it.sway) * 0.025;
      }
    }
  }
  syncEntities();
  syncHero(dt);
  updateParticles(dt, ds);
  updateSpeedLines(dt, ds);
}
let pausedFrameFlag = false;

// ------------------------------------------------------------------ main loop
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastNow) / 1000;
  lastNow = now;
  if (!(dt > 0)) dt = 1 / 60;
  if (dt > 0.05) dt = 0.05;
  // fps
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 0.5) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }

  const frozen = paused || shopOpen;
  pausedFrameFlag = frozen;
  if (core.mode === 'running' && !frozen && !manual) {
    if (botAuto) core.botStep();
    core.update(dt);
    drainEvents();
    persistClock += dt;
    if (persistClock > 3) { persistClock = 0; core.persist(); }
  }
  syncVisuals(dt);
  render(dt);
  updateHud();
}

// ------------------------------------------------------------------ boot
function setLoad(p, msg) {
  const bar = $('loadBar'), pct = $('loadPct'), m = $('loadMsg');
  if (bar) bar.style.width = Math.round(p * 100) + '%';
  if (pct) pct.textContent = Math.round(p * 100) + '%';
  if (msg && m) m.textContent = msg;
}

async function boot() {
  if (!renderer) {
    $('loadMsg').textContent = 'المتصفح ما بيدعم WebGL';
    return;
  }
  try {
    setLoad(0.04, 'نجهّز الآلة…');
    await nextTick();
    buildLights();
    setLoad(0.10, 'عم نجيب الخط العربي…');
    try {
      if (document.fonts && document.fonts.load) {
        await Promise.race([
          Promise.all([document.fonts.load('900 40px Cairo'), document.fonts.load('700 24px Cairo')]),
          new Promise(r => setTimeout(r, 2500)),
        ]);
      }
    } catch (e) {}
    setLoad(0.2, 'عم نجيب المجسمات…');
    const kart = NOGLB ? { kaak: null, palm: null, building: null, car: null } : await (async () => {
      const [kaak, palm, building, car] = await Promise.all([
        loadGLB(['../kaak/kaak.glb', './kaak.glb']),
        loadGLB(['../demo/assets/palm_date.glb']),
        loadGLB(['../demo/assets/building_arabic_house.glb']),
        loadGLB(['../demo/assets/car_black.glb']),
      ]);
      return { kaak, palm, building, car };
    })();
    if (kart.kaak && kart.kaak.scene) { TPL.kaak = normalizeTemplate(kart.kaak.scene, { shadow: true }); loaded.kaak = 'gltf'; }
    if (kart.palm && kart.palm.scene) { TPL.palm = normalizeTemplate(kart.palm.scene, { shadow: true }); loaded.palm = 'gltf'; }
    if (kart.building && kart.building.scene) { TPL.building = normalizeTemplate(kart.building.scene, { shadow: false }); loaded.building = 'gltf'; }
    if (kart.car && kart.car.scene) { TPL.car = normalizeTemplate(kart.car.scene, { shadow: true }); loaded.car = 'gltf'; }

    setLoad(0.62, 'عم نجهّز الكورنيش…');
    await nextTick();
    buildSky(); buildSea(); buildGround(); buildScenery(); buildHero(); buildPools(); buildParticles(); buildSpeedLines();

    setLoad(0.9, 'آخر لمسة…');
    await nextTick();
    bindUI();
    buildHearts(CFG.maxHearts);
    updateMenus();
    updateHud();
    // initial visuals
    syncVisuals(1 / 60);
    render(1 / 60);

    setLoad(1, 'جاهز');
    $('loader').classList.add('hidden');
    $('menu').classList.remove('hidden');
    api.ready = true;
    api.glb = loaded.kaak;
    api.assets = loaded;
    lastNow = performance.now();
    requestAnimationFrame(frame);
  } catch (e) {
    jsErrors.push('boot: ' + (e && (e.stack || e.message) || e));
    try { $('loader').classList.add('hidden'); $('menu').classList.remove('hidden'); api.ready = true; } catch (e2) {}
  }
}

// ------------------------------------------------------------------ test API
function summary() {
  return {
    mode: core.mode, elapsed: +core.elapsed.toFixed(2), distance: +core.distance.toFixed(1),
    score: Math.floor(core.score), best: core.save.best, sesame: core.save.sesame,
    runSesame: core.runSesame, runKaak: core.runKaak, runCheese: core.runCheese, hearts: core.hearts, shield: core.shield,
    speed: +core.speed.toFixed(2), maxSpeed: +core.maxSpeed.toFixed(2), lane: core.lane,
    x: +core.x.toFixed(2), y: +core.y.toFixed(2), slideT: +core.slideT.toFixed(2), onGround: core.onGround,
    invuln: +core.invuln.toFixed(2), entities: core.entities.length, rows: core.rowsSpawned,
    hits: core.hits, newBest: core.newBest, mult: +core.mult.toFixed(2), magnetR: +core.magnetR.toFixed(2),
    upgrades: Object.assign({}, core.save.upgrades), runs: core.save.runs,
  };
}
function advance(seconds, opts) {
  opts = opts || {};
  const bot = !!opts.bot;
  const steps = Math.max(1, Math.round(seconds * 60));
  const wasPaused = paused; paused = false;
  for (let i = 0; i < steps; i++) {
    if (core.mode !== 'running') break;
    if (bot) core.botStep();
    core.update(1 / 60);
    drainEvents();
  }
  paused = wasPaused;
  core.persist();
  syncVisuals(1 / 60);
  updateHud();
  if (renderer) renderer.render(scene, camera);
  return summary();
}

const api = {
  ready: false,
  glb: 'none',
  assets: loaded,
  errors: jsErrors,
  state() {
    return Object.assign(summary(), {
      ready: api.ready, glb: loaded.kaak, assets: Object.assign({}, loaded),
      paused: paused, shopOpen: shopOpen, botAuto: botAuto, manual: manual, fps: fps,
      menuVisible: !$('menu').classList.contains('hidden'),
      gameoverVisible: !$('gameover').classList.contains('hidden'),
      shopVisible: !$('shop').classList.contains('hidden'),
      pauseVisible: !$('pause').classList.contains('hidden'),
      loaderHidden: $('loader').classList.contains('hidden'),
      audioOn: SFX.on,
      renderInfo: renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } : null,
      errors: jsErrors.slice(),
    });
  },
  start() { startGame(); },
  restart() { startGame(); },
  toMenu() { showMenu(); },
  advance,
  spawn(type, lane, z) { return !!core.spawnEntity(type, lane, z); },
  buy(id) { return core.buyUpgrade(id); },
  setSesame(n) { core.setSesame(n); updateMenus(); updateHud(); },
  jump() { return core.jump(); },
  slide() { return core.slide(); },
  moveLane(d) { return core.moveLane(d); },
  setPaused(v) { setPaused(!!v); },
  setBot(v) { botAuto = !!v; },
  setManual(v) { manual = !!v; },
  openShop() { openShop(); },
  closeShop() { closeShop(); },
  render() { syncVisuals(1 / 60); updateHud(); renderer.render(scene, camera); },
  clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    const fresh = defaultSave();
    core.save.best = fresh.best; core.save.sesame = fresh.sesame; core.save.runs = 0;
    core.save.upgrades = fresh.upgrades;
    core.refreshStats(); updateMenus(); updateHud();
  },
  heroDebug() {
    if (!heroRoot || !heroModel) return null;
    heroRoot.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(heroModel);
    const sz = b.getSize(new THREE.Vector3());
    let minY = 1e9, maxY = -1e9, minX = 1e9, maxX = -1e9;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const v = new THREE.Vector3(x, y, z).project(camera);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
    }
    const q = new THREE.Quaternion(); heroModel.getWorldQuaternion(q);
    const faceN = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize(); // وجه الكعكة = +Y بالمجسم الأصلي
    const ctr = b.getCenter(new THREE.Vector3());
    const toCam = camera.position.clone().sub(ctr).normalize();
    const sc = heroModel.scale;
    return { size: [+sz.x.toFixed(2), +sz.y.toFixed(2), +sz.z.toFixed(2)], screenH: +((maxY - minY) / 2).toFixed(3), screenW: +((maxX - minX) / 2).toFixed(3), cameraZ: +camera.position.z.toFixed(2), cameraY: +camera.position.y.toFixed(2), boxMinY: +b.min.y.toFixed(2), boxMaxY: +b.max.y.toFixed(2),
      faceDotCam: +faceN.dot(toCam).toFixed(3), uniformScale: Math.abs(sc.x - sc.y) < 1e-6 && Math.abs(sc.y - sc.z) < 1e-6, scale: +sc.x.toFixed(2), aspectW: +(sz.x / sz.y).toFixed(3) };
  },
  pickupStats() {
    const out = {};
    for (const t of ['sesame', 'cheeseCube', 'cheeseSlice', 'akkawi', 'cheeseTri', 'kaak']) {
      const p = pools[t] || [];
      out[t] = p.filter(m => m.visible).length;
    }
    return out;
  },
  _core: core,
};
window.__kaakRunner = api;

boot();
