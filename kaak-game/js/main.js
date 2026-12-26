// عربة كعك على الكورنيش — واجهة three.js + الإدخال + الأصوات
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KaakGame, ORDERS, UPGRADES, UPGRADE_IDS, SLOTS, RATE, WRAP_TIME } from './logic.js';

// ------------------------------------------------------------------ errors
const jsErrors = [];
window.addEventListener('error', e => { jsErrors.push(String((e && e.message) || e)); });
window.addEventListener('unhandledrejection', e => { jsErrors.push('rejection: ' + String((e && e.reason && e.reason.message) || (e && e.reason) || e)); });

// ------------------------------------------------------------------ helpers
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rng = mulberry32(1337);
const nextTick = () => new Promise(r => setTimeout(r, 0));
function withTimeout(p, ms, fallback) {
  return new Promise(resolve => {
    let done = false;
    const t = setTimeout(() => { if (!done) { done = true; resolve(fallback); } }, ms);
    Promise.resolve(p).then(v => { if (!done) { done = true; clearTimeout(t); resolve(v); } }, () => { if (!done) { done = true; clearTimeout(t); resolve(fallback); } });
  });
}

const params = new URLSearchParams(location.search);
const game = new KaakGame({ seed: params.get('seed') ? (+params.get('seed') >>> 0) : undefined });
let botMode = params.get('bot') === '1';

// ------------------------------------------------------------------ renderer / scene
const app = $('app');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  app.appendChild(renderer.domElement);
} catch (e) {
  jsErrors.push('webgl: ' + e.message);
}

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd98a5e, 15, 72);
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 220);
const CAM = { pos: new THREE.Vector3(2.35, 2.02, 4.6), look: new THREE.Vector3(0.12, 1.12, 0.25), fov: 38 };

const SUN_DIR = new THREE.Vector3(-0.42, 0.05, -1).normalize();
const SLOT_ANGLES = [-64, -32, 0, 32, 64].map(d => d * Math.PI / 180);
const SLOT_R = 0.42;
const KAAK_SCALE = 1.7;
const Q_SPOTS = [[0.62, 2.08], [-0.28, 2.34], [1.44, 2.46]];
const WALK_START_X = 6.6, WALK_Z = 2.62;
const CART_FACE = new THREE.Vector3(0, -0.4);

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
    const v = 138 + ((r() * 26) | 0);
    g.fillStyle = `rgb(${v + 16},${v - 2},${v - 22})`;
    g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
  }
  g.strokeStyle = 'rgba(60,44,30,.5)'; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
  for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(50,38,26,${r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 2, 2); }
}, 26, 8);

const woodTex = mkTex(256, 256, (g) => {
  const r = mulberry32(11);
  for (let p = 0; p < 4; p++) {
    const y = p * 64, base = 98 + ((r() * 26) | 0);
    g.fillStyle = `rgb(${base + 46},${base},${base - 44})`; g.fillRect(0, y, 256, 64);
    g.fillStyle = 'rgba(40,22,8,.55)'; g.fillRect(0, y, 256, 3);
    for (let i = 0; i < 24; i++) {
      g.strokeStyle = `rgba(58,30,10,${0.08 + r() * 0.14})`; g.lineWidth = 1 + r() * 1.4;
      g.beginPath(); const yy = y + 6 + r() * 54; g.moveTo(0, yy); g.bezierCurveTo(80, yy + (r() - 0.5) * 8, 170, yy + (r() - 0.5) * 8, 256, yy); g.stroke();
    }
  }
});

const awningTex = mkTex(256, 128, (g) => {
  g.fillStyle = '#f3e7cf'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#c23b32'; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 32, 0, 32, 128);
  g.fillStyle = 'rgba(60,20,10,.2)'; g.fillRect(0, 108, 256, 20);
});

const hotTex = new THREE.CanvasTexture(mkCanvas(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,150,50,0.95)'); gr.addColorStop(0.45, 'rgba(190,70,10,0.5)'); gr.addColorStop(1, 'rgba(60,20,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
}));
hotTex.colorSpace = THREE.SRGBColorSpace;

const smokeTex = new THREE.CanvasTexture(mkCanvas(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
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

const signTex = mkTex(512, 160, (g) => {
  g.fillStyle = '#2a1a10'; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = '#c8934a'; g.lineWidth = 7; g.strokeRect(7, 7, 498, 146);
  g.fillStyle = '#ffd89a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 62px Cairo, Tahoma, sans-serif'; g.fillText('كعك على الكورنيش', 256, 70);
  g.font = '700 25px Cairo, Tahoma, sans-serif'; g.fillStyle = '#e8b06a'; g.fillText('طازة عالصاج · على البحر', 256, 124);
});

const neonTex = mkTex(512, 128, (g) => {
  g.clearRect(0, 0, 512, 128);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 72px Cairo, Tahoma, sans-serif';
  g.shadowColor = '#ff8a2a'; g.shadowBlur = 24; g.fillStyle = '#ffe3a6';
  g.fillText('كعك ساخن', 256, 58); g.fillText('كعك ساخن', 256, 58);
  g.shadowBlur = 0; g.fillStyle = '#fff1cc'; g.fillText('كعك ساخن', 256, 58);
});

// ------------------------------------------------------------------ world build
let skyMesh = null, seaMat = null, sunLight = null, fillLight = null, lampLight = null, neonLight = null, emberLight = null, lanternLight = null;
let sajGroup = null, hotMat = null, hotMesh = null, lanternBulb = null;
const slotAnchors = [];
const kaakGroups = [];
const custVis = new Map();
const flights = [];
let helperGroup = null, helperParts = null, helperVisible = false;
let sesameProps = null, signGroup = null;

function buildLights() {
  const hemi = new THREE.HemisphereLight(0xffc48c, 0x2c2338, 0.85);
  scene.add(hemi);
  sunLight = new THREE.DirectionalLight(0xffb264, 2.6);
  sunLight.position.set(-5.5, 6.2, -7.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -5.5; sunLight.shadow.camera.right = 5.5;
  sunLight.shadow.camera.top = 5.5; sunLight.shadow.camera.bottom = -4.5;
  sunLight.shadow.camera.near = 1; sunLight.shadow.camera.far = 28;
  sunLight.shadow.bias = -0.0007; sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight); scene.add(sunLight.target);
  sunLight.target.position.set(0.2, 0.2, 0.6);
  fillLight = new THREE.DirectionalLight(0xffcfa6, 0.75);
  fillLight.position.set(5, 3.5, 6.5);
  scene.add(fillLight);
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
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(95, 24, 16), mat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  const sunPos = SUN_DIR.clone().multiplyScalar(86);
  const g1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xffd28a, transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  g1.position.copy(sunPos); g1.scale.set(18, 18, 1); scene.add(g1);
  const g2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xfff1cc, transparent: true, opacity: 1, depthWrite: false, fog: false }));
  g2.position.copy(sunPos); g2.scale.set(5, 5, 1); scene.add(g2);

  // clouds
  const r = mulberry32(51);
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: i % 2 ? 0xf2a184 : 0xd27a8e, transparent: true, opacity: 0.26 + r() * 0.14, depthWrite: false, fog: false }));
    const az = -Math.PI * (0.15 + r() * 0.75);
    sp.position.set(Math.cos(az) * 78, 9 + r() * 20, Math.sin(az) * 78);
    sp.scale.set(20 + r() * 16, 3.5 + r() * 3.5, 1);
    scene.add(sp);
  }
}

function buildSea() {
  const geo = new THREE.PlaneGeometry(180, 80, 1, 1);
  geo.rotateX(-Math.PI / 2);
  seaMat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      t: { value: 0 }, cDeep: { value: new THREE.Color(0x0a2238) }, cMid: { value: new THREE.Color(0x1a4a63) },
      cHor: { value: new THREE.Color(0xd97a55) }, cSun: { value: new THREE.Color(0xffc274) }, sunX: { value: -24.0 },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform float t; uniform vec3 cDeep, cMid, cHor, cSun; uniform float sunX; varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        float w = sin(p.x * 0.85 + t * 1.1) * 0.5 + sin(p.y * 1.45 - t * 0.8 + p.x * 0.2) * 0.5;
        float w2 = sin(p.x * 2.3 - t * 1.6) * sin(p.y * 1.9 + t * 0.6) * 0.5 + 0.5;
        vec3 col = mix(cDeep, cMid, clamp(smoothstep(-0.8, 0.8, w) * 0.65 + w2 * 0.35, 0.0, 1.0));
        float depth = clamp((-p.y - 4.0) / 52.0, 0.0, 1.0);
        col = mix(col, cHor, depth * 0.72);
        float band = exp(-pow((p.x - sunX + sin(p.y * 0.25 + t * 0.5) * 2.2) / (2.4 + abs(p.y) * 0.075), 2.0));
        float sparkle = step(0.74, w2);
        col += cSun * band * (0.22 + 0.85 * sparkle) * depth;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sea = new THREE.Mesh(geo, seaMat);
  sea.position.set(0, -0.62, -43.6); // z from -3.6 to -83.6
  scene.add(sea);
}

function buildGround() {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(100, 30), new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.95, metalness: 0 }));
  g.rotation.x = -Math.PI / 2;
  g.position.set(0, 0, 11); // z from -4 to 26
  g.receiveShadow = true;
  scene.add(g);

  // sea wall
  const wall = new THREE.Mesh(new THREE.BoxGeometry(100, 0.52, 0.5), new THREE.MeshStandardMaterial({ color: 0xb9a58b, roughness: 0.9 }));
  wall.position.set(0, 0.26, -3.3); wall.castShadow = true; wall.receiveShadow = true; scene.add(wall);

  // railing (merged)
  const parts = [];
  for (let x = -24; x <= 24; x += 1.6) {
    const p = new THREE.CylinderGeometry(0.032, 0.042, 0.92, 8); p.translate(x, 0.98, -3.3); parts.push(p);
  }
  const rail1 = new THREE.BoxGeometry(48, 0.055, 0.055); rail1.translate(0, 1.42, -3.3); parts.push(rail1);
  const rail2 = new THREE.BoxGeometry(48, 0.04, 0.04); rail2.translate(0, 0.95, -3.3); parts.push(rail2);
  const merged = mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  const rail = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ color: 0x27525e, roughness: 0.5, metalness: 0.45 }));
  rail.castShadow = true; scene.add(rail);

  // skyline
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(110, 13), new THREE.MeshBasicMaterial({ map: skylineTex, transparent: true, depthWrite: false }));
  sky.position.set(-14, 4.2, -52); scene.add(sky);

  // pigeon rocks
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6e5a4a, roughness: 1, flatShading: true });
  const mkRock = (sx, sy, sz, x, y, z, seed) => {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const pos = geo.attributes.position; const rr = mulberry32(seed);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const n = 1 + (Math.sin(vx * 3.1 + seed) * 0.09 + Math.sin(vy * 4.3 + vz * 2.1) * 0.08 + (rr() - 0.5) * 0.1);
      pos.setXYZ(i, vx * n, vy * n, vz * n);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rockMat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m;
  };
  scene.add(mkRock(5.2, 6.4, 3.4, -17, 1.2, -20, 3));
  scene.add(mkRock(2.4, 2.6, 2.2, -11.5, 0.3, -17, 5));

  // small boat
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.5, 4, 8), new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.9 }));
  hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, 0.6); boat.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x2a1e16 }));
  mast.position.y = 0.75; boat.add(mast);
  const bl = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xffc070, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  bl.position.y = 1.5; bl.scale.set(0.9, 0.9, 1); boat.add(bl);
  boat.position.set(9, -0.52, -26); boat.rotation.y = 0.5;
  boat.userData.bob = true; scene.add(boat); boatRef = boat;

  // palms
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6b34, roughness: 0.95, side: THREE.DoubleSide });
  const frondGeo = (() => {
    const geo = new THREE.PlaneGeometry(0.34, 1.7, 2, 8);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const t = (y + 0.85) / 1.7; // 0 base .. 1 tip
      p.setX(i, x * (1 - 0.72 * t * t));
      p.setZ(i, -0.9 * t * t);
    }
    geo.computeVertexNormals();
    return geo;
  })();
  const placePalm = (x, z, h, lean) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.25, h * 0.5, 0), new THREE.Vector3(lean, h, 0),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.085, 7), trunkMat);
    trunk.castShadow = true;
    const top = new THREE.Vector3(lean, h, 0);
    const parts = [];
    for (let i = 0; i < 8; i++) {
      const f = frondGeo.clone();
      f.rotateX(-0.55 - (i % 3) * 0.22);
      f.rotateY(i * Math.PI / 4 + (i % 2) * 0.2);
      f.translate(top.x, top.y, top.z);
      parts.push(f);
    }
    const fr = new THREE.Mesh(mergeGeometries(parts, false), leafMat);
    fr.castShadow = true;
    parts.forEach(p => p.dispose());
    const grp = new THREE.Group(); grp.add(trunk); grp.add(fr); grp.position.set(x, 0, z);
    scene.add(grp);
  };
  placePalm(-3.9, -1.5, 3.6, 0.55);
  placePalm(3.9, -1.2, 3.3, -0.5);
  placePalm(-7.2, -2.1, 4.1, 0.4);

  // lamp posts (merged poles + emissive bulbs)
  const poleParts = [], bulbParts = [];
  const lamps = [[-4.6, -2.5], [4.7, -1.9]];
  for (const [lx, lz] of lamps) {
    const pole = new THREE.CylinderGeometry(0.045, 0.06, 3.3, 8); pole.translate(lx, 1.65, lz); poleParts.push(pole);
    const arm = new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6); arm.rotateZ(Math.PI / 2); arm.translate(lx + (lx < 0 ? 0.35 : -0.35), 3.28, lz); poleParts.push(arm);
    const bulb = new THREE.SphereGeometry(0.11, 10, 8); bulb.translate(lx + (lx < 0 ? 0.68 : -0.68), 3.2, lz); bulbParts.push(bulb);
  }
  const poles = new THREE.Mesh(mergeGeometries(poleParts, false), new THREE.MeshStandardMaterial({ color: 0x2c2a30, roughness: 0.55, metalness: 0.5 }));
  poles.castShadow = true; scene.add(poles);
  const bulbs = new THREE.Mesh(mergeGeometries(bulbParts, false), new THREE.MeshStandardMaterial({ color: 0xffd6a0, emissive: 0xffb45a, emissiveIntensity: 2.4, roughness: 0.4 }));
  scene.add(bulbs);
  poleParts.forEach(p => p.dispose()); bulbParts.forEach(p => p.dispose());
  lampLight = new THREE.PointLight(0xffb066, 16, 11, 2);
  lampLight.position.set(4.02, 3.1, -1.9); scene.add(lampLight);
}
let boatRef = null;

function buildCart() {
  const cart = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82, metalness: 0.02 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x5a3418, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.45, metalness: 0.65 });
  const add = (geo, mat, x, y, z, rx, ry, rz, shadow = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
    m.castShadow = shadow; m.receiveShadow = true; cart.add(m); return m;
  };

  // body
  add(new THREE.BoxGeometry(2.32, 0.82, 1.0), woodMat, 0, 0.74, -0.56);
  // frame trims
  add(new THREE.BoxGeometry(2.4, 0.07, 1.08), woodDark, 0, 1.17, -0.56);
  add(new THREE.BoxGeometry(2.36, 0.06, 1.04), woodDark, 0, 0.34, -0.56);
  add(new THREE.BoxGeometry(2.38, 0.05, 1.06), woodDark, 0, 0.86, -0.56);
  // counter top
  add(new THREE.BoxGeometry(2.5, 0.055, 1.16), new THREE.MeshStandardMaterial({ color: 0xcaa26a, roughness: 0.6 }), 0, 1.23, -0.56);

  // wheels (merged spokes + torus)
  const wheelGeoParts = [];
  for (const side of [-1, 1]) {
    const tor = new THREE.TorusGeometry(0.4, 0.055, 10, 26); tor.rotateY(Math.PI / 2); tor.translate(side * 1.2, 0.42, -0.56); wheelGeoParts.push(tor);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.CylinderGeometry(0.022, 0.022, 0.74, 6); sp.rotateX(Math.PI / 2); sp.rotateX(i * Math.PI / 4); sp.translate(side * 1.2, 0.42, -0.56); wheelGeoParts.push(sp);
    }
    const hub = new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10); hub.rotateZ(Math.PI / 2); hub.translate(side * 1.2, 0.42, -0.56); wheelGeoParts.push(hub);
  }
  const wheels = new THREE.Mesh(mergeGeometries(wheelGeoParts, false), new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.8 }));
  wheelGeoParts.forEach(g => g.dispose());
  wheels.castShadow = true; cart.add(wheels);

  // posts + awning
  const postParts = [];
  for (const sx of [-1.16, 1.16]) for (const sz of [-1.02, -0.1]) {
    const p = new THREE.CylinderGeometry(0.032, 0.038, 1.28, 8); p.translate(sx, 1.86, sz); postParts.push(p);
  }
  const posts = new THREE.Mesh(mergeGeometries(postParts, false), woodDark);
  postParts.forEach(p => p.dispose()); posts.castShadow = true; cart.add(posts);

  const awnGeo = new THREE.PlaneGeometry(2.62, 1.5, 14, 8);
  {
    const p = awnGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i);
      const u = px / 2.62 + 0.5, v = py / 1.5 + 0.5; // v 0 back .. 1 front
      p.setXYZ(i, px, 2.52 - 0.34 * v * v - 0.05 * Math.sin(u * Math.PI), -1.14 + v * 1.52);
    }
    awnGeo.computeVertexNormals();
  }
  const awning = new THREE.Mesh(awnGeo, new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.9, side: THREE.DoubleSide }));
  awning.castShadow = true; cart.add(awning);
  // valance strip
  add(new THREE.PlaneGeometry(2.62, 0.2), new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.9, side: THREE.DoubleSide }), 0, 2.08, 0.39, 0.12);
  // back cloth
  add(new THREE.PlaneGeometry(2.3, 1.0), new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.95 }), 0, 1.72, -1.05, 0, 0, 0, false);

  // sign (front panel)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.5), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.7, emissive: 0x3a2410, emissiveIntensity: 0.35 }));
  sign.position.set(0, 0.76, -0.055); cart.add(sign);

  // lantern
  const lant = new THREE.Group();
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 4), metal); chain.position.y = 0.16; lant.add(chain);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.05, 8), metal); cap.position.y = 0.04; lant.add(cap);
  lanternBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.15, 10), new THREE.MeshStandardMaterial({ color: 0xffe0a8, emissive: 0xffb050, emissiveIntensity: 2.6, roughness: 0.5 }));
  lant.add(lanternBulb);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.035, 8), metal); base.position.y = -0.09; lant.add(base);
  lant.position.set(1.06, 1.92, 0.26); cart.add(lant);
  lanternLight = new THREE.PointLight(0xffb45a, 7, 4.2, 2); lanternLight.position.set(1.02, 1.86, 0.34); cart.add(lanternLight);

  // props on the counter
  const paperStack = add(new THREE.BoxGeometry(0.3, 0.05, 0.24), new THREE.MeshStandardMaterial({ color: 0xf2ecdd, roughness: 0.95 }), -0.92, 1.285, -0.3, 0, 0.15);
  paperStack.castShadow = false;
  // tea glass + smoke
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0xe8b26a, roughness: 0.25, metalness: 0.1, emissive: 0x5a2c08, emissiveIntensity: 0.3, transparent: true, opacity: 0.92 }));
  glass.position.set(-0.55, 1.31, -0.28); cart.add(glass);

  // sesame props (hidden until upgrade)
  sesameProps = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.85 }));
  bowl.position.set(0.62, 1.3, -0.32);
  const seeds = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 12), new THREE.MeshStandardMaterial({ color: 0xd9b26a, roughness: 1 }));
  seeds.position.set(0.62, 1.345, -0.32);
  sesameProps.add(bowl, seeds); sesameProps.visible = false; cart.add(sesameProps);

  // neon sign (hidden until upgrade)
  signGroup = new THREE.Group();
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.52), new THREE.MeshBasicMaterial({ map: neonTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  neon.position.set(0, 2.74, 0.02); signGroup.add(neon);
  const bulbParts2 = [];
  for (let i = 0; i < 11; i++) { const b = new THREE.SphereGeometry(0.028, 8, 6); b.translate(-1.25 + i * 0.25, 2.42, 0.36); bulbParts2.push(b); }
  const bulbs2 = new THREE.Mesh(mergeGeometries(bulbParts2, false), new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffb050, emissiveIntensity: 3.2 }));
  bulbParts2.forEach(g => g.dispose()); signGroup.add(bulbs2);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.5, 6), metal); bar.rotation.z = Math.PI / 2; bar.position.set(0, 2.42, 0.36); signGroup.add(bar);
  neonLight = new THREE.PointLight(0xff9a3a, 9, 6, 2); neonLight.position.set(0, 2.6, 0.5); signGroup.add(neonLight);
  signGroup.visible = false; cart.add(signGroup);

  scene.add(cart);
  return cart;
}

function buildSaj() {
  // stove base (upright, not tilted)
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.55, metalness: 0.55 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 0.62, 18), baseMat);
  base.position.set(0.02, 0.31, 0.72); base.castShadow = true; scene.add(base);
  // vents (glow)
  const ventMat = new THREE.MeshStandardMaterial({ color: 0xff7a22, emissive: 0xff5a10, emissiveIntensity: 2.2, roughness: 0.6 });
  for (let i = 0; i < 4; i++) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.03), ventMat);
    const a = i * Math.PI / 2 + 0.4;
    v.position.set(0.02 + Math.sin(a) * 0.4, 0.26, 0.72 + Math.cos(a) * 0.4);
    v.rotation.y = a; scene.add(v);
  }
  emberLight = new THREE.PointLight(0xff7a2a, 4.5, 2.6, 2);
  emberLight.position.set(0.02, 0.72, 0.86); scene.add(emberLight);

  // tilted saj plate
  sajGroup = new THREE.Group();
  sajGroup.position.set(0.02, 0.82, 0.78);
  sajGroup.rotation.x = 0.44;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.6, 0.07, 36), new THREE.MeshStandardMaterial({ color: 0x27221e, roughness: 0.38, metalness: 0.72 }));
  plate.castShadow = true; plate.receiveShadow = true; sajGroup.add(plate);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.655, 0.028, 8, 40), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.4, metalness: 0.7 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.03; sajGroup.add(rim);
  hotMat = new THREE.MeshBasicMaterial({ map: hotTex, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  hotMesh = new THREE.Mesh(new THREE.CircleGeometry(0.58, 32), hotMat);
  hotMesh.rotation.x = -Math.PI / 2; hotMesh.position.y = 0.037; sajGroup.add(hotMesh);

  for (let i = 0; i < SLOTS; i++) {
    const a = SLOT_ANGLES[i];
    const anchor = new THREE.Object3D();
    anchor.position.set(Math.sin(a) * SLOT_R, 0.085, Math.cos(a) * SLOT_R);
    anchor.rotation.y = a + Math.PI / 2;
    sajGroup.add(anchor);
    slotAnchors.push(anchor);
  }
  scene.add(sajGroup);
}

function buildKaakGroups(glb) {
  let srcMesh = null;
  if (glb && glb.scene) {
    glb.scene.traverse(o => { if (!srcMesh && o.isMesh) srcMesh = o; });
  }
  const toppingGeo = new THREE.TorusGeometry(0.042, 0.016, 8, 26);
  const paperGeo = new THREE.ConeGeometry(0.125, 0.32, 12, 1, true);
  paperGeo.rotateX(Math.PI); paperGeo.translate(0, -0.03, 0);
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.9, side: THREE.DoubleSide });
  const doughMat = new THREE.MeshStandardMaterial({ color: 0xe7d8bd, roughness: 0.95, metalness: 0 });
  const TOP_MATS = {
    zaatar: new THREE.MeshStandardMaterial({ color: 0x4c7a2c, roughness: 1 }),
    labneh: new THREE.MeshStandardMaterial({ color: 0xf3efe2, roughness: 0.75 }),
    cheese: new THREE.MeshStandardMaterial({ color: 0xf1b42f, roughness: 0.6, emissive: 0x4a2c00, emissiveIntensity: 0.25 }),
  };
  for (let i = 0; i < SLOTS; i++) {
    const g = new THREE.Group();
    let model;
    if (srcMesh) {
      model = srcMesh.clone();
      model.material = srcMesh.material.clone();
      model.material.map = srcMesh.material.map || null;
      model.castShadow = true;
    } else {
      const geo = new THREE.TorusGeometry(0.043, 0.03, 10, 28); geo.scale(1.25, 0.62, 1.62);
      model = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xc07a36, roughness: 0.8 }));
      model.material.emissive = new THREE.Color(0x000000); model.castShadow = true;
    }
    model.material.emissive = new THREE.Color(0x000000);
    model.material.emissiveIntensity = 0;
    g.add(model);
    const top = new THREE.Mesh(toppingGeo, TOP_MATS.zaatar);
    top.visible = false; top.scale.set(1, 0.5, 1.35); top.position.y = 0.017; g.add(top);
    const paper = new THREE.Mesh(paperGeo, paperMat);
    paper.visible = false; g.add(paper);
    g.visible = false; g.scale.setScalar(KAAK_SCALE);
    scene.add(g);
    kaakGroups.push({ g, model, top, paper, baseMat: model.material, doughMat, TOP_MATS });
  }
  return !!srcMesh;
}

// ------------------------------------------------------------------ people
const PG = {
  leg: (() => { const g = new THREE.CapsuleGeometry(0.072, 0.5, 4, 10); g.translate(0, -0.31, 0); return g; })(),
  arm: (() => { const g = new THREE.CapsuleGeometry(0.052, 0.42, 4, 8); g.translate(0, -0.22, 0); return g; })(),
  torso: new THREE.CapsuleGeometry(0.2, 0.4, 6, 14),
  head: new THREE.SphereGeometry(0.155, 16, 12),
  hair: new THREE.SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
  hijab: new THREE.SphereGeometry(0.19, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.78),
  skirt: new THREE.CylinderGeometry(0.17, 0.31, 0.88, 12),
};
const SHIRTS = [0x3f7fb0, 0xc25a4a, 0x4f8a5a, 0x8a5aa8, 0xd1a04a, 0x4a4a58, 0x2f8f8f, 0xb85a7a];
const PANTS = [0x2b3242, 0x3a2f26, 0x1f2a3a, 0x40323a];
const SKINS = [0xd9a678, 0xc89060, 0xe2b48c, 0xb47a4e];
const HAIRS = [0x1f1a17, 0x3a2a1a, 0x555555, 0x0f0f0f];

function makePerson(seed) {
  const r = mulberry32(seed);
  const pal = {
    shirt: SHIRTS[(r() * SHIRTS.length) | 0], pants: PANTS[(r() * PANTS.length) | 0],
    skin: SKINS[(r() * SKINS.length) | 0], hair: HAIRS[(r() * HAIRS.length) | 0],
    abaya: r() < 0.32, scale: 0.93 + r() * 0.12, phase: r() * 6.28,
  };
  const grp = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: pal.shirt, roughness: 0.9 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pal.pants, roughness: 0.95 });
  const hairMat = new THREE.MeshStandardMaterial({ color: pal.abaya ? 0x8a6a4a : pal.hair, roughness: 0.9 });

  const torso = new THREE.Mesh(PG.torso, shirtMat);
  torso.position.y = 1.0; torso.scale.set(1, 1, 0.78); torso.castShadow = true; grp.add(torso);

  let legL = null, legR = null;
  if (pal.abaya) {
    const skirt = new THREE.Mesh(PG.skirt, shirtMat); skirt.position.y = 0.46; skirt.castShadow = true; grp.add(skirt);
  } else {
    legL = new THREE.Mesh(PG.leg, pantsMat); legL.position.set(-0.095, 0.74, 0); legL.castShadow = true; grp.add(legL);
    legR = new THREE.Mesh(PG.leg, pantsMat); legR.position.set(0.095, 0.74, 0); legR.castShadow = true; grp.add(legR);
  }
  const head = new THREE.Mesh(PG.head, skinMat); head.position.y = 1.47; head.castShadow = true; grp.add(head);
  const hair = new THREE.Mesh(pal.abaya ? PG.hijab : PG.hair, hairMat);
  hair.position.y = 1.48; hair.rotation.x = pal.abaya ? 0.12 : -0.28; hair.castShadow = false; grp.add(hair);

  const armL = new THREE.Mesh(PG.arm, shirtMat); armL.position.set(-0.255, 1.22, 0); armL.rotation.z = -0.1; armL.castShadow = true; grp.add(armL);
  const armR = new THREE.Mesh(PG.arm, shirtMat); armR.position.set(0.255, 1.22, 0); armR.rotation.z = 0.1; armR.castShadow = true; grp.add(armR);

  grp.scale.setScalar(pal.scale);
  return { grp, torso, head, hair, armL, armR, legL, legR, pal };
}

// ------------------------------------------------------------------ FX: steam, smoke, helper
const steamN = 26;
const steamState = [];
let steamPoints = null, steamHeat = 0, steamAttr = null;
const teaSmokes = [];

function buildFx() {
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(steamN * 3);
  for (let i = 0; i < steamN; i++) { arr[i * 3 + 1] = -99; steamState.push({ age: 99, life: 2, x: 0, y: -99, z: 0, vy: 0.5, seed: Math.random() * 6.28 }); }
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  steamAttr = geo.attributes.position;
  steamPoints = new THREE.Points(geo, new THREE.PointsMaterial({ map: smokeTex, color: 0xfff1de, size: 0.42, transparent: true, opacity: 0.4, depthWrite: false, sizeAttenuation: true }));
  steamPoints.frustumCulled = false;
  scene.add(steamPoints);

  // tea smoke wisps
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xf2e6d8, transparent: true, opacity: 0.26, depthWrite: false }));
    sp.position.set(-0.55, 1.42, -0.28); sp.scale.set(0.22, 0.3, 1);
    sp.userData.ph = i * 1.7; scene.add(sp); teaSmokes.push(sp);
  }
}

function buildHelper() {
  const p = makePerson(4242);
  p.grp.position.set(-1.28, 0, 0.62);
  p.grp.rotation.y = Math.PI / 2 - 0.25;
  // apron
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.04), new THREE.MeshStandardMaterial({ color: 0xf0e8d8, roughness: 0.9 }));
  apron.position.set(0, 0.95, 0.19); p.grp.add(apron);
  p.grp.visible = false;
  scene.add(p.grp);
  helperGroup = p.grp; helperParts = p;
}

function applyUpgradeVisual(id, fx) {
  if (id === 'sign' && signGroup) signGroup.visible = true;
  if (id === 'sesame' && sesameProps) sesameProps.visible = true;
  if (id === 'helper' && helperGroup) { helperGroup.visible = true; helperVisible = true; }
  if (id === 'oven') { if (hotMat) hotMat.opacity = 0.78; if (emberLight) emberLight.intensity = 7; }
}

// ------------------------------------------------------------------ audio
let gestured = false;
window.addEventListener('pointerdown', () => { gestured = true; }, true);
window.addEventListener('keydown', () => { gestured = true; }, true);
const SFX = (() => {
  let ctx = null, master = null, noiseBuf = null, sizzle = null, on = true;
  try { on = localStorage.getItem('kaak_sound') !== '0'; } catch (e) {}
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
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, type, g, delay, slideTo) {
    const c = ensure(); if (!c) return;
    try {
      const t0 = c.currentTime + (delay || 0);
      const o = c.createOscillator(); const gn = c.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gn.gain.setValueAtTime(0.0001, t0);
      gn.gain.exponentialRampToValueAtTime(g, t0 + 0.012);
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(gn).connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) {}
  }
  function burst(dur, freq, q, g, type) {
    const c = ensure(); if (!c) return;
    try {
      const t0 = c.currentTime;
      const src = c.createBufferSource(); src.buffer = noiseBuf;
      const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
      const gn = c.createGain();
      gn.gain.setValueAtTime(g, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f).connect(gn).connect(master); src.start(t0); src.stop(t0 + dur + 0.03);
    } catch (e) {}
  }
  return {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('kaak_sound', on ? '1' : '0'); } catch (e) {} if (!on) this.sizzleStop(); else ensure(); return on; },
    ensure,
    sizzleStart() {
      const c = ensure(); if (!c || sizzle) return;
      try {
        const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3600; f.Q.value = 0.7;
        const g = c.createGain(); g.gain.value = 0.0001;
        g.gain.linearRampToValueAtTime(0.115, c.currentTime + 0.12);
        src.connect(f).connect(g).connect(master); src.start();
        sizzle = { src, g };
      } catch (e) { sizzle = null; }
    },
    sizzleStop() {
      if (!sizzle) return;
      try {
        const { src, g } = sizzle; const c = ctx;
        g.gain.cancelScheduledValues(c.currentTime);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), c.currentTime);
        g.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.12);
        src.stop(c.currentTime + 0.16);
      } catch (e) {}
      sizzle = null;
    },
    coin() { tone(1760, 0.09, 'triangle', 0.16, 0); tone(2637, 0.16, 'triangle', 0.14, 0.07); },
    ding() { tone(880, 0.12, 'sine', 0.12); tone(1320, 0.16, 'sine', 0.08, 0.05); },
    paper() { burst(0.2, 1900, 0.7, 0.14, 'highpass'); },
    spread() { burst(0.11, 700, 0.8, 0.08, 'lowpass'); },
    fail() { tone(190, 0.26, 'sawtooth', 0.09, 0, 110); },
    pop() { tone(520, 0.06, 'sine', 0.07); },
    levelUp() { tone(523, 0.12, 'triangle', 0.13, 0); tone(659, 0.12, 'triangle', 0.13, 0.09); tone(784, 0.2, 'triangle', 0.14, 0.18); },
  };
})();

// ------------------------------------------------------------------ game → UI helpers
function toast(msg, kind) {
  if (!msg) return;
  const el = $('toast');
  el.textContent = msg;
  el.className = 'show ' + (kind || '');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = ''; }, 1500);
}

const _v = new THREE.Vector3();
function projectToScreen(x, y, z) {
  _v.set(x, y, z).project(camera);
  return { x: (_v.x * 0.5 + 0.5) * window.innerWidth, y: (-_v.y * 0.5 + 0.5) * window.innerHeight, behind: _v.z > 1 };
}

const fxLayer = $('fx');

function popMoney(cid, amount, tip) {
  const v = custVis.get(cid);
  let sx = window.innerWidth / 2, sy = window.innerHeight * 0.45;
  if (v) {
    const p = projectToScreen(v.grp.position.x, 1.95 * v.pal.scale, v.grp.position.z);
    sx = p.x; sy = p.y;
  }
  const el = document.createElement('div');
  el.className = 'pop';
  el.style.left = sx.toFixed(0) + 'px'; el.style.top = sy.toFixed(0) + 'px';
  el.textContent = '+' + fmt(amount) + ' ل.ل';
  fxLayer.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1200);
}

function smokeBurst(slot) {
  const anchor = slotAnchors[slot];
  if (!anchor) return;
  anchor.getWorldPosition(_v);
  for (let i = 0; i < 8; i++) {
    const p = steamState[(Math.random() * steamN) | 0];
    if (p) { p.age = 0; p.life = 1.2; p.x = _v.x + (Math.random() - 0.5) * 0.2; p.y = _v.y + 0.08; p.z = _v.z + (Math.random() - 0.5) * 0.2; p.vy = 0.7 + Math.random() * 0.5; }
  }
}

// ------------------------------------------------------------------ flights (wrap → customer)
const _q1 = new THREE.Quaternion();
function startWrapFlight(slot, cid) {
  const kg = kaakGroups[slot];
  if (!kg) return;
  const to = new THREE.Vector3(0.5, 1.2, 2.0);
  const v = custVis.get(cid);
  if (v) { to.set(v.grp.position.x, 1.25 * v.pal.scale, v.grp.position.z); }
  flights.push({ slot, cid, t: 0, dur: WRAP_TIME, from: kg.g.position.clone(), fromQ: kg.g.quaternion.clone(), to });
}
function updateFlights(dt) {
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i];
    f.t += dt;
    if (f.t >= f.dur) flights.splice(i, 1);
  }
}

// ------------------------------------------------------------------ customers visuals
function syncCustomers(dt, t) {
  const live = new Set();
  for (const c of game.customers) {
    let v = custVis.get(c.id);
    if (!v) {
      // pick a free spot
      const used = new Set();
      for (const [, vv] of custVis) if (!vv.leaving) used.add(vv.spot);
      let spot = 0; while (used.has(spot) && spot < Q_SPOTS.length - 1) spot++;
      const person = makePerson(c.id * 7919 + 13);
      scene.add(person.grp);
      const bub = document.createElement('div'); bub.className = 'bub'; fxLayer.appendChild(bub);
      v = { ...person, spot, bub, bubOrder: '', walkPh: Math.random() * 6, leaving: false, lastState: c.state };
      v.bub.innerHTML = '<div class="ord"></div><div class="pat"><i></i></div>';
      v.bubOrdEl = v.bub.querySelector('.ord'); v.bubPatEl = v.bub.querySelector('.pat i');
      custVis.set(c.id, v);
    }
    live.add(c.id);
    v.leaving = (c.state === 'happy' || c.state === 'angry');
    v.lastState = c.state;
    const spot = Q_SPOTS[v.spot];
    if (v.stub) v.stub.remove();
  }
  for (const [cid, v] of custVis) if (!live.has(cid)) { scene.remove(v.grp); if (v.bub && v.bub.parentNode) v.bub.parentNode.removeChild(v.bub); custVis.delete(cid); }

  for (const c of game.customers) {
    const v = custVis.get(c.id);
    if (!v) continue;
    const spot = Q_SPOTS[v.spot];
    let x, z, rot = 0, y = 0;
    if (c.state === 'walking') {
      const e = c.walkT < 0.5 ? 2 * c.walkT * c.walkT : 1 - Math.pow(-2 * c.walkT + 2, 2) / 2;
      x = lerp(WALK_START_X, spot[0], e); z = lerp(WALK_Z, spot[1], e);
      rot = Math.atan2(spot[0] - WALK_START_X, spot[1] - WALK_Z);
      v.walkPh += dt * 9.5;
      const s = Math.sin(v.walkPh);
      if (v.legL) { v.legL.rotation.x = s * 0.55; v.legR.rotation.x = -s * 0.55; }
      v.armL.rotation.x = -s * 0.42; v.armR.rotation.x = s * 0.42;
      v.armL.rotation.z = -0.1; v.armR.rotation.z = 0.1;
      y = Math.abs(Math.sin(v.walkPh)) * 0.035;
      v.head.rotation.y = 0; v.head.rotation.z = 0;
    } else if (c.state === 'waiting' || c.state === 'served') {
      x = spot[0]; z = spot[1];
      rot = Math.atan2(CART_FACE.x - x, CART_FACE.z - z);
      const sw = Math.sin(t * 1.6 + v.pal.phase);
      v.head.rotation.y = Math.sin(t * 0.8 + v.pal.phase) * 0.32;
      v.head.rotation.z = 0;
      if (v.legL) { v.legL.rotation.x = 0; v.legR.rotation.x = 0; }
      v.armL.rotation.x = sw * 0.06; v.armR.rotation.x = -sw * 0.06;
      v.armL.rotation.z = -0.12; v.armR.rotation.z = 0.12;
      v.torso.rotation.z = sw * 0.02;
      const ratio = c.patienceMax > 0 ? c.patience / c.patienceMax : 1;
      if (c.state === 'waiting' && ratio < 0.3) { y = Math.abs(Math.sin(t * 9 + v.pal.phase)) * 0.05; v.armL.rotation.x = -1.1 + Math.sin(t * 12) * 0.25; v.armR.rotation.x = -1.1 - Math.sin(t * 12) * 0.25; }
    } else { // happy / angry leaving
      const p = 1 - clamp(c.leaveT / 1.7, 0, 1);
      const e = p * p;
      x = spot[0] + e * 5.4; z = spot[1] + e * 0.5;
      rot = Math.PI / 2;
      if (c.state === 'happy') {
        y = Math.abs(Math.sin(p * Math.PI * 3.5)) * 0.16 * (1 - p * 0.4);
        v.armL.rotation.x = -2.5; v.armR.rotation.x = -2.5;
        v.armL.rotation.z = -0.5; v.armR.rotation.z = 0.5;
        v.head.rotation.y = 0; v.head.rotation.z = 0;
      } else {
        v.head.rotation.y = Math.sin(t * 22) * 0.28;
        v.armL.rotation.x = -0.5; v.armR.rotation.x = -0.5;
        v.armL.rotation.z = 0.55; v.armR.rotation.z = -0.55;
      }
      if (v.legL) { const s = Math.sin(p * 26); v.legL.rotation.x = s * 0.5; v.legR.rotation.x = -s * 0.5; }
    }
    v.grp.position.set(x, y, z);
    v.grp.rotation.y = rot;

    // bubble
    if (c.state === 'waiting' || c.state === 'served') {
      const wp = projectToScreen(x, y + 1.9 * v.pal.scale, z);
      if (!wp.behind && wp.x > -60 && wp.x < window.innerWidth + 60) {
        v.bub.style.display = 'block';
        v.bub.style.left = wp.x.toFixed(0) + 'px';
        v.bub.style.top = wp.y.toFixed(0) + 'px';
        const oname = ORDERS[c.order].name;
        if (v.bubOrder !== oname) { v.bubOrder = oname; v.bubOrdEl.textContent = oname; }
        const ratio = clamp(c.patience / c.patienceMax, 0, 1);
        v.bubPatEl.style.width = (ratio * 100).toFixed(0) + '%';
        v.bubPatEl.style.background = ratio > 0.5 ? '#67c26b' : (ratio > 0.28 ? '#f5b24a' : '#e2533f');
        v.bub.className = 'bub' + (c.state === 'served' ? ' ok' : (ratio < 0.3 ? ' hurry' : ''));
      } else v.bub.style.display = 'none';
    } else v.bub.style.display = 'none';
  }
}

// ------------------------------------------------------------------ UI wiring
let panelOpen = false, pausedByPanel = false;
let started = false;
const hudCache = { money: -1, sat: -1, served: -1, level: -1 };

function setPanel(open) {
  if (open === panelOpen) { refreshPanel(); return; }
  panelOpen = open;
  $('panel').classList.toggle('hidden', !open);
  if (open) { pausedByPanel = true; game.paused = true; refreshPanel(); }
  else { pausedByPanel = false; game.paused = document.hidden; }
}

function refreshPanel() {
  for (const id of UPGRADE_IDS) {
    const btn = $('up-' + id);
    if (!btn) continue;
    const u = UPGRADES[id];
    if (game.upgrades[id]) { btn.disabled = true; btn.className = 'up-b owned'; btn.textContent = 'مُشترى'; }
    else if (game.money >= u.cost) { btn.disabled = false; btn.className = 'up-b'; btn.textContent = fmt(u.cost) + ' ل.ل'; }
    else { btn.disabled = true; btn.className = 'up-b'; btn.textContent = fmt(u.cost) + ' ل.ل'; }
  }
}

function startGame() {
  if (game.phase === 'menu') {
    game.start();
    started = true;
    $('menu').classList.add('hidden');
    document.body.classList.add('playing');
    SFX.ensure();
    SFX.pop();
  }
}

function pressBake(down) {
  const btn = $('bBake');
  if (down) {
    if (game.phase !== 'play' || game.paused) return;
    if (game.bakeDown()) btn.classList.add('down');
  } else {
    btn.classList.remove('down');
    game.bakeUp();
  }
}
function doTopping(id) {
  if (game.phase !== 'play' || game.paused) return;
  const r = game.applyTopping(id);
  if (!r.ok && r.msg) toast(r.msg, 'bad');
}
function doWrap() {
  if (game.phase !== 'play' || game.paused) return;
  const r = game.wrapServe();
  if (!r.ok && r.msg) toast(r.msg, 'bad');
}

let camIntro = 0;

function bindUI() {
  $('bStart').addEventListener('click', () => { SFX.ensure(); startGame(); });
  const bBake = $('bBake');
  bBake.addEventListener('pointerdown', e => { e.preventDefault(); try { bBake.setPointerCapture(e.pointerId); } catch (err) {} pressBake(true); });
  const up = e => { e.preventDefault(); pressBake(false); };
  bBake.addEventListener('pointerup', up);
  bBake.addEventListener('pointercancel', up);
  bBake.addEventListener('lostpointercapture', () => pressBake(false));
  bBake.addEventListener('contextmenu', e => e.preventDefault());
  $('bWrap').addEventListener('click', () => doWrap());
  for (const id of ['zaatar', 'labneh', 'cheese']) $('bTop-' + id).addEventListener('click', () => doTopping(id));
  $('bUpgrades').addEventListener('click', () => setPanel(!panelOpen));
  $('bClosePanel').addEventListener('click', () => setPanel(false));
  const bSound = $('bSound');
  const syncSound = () => { bSound.classList.toggle('off', !SFX.on); bSound.textContent = SFX.on ? 'صوت' : 'صامت'; };
  syncSound();
  bSound.addEventListener('click', () => { SFX.toggle(); syncSound(); });

  for (const id of UPGRADE_IDS) {
    const u = UPGRADES[id];
    const row = document.createElement('div'); row.className = 'up';
    row.innerHTML = '<div class="up-i"><b>' + u.name + '</b><small>' + u.desc + '</small></div><button class="up-b" id="up-' + id + '" data-up="' + id + '"></button>';
    $('upList').appendChild(row);
    $('up-' + id).addEventListener('click', () => {
      const r = game.buyUpgrade(id);
      if (!r.ok && r.msg) toast(r.msg, 'bad');
      refreshPanel();
    });
  }

  window.addEventListener('keydown', e => {
    if (game.phase !== 'play') { if (e.code === 'Enter' || e.code === 'Space') { if (!started) { e.preventDefault(); startGame(); } } return; }
    if (panelOpen) { if (e.code === 'Escape' || e.code === 'KeyU') setPanel(false); return; }
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) pressBake(true); }
    else if (e.code === 'Digit1' || e.code === 'Numpad1') doTopping('zaatar');
    else if (e.code === 'Digit2' || e.code === 'Numpad2') doTopping('labneh');
    else if (e.code === 'Digit3' || e.code === 'Numpad3') doTopping('cheese');
    else if (e.code === 'Enter') doWrap();
    else if (e.code === 'KeyU') setPanel(true);
  });
  window.addEventListener('keyup', e => { if (e.code === 'Space') pressBake(false); });

  // tap a kaak on the saj to throw it away
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  renderer.domElement.addEventListener('pointerdown', e => {
    if (game.phase !== 'play' || game.paused) return;
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const objs = kaakGroups.filter(k => k.g.visible).map(k => k.model);
    const hits = ray.intersectObjects(objs, false);
    if (!hits.length) return;
    const idx = kaakGroups.findIndex(k => k.model === hits[0].object);
    if (idx >= 0 && hits[0].distance < 12) {
      if (game.discardSlot(idx)) { toast('رميت الكعكة', ''); SFX.pop(); }
    }
  });

  document.addEventListener('visibilitychange', () => { game.paused = document.hidden || panelOpen; });
  window.addEventListener('resize', onResize);
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  const a = w / h;
  camera.aspect = a;
  if (a >= 1.5) { camera.fov = 38; CAM.pos.set(2.35, 2.02, 4.6); CAM.look.set(0.12, 1.12, 0.25); }
  else if (a >= 1.05) { camera.fov = 44; CAM.pos.set(2.5, 2.15, 5.2); CAM.look.set(0.1, 1.15, 0.3); }
  else { camera.fov = 58; CAM.pos.set(2.8, 2.4, 6.6); CAM.look.set(0.05, 1.2, 0.3); }
  camera.updateProjectionMatrix();
}

// ------------------------------------------------------------------ HUD + bar
const LEVEL_NAMES = ['هادية', 'عادية', 'ناشطة', 'زحمة', 'كتير زحمة', 'مش طبيعية', 'مستحيل'];
let hintState = { bake: false, wrap: false, tops: '' };
function setHint(el, cls, on) { if (el['_h_' + cls] !== on) { el['_h_' + cls] = on; el.classList.toggle(cls, on); } }

function syncHud() {
  if (game.money !== hudCache.money) {
    hudCache.money = game.money;
    $('hMoney').textContent = fmt(game.money);
    $('hUsd').textContent = '≈ $' + (game.money / RATE).toFixed(2);
    if (panelOpen) refreshPanel();
  }
  const sat = Math.round(game.satisfaction);
  if (sat !== hudCache.sat) {
    hudCache.sat = sat;
    const el = $('hSat'); el.style.width = sat + '%';
    el.style.background = sat > 55 ? '#67c26b' : (sat > 28 ? '#f5b24a' : '#e2533f');
  }
  if (game.served !== hudCache.served) { hudCache.served = game.served; $('hServed').textContent = game.served + ' كعكة مباعة'; }
  if (game.level !== hudCache.level) { hudCache.level = game.level; $('hLevel').textContent = 'الزحمة: ' + LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, game.level)]; }

  // timing bar
  const za = game.zone;
  let active = null, activeState = '';
  for (const k of game.kaaks) if (k.state === 'baking') { active = k; activeState = 'baking'; break; }
  if (!active) { for (const k of game.kaaks) if (k.state === 'raw') { active = k; activeState = 'raw'; break; } }
  if (!active) { for (const k of game.kaaks) if (k.state === 'golden' || k.state === 'topped') { active = k; activeState = k.state; break; } }
  const zoneEl = $('barZone'), markEl = $('barMarker'), bar = $('bar');
  const zk = za.lo + ':' + za.hi;
  if (bar._zk !== zk) {
    bar._zk = zk;
    zoneEl.style.left = (za.lo * 100) + '%'; zoneEl.style.width = ((za.hi - za.lo) * 100) + '%';
  }
  const p = active ? clamp(active.progress, 0, 1) : 0;
  markEl.style.left = (p * 100) + '%';
  const hot = active && active.state === 'baking' && active.progress > za.hi - 0.05;
  bar.classList.toggle('hot', !!hot);

  // hints
  const waiting = game.customers.filter(c => c.state === 'waiting');
  const golden = game.kaaks.find(k => k.state === 'golden');
  const ready = game.kaaks.find(k => k.state === 'topped' || k.state === 'golden');
  const bakingAny = game.kaaks.some(k => k.state === 'baking');
  setHint($('bBake'), 'hint', waiting.length > 0 && !golden && !ready && !bakingAny && !game.hold);
  const matchReady = ready && waiting.some(c => c.order === (ready.topping || 'plain'));
  setHint($('bWrap'), 'hint', !!matchReady);
  let need = '';
  if (golden && waiting.length) {
    const want = waiting[0].order;
    if (want !== 'plain') need = want;
  }
  for (const id of ['zaatar', 'labneh', 'cheese']) setHint($('bTop-' + id), 'need', need === id);
}

function drainEvents(fx) {
  const evs = game.events;
  if (!evs.length) return;
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i];
    if (e.t === 'upgrade') applyUpgradeVisual(e.id, fx);
    if (e.t === 'wrap') startWrapFlight(e.slot, e.cid);
    if (!fx) continue;
    switch (e.t) {
      case 'serve': SFX.coin(); popMoney(e.cid, e.amount, e.tip); break;
      case 'wrong': SFX.fail(); toast('الزبون بدو ' + ORDERS[e.wanted].name + '!', 'bad'); break;
      case 'timeout': SFX.fail(); toast('زبون مشي — صبرو خلص', 'bad'); break;
      case 'burnt': SFX.fail(); smokeBurst(e.slot); toast('احترقت الكعكة!', 'bad'); break;
      case 'golden': SFX.ding(); break;
      case 'topping': SFX.spread(); break;
      case 'wrap': SFX.paper(); break;
      case 'arrive': SFX.pop(); break;
      case 'upgrade': SFX.levelUp(); toast('تطوير جديد: ' + UPGRADES[e.id].name, 'good'); break;
      case 'level': if (e.level > 0) toast('الزحمة عم تكتر — ركّز عالصاج', ''); break;
      default: break;
    }
  }
  evs.length = 0;
}

// ------------------------------------------------------------------ per-frame visuals
const _pos = new THREE.Vector3(), _quat = new THREE.Quaternion();
function tickVisual(dt, t) {
  if (seaMat) seaMat.uniforms.t.value = t;
  if (boatRef) { boatRef.position.y = -0.52 + Math.sin(t * 0.9) * 0.05; boatRef.rotation.z = Math.sin(t * 0.7) * 0.04; }
  if (lanternBulb) lanternBulb.material.emissiveIntensity = 2.4 + Math.sin(t * 7.3) * 0.35 + Math.sin(t * 13.1) * 0.2;
  if (lanternLight) lanternLight.intensity = 7 + Math.sin(t * 7.3) * 1.1;
  if (emberLight) emberLight.intensity = (game.upgrades.oven ? 7 : 4.5) + Math.sin(t * 5.1) * 0.8;
  if (lampLight) lampLight.intensity = 16 + Math.sin(t * 2.2) * 1.2;

  // camera (intro ease + sway)
  camIntro = Math.min(1, camIntro + (dt > 0 ? dt * 1.4 : 1));
  const ie = 1 - Math.pow(1 - camIntro, 3);
  camera.position.set(CAM.pos.x + Math.sin(t * 0.3) * 0.06, CAM.pos.y + Math.sin(t * 0.23 + 1) * 0.04 + (1 - ie) * 1.6, CAM.pos.z + (1 - ie) * 2.2);
  camera.lookAt(CAM.look.x, CAM.look.y, CAM.look.z);
  if (camera.fov !== CAM.fov) { camera.fov = CAM.fov; camera.updateProjectionMatrix(); }

  // anchors world transforms
  for (let i = 0; i < slotAnchors.length; i++) {
    slotAnchors[i].updateWorldMatrix(true, false);
    slotAnchors[i].matrixWorld.decompose(_pos, _quat, _v);
    slotAnchorPos[i] = slotAnchorPos[i] || new THREE.Vector3();
    slotAnchorQ[i] = slotAnchorQ[i] || new THREE.Quaternion();
    slotAnchorPos[i].copy(_pos); slotAnchorQ[i].copy(_quat);
  }

  let heatTarget = 0;
  const flBySlot = {};
  for (const f of flights) flBySlot[f.slot] = f;

  for (let i = 0; i < SLOTS; i++) {
    const k = game.kaaks[i], kg = kaakGroups[i];
    if (!kg || !k) continue;
    const fl = flBySlot[i];
    if (fl) {
      const u = clamp(fl.t / fl.dur, 0, 1);
      kg.g.visible = true;
      kg.g.scale.setScalar(KAAK_SCALE);
      kg.g.position.lerpVectors(fl.from, fl.to, u);
      kg.g.position.y += Math.sin(u * Math.PI) * 0.55;
      kg.g.quaternion.copy(fl.fromQ);
      kg.paper.visible = true;
      const pw = Math.min(1, fl.t / 0.16 + 0.15);
      kg.paper.scale.set(pw, pw, pw);
      kg.model.material = kg.baseMat; kg.baseMat.color.setHex(0xffffff); kg.baseMat.emissiveIntensity = 0.12; kg.baseMat.emissive.setHex(0xff7a22);
      kg.top.visible = k.topping ? true : false;
      if (k.topping) kg.top.material = kg.TOP_MATS[k.topping] || kg.TOP_MATS.zaatar;
      continue;
    }
    kg.paper.visible = false;
    if (k.state === 'empty' || k.state === 'wrapping') { kg.g.visible = false; continue; }
    kg.g.visible = true;
    kg.g.scale.setScalar(KAAK_SCALE);
    kg.g.position.copy(slotAnchorPos[i]);
    kg.g.quaternion.copy(slotAnchorQ[i]);
    kg.top.visible = false;
    const mat = kg.baseMat;
    if (k.state === 'raw') { kg.model.material = kg.doughMat; heatTarget = Math.max(heatTarget, 0.25); }
    else if (k.state === 'baking') {
      heatTarget = 1;
      if (k.progress < 0.3) { kg.model.material = kg.doughMat; }
      else {
        kg.model.material = mat;
        mat.color.setHex(0xffffff);
        mat.emissive.setHex(0xff5a12);
        mat.emissiveIntensity = 0.2 + 0.6 * clamp((k.progress - 0.3) / 0.45, 0, 1);
      }
    } else if (k.state === 'golden') {
      heatTarget = Math.max(heatTarget, 0.8);
      kg.model.material = mat; mat.color.setHex(0xffffff); mat.emissive.setHex(0xff7a22); mat.emissiveIntensity = 0.16 + Math.sin(t * 4 + i) * 0.04;
    } else if (k.state === 'topped') {
      heatTarget = Math.max(heatTarget, 0.65);
      kg.model.material = mat; mat.color.setHex(0xffffff); mat.emissive.setHex(0xff7a22); mat.emissiveIntensity = 0.1;
      kg.top.visible = true; kg.top.material = kg.TOP_MATS[k.topping] || kg.TOP_MATS.zaatar;
    } else if (k.state === 'burnt') {
      heatTarget = Math.max(heatTarget, 0.5);
      kg.model.material = mat; mat.color.setHex(0x2a1c12); mat.emissiveIntensity = 0; mat.emissive.setHex(0x000000);
    }
  }

  // steam
  steamHeat += (heatTarget - steamHeat) * Math.min(1, dt * 3);
  for (let i = 0; i < steamN; i++) {
    const p = steamState[i];
    p.age += dt;
    if (p.age >= p.life) {
      if (steamHeat > 0.15) {
        // respawn from a hot slot (or saj center)
        let si = -1;
        for (let j = 0; j < SLOTS; j++) { const st = game.kaaks[j].state; if (st === 'baking' || st === 'golden' || st === 'topped' || st === 'burnt') { si = j; break; } }
        if (si >= 0) { p.x = slotAnchorPos[si].x + (Math.random() - 0.5) * 0.14; p.y = slotAnchorPos[si].y + 0.06; p.z = slotAnchorPos[si].z + (Math.random() - 0.5) * 0.14; }
        else { p.x = 0.02 + (Math.random() - 0.5) * 0.5; p.y = 0.95; p.z = 0.78 + (Math.random() - 0.5) * 0.4; }
        p.age = 0; p.life = 1.3 + Math.random() * 0.9; p.vy = 0.45 + Math.random() * 0.4; p.seed = Math.random() * 6.28;
      }
    }
    if (p.age < p.life) {
      p.y += p.vy * dt; p.x += (0.1 + Math.sin(t * 1.3 + p.seed) * 0.08) * dt;
      steamAttr.setXYZ(i, p.x, p.y, p.z);
    } else {
      steamAttr.setXYZ(i, 0, -99, 0);
    }
  }
  steamAttr.needsUpdate = true;
  if (steamPoints) steamPoints.material.opacity = 0.18 + steamHeat * 0.3;

  // tea smoke
  for (const sp of teaSmokes) {
    const ph = sp.userData.ph + t * 0.55;
    const u = (ph % 1 + 1) % 1;
    sp.position.set(-0.55 + Math.sin(ph * 4.2) * 0.07 + u * 0.16, 1.38 + u * 0.5, -0.28 + Math.cos(ph * 3.1) * 0.05);
    const sc = 0.16 + u * 0.4; sp.scale.set(sc, sc * 1.25, 1);
    sp.material.opacity = 0.3 * Math.sin(u * Math.PI);
  }

  // helper animation
  if (helperGroup && helperGroup.visible && helperParts) {
    const h = helperParts;
    const busy = game.autoHold || game.kaaks.some(k => k.state === 'baking');
    const sw = Math.sin(t * 2.2);
    h.armR.rotation.x = busy ? -1.25 + Math.sin(t * 9) * 0.3 : -0.15 + sw * 0.08;
    h.armL.rotation.x = busy ? -0.8 + Math.sin(t * 9 + 1) * 0.2 : sw * 0.08;
    h.torso.rotation.z = sw * 0.025;
    h.head.rotation.y = Math.sin(t * 0.9) * 0.25;
  }

  updateFlights(dt);
  syncCustomers(dt, t);
  syncHud();

  // sizzle audio follows baking
  const bakingNow = game.kaaks.some(k => k.state === 'baking') && (game.hold || game.autoHold);
  if (bakingNow) SFX.sizzleStart(); else SFX.sizzleStop();
}
const slotAnchorPos = [], slotAnchorQ = [];

// ------------------------------------------------------------------ loop
let lastNow = performance.now(), frames = 0, fpsFrames = 0, fpsTimer = 0, advancing = false;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastNow) / 1000; lastNow = now;
  if (dt > 0.08) dt = 0.08;
  if (!advancing) {
    if (game.phase === 'play' && !game.paused && botMode) game.botStep();
    game.update(dt);
    drainEvents(true);
    tickVisual(dt, now / 1000);
  }
  if (renderer) renderer.render(scene, camera);
  frames++; api.frames = frames;
  fpsFrames++; fpsTimer += dt;
  if (fpsTimer >= 0.5) { api.fps = Math.round(fpsFrames / fpsTimer); fpsFrames = 0; fpsTimer = 0; }
}

// ------------------------------------------------------------------ test API
const api = window.__kaak = {
  ready: false, version: 'kaak-corniche-1', loadProgress: 0, glb: 'pending', frames: 0, fps: 0,
  errors: jsErrors,
  get game() { return game; },
  state() {
    const s = game.snapshot();
    s.glb = api.glb; s.frames = frames; s.fps = api.fps; s.ready = api.ready;
    s.calls = renderer ? renderer.info.render.calls : 0;
    s.tris = renderer ? renderer.info.render.triangles : 0;
    s.loadProgress = api.loadProgress;
    s.panel = panelOpen;
    s.visibleCustomers = custVis.size;
    s.visibleKaaks = kaakGroups.filter(k => k.g.visible).length;
    s.wrappedVisible = kaakGroups.filter(k => k.paper.visible).length;
    s.camera = camera.position.toArray().map(v => Math.round(v * 100) / 100);
    s.upVisual = { sign: !!(signGroup && signGroup.visible), sesame: !!(sesameProps && sesameProps.visible), helper: !!(helperGroup && helperGroup.visible), oven: !!(game.upgrades.oven) };
    s.viewport = [window.innerWidth, window.innerHeight];
    s.errors = jsErrors.slice();
    return s;
  },
  start() { startGame(); return game.phase; },
  advance(sec, bot) {
    advancing = true;
    const dt = 1 / 30;
    const n = Math.max(1, Math.round(sec * 30));
    try {
      for (let i = 0; i < n; i++) {
        if (bot !== false && game.phase === 'play' && !game.paused) game.botStep();
        game.update(dt);
        updateFlights(dt);
        drainEvents(false);
      }
    } finally { advancing = false; }
    tickVisual(0, performance.now() / 1000);
    if (renderer) renderer.render(scene, camera);
    return game.snapshot();
  },
  debugSpawn(order, immediate) { return game.debugSpawn(order, immediate !== false); },
  debugAddMoney(n) { game.money += n; return game.money; },
  bakeDown() { return game.bakeDown(); }, bakeUp() { return game.bakeUp(); },
  topping(id) { return game.applyTopping(id); }, wrap() { return game.wrapServe(); }, buy(id) { return game.buyUpgrade(id); },
  setBot(b) { botMode = !!b; },
  render() { drainEvents(false); tickVisual(0, performance.now() / 1000); if (renderer) renderer.render(scene, camera); },
  openUpgrades(v) { setPanel(v === undefined ? !panelOpen : !!v); },
};

// ------------------------------------------------------------------ boot
function setLoad(p, msg) {
  p = clamp(p, 0, 1);
  const bar = $('loadBar'), pct = $('loadPct');
  if (bar) bar.style.width = Math.round(p * 100) + '%';
  if (pct) pct.textContent = Math.round(p * 100) + '%';
  if (msg && $('loadMsg')) $('loadMsg').textContent = msg;
  api.loadProgress = Math.round(p * 100);
}

function loadKaakGLB() {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (!done) { done = true; resolve(v); } };
    try {
      const loader = new GLTFLoader();
      const urls = ['../kaak/kaak.glb', './kaak.glb'];
      const tryUrl = i => {
        if (i >= urls.length) { finish(null); return; }
        intervalGuard = setTimeout(() => { finish(null); }, 15000);
        try {
          loader.load(urls[i], g => { clearTimeout(intervalGuard); finish(g); },
            xhr => { if (xhr && xhr.total) setLoad(0.2 + 0.52 * clamp(xhr.loaded / xhr.total, 0, 1), 'عم نجيب مجسم الكعك…'); },
            () => { clearTimeout(intervalGuard); tryUrl(i + 1); });
        } catch (e) { clearTimeout(intervalGuard); tryUrl(i + 1); }
      };
      tryUrl(0);
    } catch (e) { finish(null); }
  });
}
let intervalGuard = 0;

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
    await withTimeout((document.fonts && document.fonts.load) ? Promise.all([document.fonts.load('900 40px Cairo'), document.fonts.load('700 24px Cairo')]) : Promise.resolve(), 2500, null);
    setLoad(0.2, 'عم نجيب مجسم الكعك…');
    const glb = params.get('noglb') === '1' ? null : await withTimeout(loadKaakGLB(), 16000, null);
    setLoad(0.74, 'عم نجهّز الكورنيش…');
    await nextTick();
    buildSky(); buildSea(); buildGround(); buildCart(); buildSaj();
    setLoad(0.84, 'عم نجهّز الصاج والكعك…');
    await nextTick();
    const hasGltf = buildKaakGroups(glb);
    api.glb = hasGltf ? 'gltf' : 'fallback';
    buildFx(); buildHelper();
    setLoad(0.92, 'عم نجيب الزباين…');
    await nextTick();
    bindUI();
    onResize();
    setLoad(0.97, 'آخر لمسة…');
    await nextTick();
    // apply any pre-set upgrade views (all false at start)
    for (const id of UPGRADE_IDS) if (game.upgrades[id]) applyUpgradeVisual(id, false);
    camIntro = 0;
    api.ready = true;
    setLoad(1, 'جاهز');
    $('loader').classList.add('hidden');
    $('menu').classList.remove('hidden');
    lastNow = performance.now();
    requestAnimationFrame(frame);
  } catch (e) {
    jsErrors.push('boot: ' + (e && e.message || e));
    // never stall: open the menu even if part of the build failed
    try { $('loader').classList.add('hidden'); $('menu').classList.remove('hidden'); api.ready = true; } catch (e2) {}
  }
}

boot();
