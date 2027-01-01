// ================================================================
//  عربي مان — Arabi Man · endless 3D runner (three.js r160)
// ================================================================
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

const LANES = [-2.7, 0, 2.7];
const GRAV = 30, JUMP_V = 12.4;
const BASE_SPEED = 13, MAX_SPEED = 30;
const LS_BEST = 'arabi-man-best-v1';
const LS_MUTE = 'arabi-man-mute-v1';

const G = {
  phase: 'loading', time: 0, dist: 0, cans: 0, combo: 0, comboT: 0, thirst: 100,
  speed: BASE_SPEED, maxSpeed: BASE_SPEED, lane: 1, x: 0, y: 0, vy: 0, onGround: true, landT: 0,
  invulnT: 0, stumbleT: 0, hitCount: 0, missed: 0,
  best: 0, bestCans: 0, timePlayed: 0,
  frames: 0, fps: 60, errors: [],
  spawnAcc: 0, spawnGap: 18, autoSpawn: true,
  runPhase: 0, shake: 0, camFov: 58, dustT: 0, menuSpawnT: 0.2,
  comboShown: 0, hudCans: -1, hudDist: -1, hudThirst: -1, hudLow: false
};
try {
  G.best = parseInt(localStorage.getItem(LS_BEST) || '0', 10) || 0;
  G.bestCans = parseInt(localStorage.getItem(LS_BEST + '-cans') || '0', 10) || 0;
} catch (e) {}
window.addEventListener('error', (e) => { G.errors.push(String(e.message || e)); });

async function loadFonts() {
  try {
    if (document.fonts && document.fonts.load) {
      await Promise.all([document.fonts.load('900 40px Cairo'), document.fonts.load('700 20px Cairo')]);
      if (document.fonts.ready) await document.fonts.ready;
    }
  } catch (e) {}
}

// ---------------------------------------------------------------- renderer + scene
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x2b3560, 42, 168);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 4.5, 9);

function makeSky() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0.00, '#060e2a');
  grd.addColorStop(0.26, '#132859');
  grd.addColorStop(0.42, '#3c5ea6');
  grd.addColorStop(0.492, '#f0803c');
  grd.addColorStop(0.515, '#ffb25c');
  grd.addColorStop(0.55, '#6a4630');
  grd.addColorStop(0.72, '#231a16');
  grd.addColorStop(1.00, '#0b0908');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);
  const sx = 512, sy = 250;
  const rg = g.createRadialGradient(sx, sy, 2, sx, sy, 130);
  rg.addColorStop(0, 'rgba(255,248,220,1)');
  rg.addColorStop(0.1, 'rgba(255,214,140,.95)');
  rg.addColorStop(0.38, 'rgba(255,130,60,.35)');
  rg.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(sx, sy, 130, 0, 7); g.fill();
  for (let i = 0; i < 26; i++) {
    const cx = (i * 167) % 1024, cy = 80 + ((i * 53) % 150), w = 60 + ((i * 91) % 130), h = 6 + ((i * 7) % 12);
    const cg = g.createRadialGradient(cx, cy, 0, cx, cy, w);
    cg.addColorStop(0, i % 3 ? 'rgba(255,185,138,.26)' : 'rgba(133,152,200,.22)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cg; g.beginPath(); g.ellipse(cx, cy, w, h, 0, 0, 7); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const skyTex = makeSky();
scene.background = skyTex;
scene.environment = skyTex;

const hemi = new THREE.HemisphereLight(0x8fb4ff, 0x4a3322, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffb070, 2.7);
sun.position.set(-15, 19, -25);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -14;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 75;
sun.shadow.bias = -0.0018;
scene.add(sun); scene.add(sun.target);
const rimLight = new THREE.DirectionalLight(0x5c8cff, 0.9);
rimLight.position.set(12, 10, 14);
scene.add(rimLight);

// ---------------------------------------------------------------- procedural textures
function glowTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.35, 'rgba(255,255,255,.55)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowTex = glowTexture();

function makeFacade(seed) {
  const w = 256, h = 512;
  const cm = document.createElement('canvas'); cm.width = w; cm.height = h;
  const ce = document.createElement('canvas'); ce.width = w; ce.height = h;
  const gm = cm.getContext('2d'), ge = ce.getContext('2d');
  const bases = ['#2a2f45', '#3a2f3f', '#232a3c', '#3d322e', '#26323f', '#33283a', '#2b3348'];
  const base = bases[seed % bases.length];
  gm.fillStyle = base; gm.fillRect(0, 0, w, h);
  const gr = gm.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(255,170,110,.12)'); gr.addColorStop(.45, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)');
  gm.fillStyle = gr; gm.fillRect(0, 0, w, h);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h);
  let s = seed * 9301 + 49297;
  const rng = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const cols = 5, rows = 13;
  for (let r = 0; r < rows; r++) {
    for (let cI = 0; cI < cols; cI++) {
      const x = 16 + cI * 46, y = 22 + r * 36;
      const lit = rng() < 0.4;
      const warm = rng() < 0.72;
      if (lit) {
        gm.fillStyle = warm ? '#ffd08a' : '#cfe2ff';
        gm.fillRect(x, y, 28, 20);
        ge.fillStyle = warm ? '#ffb45e' : '#8fb6ff';
        ge.fillRect(x, y, 28, 20);
        ge.fillStyle = 'rgba(0,0,0,.35)'; ge.fillRect(x + 13, y, 2, 20);
        gm.fillStyle = 'rgba(40,20,10,.45)'; gm.fillRect(x + 13, y, 2, 20);
      } else {
        gm.fillStyle = rng() < 0.5 ? '#0b1428' : '#101a30';
        gm.fillRect(x, y, 28, 20);
        gm.fillStyle = 'rgba(120,160,220,.12)'; gm.fillRect(x, y, 28, 7);
      }
    }
  }
  gm.fillStyle = 'rgba(10,12,20,.55)'; gm.fillRect(0, h - 26, w, 26);
  const map = new THREE.CanvasTexture(cm); map.colorSpace = THREE.SRGBColorSpace;
  const em = new THREE.CanvasTexture(ce); em.colorSpace = THREE.SRGBColorSpace;
  return { map, em };
}
const facades = [0, 1, 2, 3, 4].map((i) => makeFacade(i + 1));
const bMats = facades.map((f) => new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.em, emissive: 0xffffff, emissiveIntensity: 1.35, roughness: 0.86, metalness: 0.08 }));

function makeCanTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 256, 0);
  bg.addColorStop(0, '#0a3fd6'); bg.addColorStop(0.22, '#3b93ff'); bg.addColorStop(0.5, '#0d59f2'); bg.addColorStop(0.78, '#3183ff'); bg.addColorStop(1, '#0a3fd6');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#e6edf8'; g.fillRect(0, 0, 256, 16); g.fillRect(0, 240, 256, 16);
  g.fillStyle = 'rgba(255,255,255,.94)';
  g.beginPath(); g.moveTo(0, 126); g.bezierCurveTo(60, 70, 120, 176, 256, 92); g.lineTo(256, 138); g.bezierCurveTo(120, 210, 60, 108, 0, 164); g.closePath(); g.fill();
  g.fillStyle = '#e8102c'; g.beginPath(); g.arc(128, 108, 54, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 108, 43, 0, 7); g.fill();
  g.fillStyle = '#e8102c'; g.beginPath(); g.arc(128, 108, 35, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.font = '900 34px Cairo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('عربي', 128, 112);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeStripeTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ff7a1a'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#f5f7ff';
  for (let i = -1; i < 9; i++) { g.beginPath(); g.moveTo(i * 44, 64); g.lineTo(i * 44 + 24, 64); g.lineTo(i * 44 + 56, 0); g.lineTo(i * 44 + 32, 0); g.closePath(); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 52, 256, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeWoodTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#8a5a2b'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? '#9c6a34' : '#7a4d24'; g.fillRect(0, i * 32, 128, 30);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * 32 + 30, 128, 2);
  }
  g.strokeStyle = 'rgba(40,20,5,.5)'; g.lineWidth = 5; g.strokeRect(3, 3, 122, 122);
  g.beginPath(); g.moveTo(3, 3); g.lineTo(125, 125); g.moveTo(125, 3); g.lineTo(3, 125); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBusSide() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#f2efe6'); bg.addColorStop(0.45, '#e9e4d6'); bg.addColorStop(0.5, '#1f7bff'); bg.addColorStop(0.62, '#1458c8'); bg.addColorStop(1, '#0f3f96');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#0a1430';
  for (let i = 0; i < 5; i++) { g.beginPath(); g.roundRect(24 + i * 98, 34, 78, 74, 8); g.fill(); }
  g.fillStyle = 'rgba(130,190,255,.35)';
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(28 + i * 98, 100); g.lineTo(60 + i * 98, 40); g.lineTo(78 + i * 98, 40); g.lineTo(46 + i * 98, 100); g.closePath(); g.fill(); }
  g.fillStyle = '#ffffff'; g.font = '900 38px Cairo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('عربي مان', 256, 184);
  g.fillStyle = '#ffcb47'; g.fillRect(0, 210, 512, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeBusFront() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#1f7bff'; g.fillRect(0, 68, 128, 60);
  g.fillStyle = '#0a1430'; g.beginPath(); g.roundRect(14, 12, 100, 44, 8); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(24, 96, 9, 0, 7); g.fill(); g.beginPath(); g.arc(104, 96, 9, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const metalMat = new THREE.MeshStandardMaterial({ color: 0x2b3448, metalness: 0.85, roughness: 0.35 });
const barrierMat = new THREE.MeshStandardMaterial({ map: makeStripeTexture(), roughness: 0.55, metalness: 0.25, emissive: 0x552200, emissiveIntensity: 0.25 });
const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture(), roughness: 0.8, metalness: 0.05 });
const busSideMat = new THREE.MeshStandardMaterial({ map: makeBusSide(), roughness: 0.4, metalness: 0.35, emissive: 0x0a1f50, emissiveIntensity: 0.35 });
const busFrontMat = new THREE.MeshStandardMaterial({ map: makeBusFront(), roughness: 0.45, metalness: 0.3 });
const busRoofMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ee, roughness: 0.5, metalness: 0.3 });

// ---------------------------------------------------------------- world: road, buildings, lamps, palms
const roadMat = new THREE.MeshStandardMaterial({ color: 0x15171f, roughness: 0.4, metalness: 0.38 });
const road = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 440), roadMat);
road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -190); road.receiveShadow = true;
scene.add(road);

const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x3b3e4c, roughness: 0.82, metalness: 0.1 });
const curbMat = new THREE.MeshStandardMaterial({ color: 0xb9c0d0, roughness: 0.7, metalness: 0.15 });
for (const side of [-1, 1]) {
  const sw = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.34, 440), sidewalkMat);
  sw.position.set(side * 8.35, 0.0, -190); sw.receiveShadow = true; scene.add(sw);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 440), curbMat);
  curb.position.set(side * 6.34, 0.0, -190); scene.add(curb);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 440), new THREE.MeshStandardMaterial({ color: 0xf2f4ff, roughness: 0.5, emissive: 0x333344, emissiveIntensity: 0.4 }));
  edge.position.set(side * 5.85, 0.012, -190); scene.add(edge);
}

const dashGeo = new THREE.BoxGeometry(0.14, 0.02, 2.7);
const dashMat = new THREE.MeshStandardMaterial({ color: 0xf2f4ff, roughness: 0.5, emissive: 0x333344, emissiveIntensity: 0.4 });
const DASH_N = 36;
const dashes = new THREE.InstancedMesh(dashGeo, dashMat, DASH_N * 2);
{
  const m4 = new THREE.Matrix4(); let di = 0;
  for (const dx of [-1.35, 1.35]) for (let i = 0; i < DASH_N; i++) { m4.makeTranslation(dx, 0.013, -i * 7); dashes.setMatrixAt(di++, m4); }
  dashes.instanceMatrix.needsUpdate = true;
}
const dashGroup = new THREE.Group(); dashGroup.add(dashes); scene.add(dashGroup);

const buildings = [];
{
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  const BS = 18 * 27;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const w = rnd(7, 12), d = rnd(9, 15), h = rnd(8, 30);
      const mesh = new THREE.Mesh(bGeo, pick(bMats));
      mesh.scale.set(w, h, d);
      mesh.position.set(side * (8.4 + w / 2 + rnd(0, 1.4)), h / 2, -i * 27 - rnd(0, 6));
      scene.add(mesh);
      buildings.push({ m: mesh, span: BS });
    }
  }
}

const lampGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffc878, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc070, emissiveIntensity: 3.2, roughness: 0.4 });
const lamps = [];
{
  const LS = 12 * 26;
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 4.7, 8), metalMat); pole.position.y = 2.35; g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.1), metalMat); arm.position.set(-0.5, 4.62, 0); g.add(arm);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.3), bulbMat); bulb.position.set(-1.0, 4.55, 0); g.add(bulb);
    const glow = new THREE.Sprite(lampGlowMat); glow.scale.set(2.4, 2.4, 1); glow.position.set(-1.0, 4.4, 0); g.add(glow);
    g.position.set(side * 6.75, 0, -i * 26);
    if (side < 0) g.rotation.y = Math.PI;
    scene.add(g);
    lamps.push({ m: g, span: LS });
  }
}

const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.9 });
const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x1f7a3a, roughness: 0.7, side: THREE.DoubleSide });
const palms = [];
{
  const PS = 8 * 40;
  const leafGeo = new THREE.ConeGeometry(0.16, 2.4, 5);
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 3.6, 8), palmTrunkMat); tr.position.y = 1.8; tr.rotation.z = 0.06; g.add(tr);
    for (let k = 0; k < 7; k++) {
      const lf = new THREE.Mesh(leafGeo, palmLeafMat);
      const a = (k / 7) * Math.PI * 2;
      lf.position.set(Math.cos(a) * 0.9, 3.65 + Math.sin(k) * 0.12, Math.sin(a) * 0.9);
      lf.rotation.z = Math.cos(a) * 1.25; lf.rotation.x = Math.sin(a) * 1.25;
      g.add(lf);
    }
    g.position.set(side * 7.2, 0.15, -i * 40 - 14);
    scene.add(g);
    palms.push({ m: g, span: PS });
  }
}

// ---------------------------------------------------------------- robot
function emblemTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0b2f8a'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = '#e8102c'; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 40, 0, 7); g.fill();
  g.fillStyle = '#e8102c'; g.beginPath(); g.arc(64, 64, 32, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = '900 34px Cairo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ع', 64, 67);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildRobot() {
  const blue = new THREE.MeshStandardMaterial({ color: 0x1f6dff, metalness: 0.72, roughness: 0.26 });
  const blueD = new THREE.MeshStandardMaterial({ color: 0x0a2a80, metalness: 0.7, roughness: 0.32 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xe6ecf5, metalness: 0.95, roughness: 0.18 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.7, roughness: 0.35 });
  const red = new THREE.MeshStandardMaterial({ color: 0xff2b3a, metalness: 0.45, roughness: 0.32 });
  const visorM = new THREE.MeshStandardMaterial({ color: 0x050a18, metalness: 0.9, roughness: 0.08 });
  const eye = new THREE.MeshStandardMaterial({ color: 0x7df3ff, emissive: 0x66eaff, emissiveIntensity: 2.4, roughness: 0.3 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f7fc, metalness: 0.2, roughness: 0.5 });
  const emblemMat = new THREE.MeshStandardMaterial({ map: emblemTexture(), metalness: 0.3, roughness: 0.4 });

  const root = new THREE.Group();
  const rig = new THREE.Group();
  rig.scale.setScalar(0.94);
  rig.rotation.y = Math.PI;
  root.add(rig);

  const hips = new THREE.Group(); hips.position.y = 0.95; rig.add(hips);
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.18, 4, 12), dark);
  pelvis.rotation.z = Math.PI / 2; hips.add(pelvis);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.045, 8, 20), red);
  belt.rotation.x = Math.PI / 2; belt.position.y = 0.1; hips.add(belt);

  const torso = new THREE.Group(); torso.position.y = 0.14; hips.add(torso);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 0.3, 6, 16), blue);
  chest.position.y = 0.27; chest.scale.set(1.08, 0.86, 0.74); torso.add(chest);
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.135, 24), emblemMat);
  emblem.position.set(0, 0.34, 0.23); torso.add(emblem);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.09, 16), silver);
  collar.position.y = 0.53; torso.add(collar);

  function makeArm(sx) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.42, 0.5, 0); torso.add(sh);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), silver); sh.add(ball);
    const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.2, 4, 12), blue); up.position.y = -0.2; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.38; sh.add(el);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), silver); el.add(elbow);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.18, 4, 12), blueD); fore.position.y = -0.17; el.add(fore);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 14), red); cuff.position.y = -0.3; el.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), dark); hand.position.y = -0.37; el.add(hand);
    return { sh, el };
  }
  const armL = makeArm(-1), armR = makeArm(1);

  function makeLeg(sx) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.17, -0.02, 0); hips.add(hip);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), silver); hip.add(ball);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.23, 4, 12), blue); thigh.position.y = -0.225; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.45; hip.add(knee);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), silver); knee.add(cap);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 4, 12), dark); shin.position.y = -0.195; knee.add(shin);
    const ankle = new THREE.Group(); ankle.position.y = -0.39; knee.add(ankle);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.36), white); foot.position.set(0, -0.05, 0.05); ankle.add(foot);
    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.1), red); toe.position.set(0, -0.06, 0.2); ankle.add(toe);
    return { hip, knee, ankle };
  }
  const legL = makeLeg(-1), legR = makeLeg(1);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 12), dark); neck.position.y = 0.6; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.8; torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 18), blue); skull.scale.set(1, 1.02, 0.96); head.add(skull);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.12), visorM); visor.position.set(0, 0.02, 0.15); head.add(visor);
  for (const ex of [-0.075, 0.075]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.02), eye); e.position.set(ex, 0.025, 0.215); head.add(e);
  }
  for (const ex of [-0.215, 0.215]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16), silver); ear.rotation.z = Math.PI / 2; ear.position.set(ex, 0.01, 0); head.add(ear);
    const earIn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.075, 12), red); earIn.rotation.z = Math.PI / 2; earIn.position.set(ex * 1.08, 0.01, 0); head.add(earIn);
  }
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 8), silver); ant.position.set(0, 0.28, 0); head.add(ant);
  const antBall = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshStandardMaterial({ color: 0xff3344, emissive: 0xff2233, emissiveIntensity: 1.7, roughness: 0.4 }));
  antBall.position.set(0, 0.39, 0); head.add(antBall);

  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return {
    root, rig, hips, torso, head,
    hipL: legL.hip, kneeL: legL.knee, hipR: legR.hip, kneeR: legR.knee,
    armL: armL.sh, elL: armL.el, armR: armR.sh, elR: armR.el
  };
}
const robot = buildRobot();
scene.add(robot.root);

function poseRobot(dt) {
  const R = robot;
  const v = dt || 0.016;
  const sp = (G.phase === 'play' || G.phase === 'menu') ? G.speed : 0;
  const k = clamp((sp - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1);
  const s = Math.sin(G.runPhase);
  let hipL, hipR, kneeL, kneeR, shL, shR, elL, elR, lean, twist, bob;
  if (G.phase === 'over') {
    hipL = 0.15; hipR = -0.15; kneeL = 0.35; kneeR = 0.35; shL = 0.25; shR = 0.25; elL = 0.35; elR = 0.35; lean = -0.18; twist = 0; bob = 0;
  } else if (!G.onGround) {
    hipL = -0.8; kneeL = 1.15; hipR = 0.3; kneeR = 0.5; shL = -2.0; shR = -1.7; elL = 0.45; elR = 0.65; lean = 0.2; twist = 0; bob = 0;
  } else {
    hipL = s * 0.95; hipR = -s * 0.95;
    kneeL = Math.max(0, Math.sin(G.runPhase + 0.85)) * 1.35 + 0.12;
    kneeR = Math.max(0, Math.sin(G.runPhase + 0.85 + Math.PI)) * 1.35 + 0.12;
    shL = -s * 0.85; shR = s * 0.85;
    elL = 0.78 + 0.35 * Math.sin(G.runPhase + Math.PI);
    elR = 0.78 + 0.35 * Math.sin(G.runPhase);
    lean = 0.16 + k * 0.16;
    twist = s * 0.1;
    bob = Math.abs(Math.cos(G.runPhase)) * (0.045 + k * 0.03);
  }
  R.hipL.rotation.x = damp(R.hipL.rotation.x, hipL, 18, v);
  R.hipR.rotation.x = damp(R.hipR.rotation.x, hipR, 18, v);
  R.kneeL.rotation.x = damp(R.kneeL.rotation.x, kneeL, 18, v);
  R.kneeR.rotation.x = damp(R.kneeR.rotation.x, kneeR, 18, v);
  R.armL.rotation.x = damp(R.armL.rotation.x, shL, 18, v);
  R.armR.rotation.x = damp(R.armR.rotation.x, shR, 18, v);
  R.elL.rotation.x = damp(R.elL.rotation.x, elL, 18, v);
  R.elR.rotation.x = damp(R.elR.rotation.x, elR, 18, v);
  R.torso.rotation.x = damp(R.torso.rotation.x, lean, 10, v);
  R.torso.rotation.y = damp(R.torso.rotation.y, twist, 12, v);
  R.rig.position.y = damp(R.rig.position.y, G.y + bob - clamp(G.landT, 0, 0.2) * 0.4, 22, v);
  const st = G.stumbleT > 0 ? Math.sin(G.stumbleT * 34) * 0.22 : 0;
  R.rig.rotation.z = damp(R.rig.rotation.z, st, 20, v);
  R.root.visible = G.invulnT <= 0 || (Math.floor(G.invulnT * 16) % 2 === 0);
}

// ---------------------------------------------------------------- entity pools
const OBST = {
  barrier: { w: 2.5, len: 0.55, h: 0.85 },
  crate: { w: 1.3, len: 1.3, h: 1.15 },
  cone: { w: 0.7, len: 0.7, h: 0.55 },
  bus: { w: 2.5, len: 8.0, h: 2.6 }
};
const canSideMat = new THREE.MeshStandardMaterial({ map: makeCanTexture(), metalness: 0.85, roughness: 0.22 });
const canSideMat2 = new THREE.MeshStandardMaterial({ map: canSideMat.map, metalness: 0.85, roughness: 0.22, emissive: 0x2a6cff, emissiveIntensity: 0.16 });
const canTopMat = new THREE.MeshStandardMaterial({ color: 0xdfe7f2, metalness: 0.95, roughness: 0.2 });
const canGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0x5fb4ff, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false });
const coneMat = new THREE.MeshStandardMaterial({ map: makeStripeTexture(), roughness: 0.6, metalness: 0.1, emissive: 0x662200, emissiveIntensity: 0.2 });
const canGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.72, 20, 1, false);

function createMesh(type) {
  if (type === 'can') {
    const g = new THREE.Group();
    const body = new THREE.Mesh(canGeo, [canSideMat2, canTopMat, canTopMat]);
    body.castShadow = true; g.add(body);
    const glow = new THREE.Sprite(canGlowMat); glow.scale.set(1.45, 1.45, 1); g.add(glow);
    return g;
  }
  if (type === 'barrier') {
    const g = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.14), barrierMat); board.position.y = 0.62; board.castShadow = true; g.add(board);
    for (const sx of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.46), metalMat); leg.position.set(sx, 0.31, 0); leg.castShadow = true; g.add(leg);
    }
    return g;
  }
  if (type === 'crate') {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 1.25), woodMat); box.position.y = 0.575; box.castShadow = true; g.add(box);
    return g;
  }
  if (type === 'cone') {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), new THREE.MeshStandardMaterial({ color: 0x22252e, roughness: 0.7 })); base.position.y = 0.03; g.add(base);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.55, 14), coneMat); cone.position.y = 0.33; cone.castShadow = true; g.add(cone);
    return g;
  }
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.45, 7.8), [busSideMat, busSideMat, busRoofMat, metalMat, busFrontMat, busFrontMat]);
  body.position.y = 1.78; body.castShadow = true; g.add(body);
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.3, 14);
  for (const sx of [-1.2, 1.2]) for (const sz of [-2.4, 2.4]) {
    const wh = new THREE.Mesh(wheelGeo, metalMat); wh.rotation.z = Math.PI / 2; wh.position.set(sx, 0.48, sz); g.add(wh);
  }
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.2, 2.4), busRoofMat); ac.position.y = 3.1; g.add(ac);
  return g;
}

const pool = { can: [], barrier: [], crate: [], cone: [], bus: [] };
const active = [];

function takeEntity(type) {
  let mesh = pool[type].pop();
  if (!mesh) { mesh = createMesh(type); scene.add(mesh); }
  mesh.visible = true;
  const spec = OBST[type] || { w: 0.7, len: 0.7, h: 0.8 };
  return { type, mesh, x: 0, y: 0, z: 0, phase: 0, w: spec.w, len: spec.len, h: spec.h };
}
function releaseEntity(e) {
  e.mesh.visible = false;
  pool[e.type].push(e.mesh);
}
function clearActive() {
  for (const e of active) releaseEntity(e);
  active.length = 0;
}

function spawnCan(x, y, z) {
  if (active.length > 140) return null;
  const e = takeEntity('can');
  e.x = x; e.y = y; e.z = z; e.phase = Math.random() * 6.283;
  e.mesh.position.set(x, y, z);
  e.mesh.rotation.y = Math.random() * 6.283;
  active.push(e);
  return e;
}
function spawnCanLine(lane, z, n) {
  for (let i = 0; i < n; i++) spawnCan(LANES[lane], 1.05, z - i * 1.75);
}
function spawnCanArc(lane, z, n) {
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1;
    spawnCan(LANES[lane], 1.05 + (1 - t * t) * 1.55, z + 4.6 - i * 2.3);
  }
}
function spawnObstacle(type, lane, z) {
  const e = takeEntity(type);
  e.x = LANES[lane]; e.z = z;
  e.mesh.position.set(e.x, 0, z);
  active.push(e);
  return e;
}
function spawnZigzag(z) {
  let ln = pick([0, 2]);
  for (let i = 0; i < 6; i++) {
    spawnCan(LANES[ln], 1.05, z - i * 3.1);
    ln = clamp(ln + (ln === 0 ? 1 : -1), 0, 2);
  }
}

function spawnPattern() {
  const d = clamp(G.dist / 1200, 0, 1);
  const r = Math.random();
  const Z = -95;
  if (r < 0.32) {
    spawnCanLine(pick([0, 1, 2]), Z, 4 + ((Math.random() * 3) | 0));
  } else if (r < 0.5) {
    const ln = pick([0, 1, 2]);
    spawnObstacle('barrier', ln, Z);
    spawnCanArc(ln, Z, 5);
  } else if (r < 0.64) {
    const ln = pick([0, 1, 2]);
    spawnObstacle('crate', ln, Z);
    spawnCanLine((ln + 1) % 3, Z, 4);
  } else if (r < 0.8 && d > 0.04) {
    const ln = pick([0, 1, 2]);
    spawnObstacle('bus', ln, Z);
    spawnCanLine((ln + 1) % 3, Z - 2, 4);
    spawnCanLine((ln + 2) % 3, Z - 2, 4);
  } else if (r < 0.9) {
    const ln = pick([0, 1, 2]);
    spawnObstacle('cone', ln, Z);
    spawnCanLine(ln, Z + 2.5, 4);
  } else {
    spawnZigzag(Z);
  }
}

// ---------------------------------------------------------------- particles
const dustPool = [], sparkPool = [];
function initParticles() {
  for (let i = 0; i < 26; i++) {
    const m = new THREE.SpriteMaterial({ map: glowTex, color: 0xbfae9a, transparent: true, opacity: 0, depthWrite: false });
    const s = new THREE.Sprite(m); s.visible = false; scene.add(s);
    dustPool.push({ s, life: 0, max: 0.34, vx: 0, vy: 0, vz: 0, s0: 0.3, s1: 1.0, op: 0.22 });
  }
  for (let i = 0; i < 44; i++) {
    const m = new THREE.SpriteMaterial({ map: glowTex, color: 0xffd76a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const s = new THREE.Sprite(m); s.visible = false; scene.add(s);
    sparkPool.push({ s, life: 0, max: 0.45, vx: 0, vy: 0, vz: 0, s0: 0.3, s1: 0.05, op: 0.95, g: 5 });
  }
}
function emitDust() {
  for (const p of dustPool) {
    if (p.life > 0) continue;
    p.life = p.max = rnd(0.24, 0.36);
    p.vx = rnd(-0.5, 0.5); p.vy = rnd(0.4, 1.0); p.vz = rnd(0, 0.6);
    p.s0 = rnd(0.28, 0.42); p.s1 = rnd(0.85, 1.2); p.op = 0.2;
    p.s.position.set(G.x + rnd(-0.22, 0.22), 0.07, -0.2);
    p.s.scale.setScalar(p.s0);
    p.s.material.opacity = p.op;
    p.s.visible = true;
    return;
  }
}
function emitDustBurst() {
  for (let i = 0; i < 3; i++) emitDust();
}
function emitSparks(x, y, z, n, cA, cB) {
  for (let i = 0; i < n; i++) {
    let slot = null;
    for (const q of sparkPool) if (q.life <= 0) { slot = q; break; }
    if (!slot) return;
    slot.life = slot.max = rnd(0.28, 0.5);
    const a = Math.random() * 6.283, spd = rnd(1.4, 4.2);
    slot.vx = Math.cos(a) * spd * 0.6; slot.vy = rnd(0.8, 3.2); slot.vz = Math.sin(a) * spd * 0.5;
    slot.s.position.set(x, y, z); slot.s.scale.setScalar(0.34); slot.s.material.opacity = 0.95;
    slot.s.material.color.setHex(Math.random() < 0.5 ? cA : cB);
    slot.s.visible = true;
  }
}
function updateParticles(dt, sp) {
  const drift = sp || 0;
  for (const p of dustPool) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.s.visible = false; continue; }
    p.s.position.x += p.vx * dt;
    p.s.position.y += p.vy * dt;
    p.s.position.z += (drift * 0.6 + p.vz) * dt;
    const t = 1 - p.life / p.max;
    p.s.scale.setScalar(lerp(p.s0, p.s1, t));
    p.s.material.opacity = p.op * (1 - t);
  }
  for (const p of sparkPool) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.s.visible = false; continue; }
    p.vy -= p.g * dt;
    p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += (p.vz + drift * 0.5) * dt;
    const t = p.life / p.max;
    p.s.material.opacity = 0.95 * t;
    p.s.scale.setScalar(lerp(p.s1, p.s0, t));
  }
}

// ---------------------------------------------------------------- sound
class Sfx {
  constructor() {
    this.ctx = null; this.master = null; this.mus = null; this.sfxg = null;
    this.muted = false; this.timer = null; this.step = 0; this.nextT = 0; this.bpm = 138; this.noise = null;
    try { this.muted = localStorage.getItem(LS_MUTE) === '1'; } catch (e) {}
  }
  init() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.55; this.master.connect(this.ctx.destination);
      this.mus = this.ctx.createGain(); this.mus.gain.value = 0.4; this.mus.connect(this.master);
      this.sfxg = this.ctx.createGain(); this.sfxg.gain.value = 0.8; this.sfxg.connect(this.master);
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
    } catch (e) { this.ctx = null; }
    return this.ctx;
  }
  resume() { const c = this.init(); if (c && c.state === 'suspended') c.resume().catch(() => {}); }
  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem(LS_MUTE, m ? '1' : '0'); } catch (e) {}
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }
  startMusic() {
    const c = this.resume();
    if (!c || this.timer) return;
    this.step = 0; this.nextT = c.currentTime + 0.08;
    this.timer = setInterval(() => this.sched(), 30);
  }
  stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  sched() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const spb = 60 / this.bpm / 4;
    while (this.nextT < c.currentTime + 0.15) {
      try { this.playStep(this.step, this.nextT); } catch (e) {}
      this.step = (this.step + 1) % 32;
      this.nextT += spb;
    }
  }
  playStep(s, t) {
    if (s % 4 === 0) this.kick(t, 1);
    if (s % 16 === 14) this.kick(t, 0.65);
    if (s % 8 === 4) this.snare(t);
    this.hat(t, s % 2 === 0 ? (s % 4 === 2 ? 0.2 : 0.08) : 0.045);
    const bassSeq = [0, 0, 7, 0, 3, 3, 7, 0, 5, 5, 12, 5, 3, 3, -2, 3];
    const bs = bassSeq[s % 16];
    this.bass(t, 55 * Math.pow(2, bs / 12), 0.2);
    if (s % 2 === 0) {
      const arp = [0, 7, 12, 15, 12, 7, 10, 7];
      const note = arp[((s / 2) | 0) % 8];
      this.lead(t, 220 * Math.pow(2, note / 12), 0.085);
    }
  }
  kick(t, v) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.85 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + 0.24);
  }
  snare(t) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.9;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    s.connect(f); f.connect(g); g.connect(this.mus); s.start(t); s.stop(t + 0.15);
  }
  hat(t, v) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7600;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    s.connect(f); f.connect(g); g.connect(this.mus); s.start(t); s.stop(t + 0.05);
  }
  bass(t, f0, d) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), fl = this.ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = f0;
    fl.type = 'lowpass'; fl.frequency.value = 420; fl.Q.value = 4;
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + d * 1.3);
    o.connect(fl); fl.connect(g); g.connect(this.mus); o.start(t); o.stop(t + d * 1.4);
  }
  lead(t, f0, d) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), fl = this.ctx.createBiquadFilter();
    o.type = 'square'; o.frequency.value = f0;
    fl.type = 'lowpass'; fl.frequency.value = 2300;
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.075, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(fl); fl.connect(g); g.connect(this.mus); o.start(t); o.stop(t + d + 0.02);
  }
  blip(f, d, v, type, t0) {
    const c = this.ctx; if (!c) return;
    const t = t0 !== undefined ? t0 : c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(this.sfxg); o.start(t); o.stop(t + d + 0.02);
  }
  jump() { try { this.resume(); const c = this.ctx; if (!c) return; const t = c.currentTime; const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(740, t + 0.16); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); g.connect(this.sfxg); o.start(t); o.stop(t + 0.22); } catch (e) {} }
  collect(combo) { try { this.resume(); const c = this.ctx; if (!c) return; const t = c.currentTime; const f = 620 * Math.pow(1.0595, Math.min(combo, 12)); this.blip(f, 0.09, 0.2, 'triangle', t); this.blip(f * 1.5, 0.11, 0.16, 'triangle', t + 0.055); } catch (e) {} }
  hit() { try { this.resume(); const c = this.ctx; if (!c) return; const t = c.currentTime; const s = c.createBufferSource(); s.buffer = this.noise; const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 500; const g = c.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); s.connect(fl); fl.connect(g); g.connect(this.sfxg); s.start(t); s.stop(t + 0.24); this.blip(90, 0.2, 0.5, 'sine', t); } catch (e) {} }
  gameOver() { try { this.resume(); const c = this.ctx; if (!c) return; const t = c.currentTime; [392, 330, 262, 196].forEach((f, i) => this.blip(f, 0.2, 0.25, 'sawtooth', t + i * 0.17)); if (this.mus) this.mus.gain.value = 0.14; } catch (e) {} }
  backToMenuVol() { if (this.mus) this.mus.gain.value = 0.4; }
}
const sound = new Sfx();

// ---------------------------------------------------------------- UI helpers
const ui = {
  hud: $('hud'), controls: $('controls'), menu: $('menu'), over: $('over'), paused: $('paused'), loader: $('loader'),
  hCans: $('hCans'), hDist: $('hDist'), hThirst: $('hThirst'), thirstWrap: $('thirstWrap'), combo: $('combo'), hCombo: $('hCombo'),
  popups: $('popups'), flash: $('flash')
};
function addPopup(text, big) {
  try {
    while (ui.popups.children.length >= 2) ui.popups.removeChild(ui.popups.firstChild);
    const d = document.createElement('div');
    d.className = 'pop';
    d.textContent = text;
    if (big) d.style.fontSize = '30px';
    d.style.left = '50%';
    d.style.top = (58 + Math.random() * 5) + '%';
    ui.popups.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 760);
  } catch (e) {}
}
let flashT = null;
function flashHit() {
  try {
    ui.flash.classList.add('on');
    clearTimeout(flashT);
    flashT = setTimeout(() => ui.flash.classList.remove('on'), 150);
  } catch (e) {}
}
function updateHud(force) {
  if (force || G.hudCans !== G.cans) { G.hudCans = G.cans; ui.hCans.textContent = String(G.cans); }
  const d = Math.floor(G.dist);
  if (force || G.hudDist !== d) { G.hudDist = d; ui.hDist.textContent = d + ' م'; }
  const th = Math.round(G.thirst);
  if (force || G.hudThirst !== th) { G.hudThirst = th; ui.hThirst.style.width = clamp(th, 0, 100) + '%'; }
  const low = G.thirst < 25;
  if (force || low !== G.hudLow) { G.hudLow = low; ui.thirstWrap.classList.toggle('low', low); }
  if (G.combo >= 2) {
    ui.combo.classList.remove('hidden');
    const shown = G.combo > 99 ? '99+' : String(G.combo);
    if (G.comboShown !== G.combo) { G.comboShown = G.combo; ui.hCombo.textContent = shown; }
  } else if (G.comboShown !== 0) {
    G.comboShown = 0; ui.combo.classList.add('hidden');
  }
}

// ---------------------------------------------------------------- game logic
function scrollWorld(dz) {
  dashGroup.position.z = (dashGroup.position.z + dz) % 7;
  for (const b of buildings) {
    b.m.position.z += dz;
    if (b.m.position.z > 46) b.m.position.z -= b.span;
  }
  for (const l of lamps) {
    l.m.position.z += dz;
    if (l.m.position.z > 30) l.m.position.z -= l.span;
  }
  for (const p of palms) {
    p.m.position.z += dz;
    if (p.m.position.z > 30) p.m.position.z -= p.span;
  }
}

function moveEntities(dt, sp) {
  for (let i = active.length - 1; i >= 0; i--) {
    const e = active[i];
    e.z += sp * dt;
    if (e.type === 'can') {
      e.mesh.rotation.y += dt * 3.4;
      e.mesh.position.set(e.x, e.y + Math.sin(G.time * 4 + e.phase) * 0.08, e.z);
    } else {
      e.mesh.position.z = e.z;
    }
    const limit = e.type === 'can' ? 5.2 : (e.len / 2 + 5.6);
    if (e.z > limit) {
      if (e.type === 'can') G.missed++;
      releaseEntity(e);
      active.splice(i, 1);
    }
  }
}

function collectCan(idx) {
  const e = active[idx];
  releaseEntity(e);
  active[idx] = active[active.length - 1];
  active.pop();
  G.cans++;
  G.combo++;
  G.comboT = 2.4;
  G.thirst = Math.min(100, G.thirst + 4.5 + Math.min(G.combo, 6) * 0.7);
  G.shake = Math.max(G.shake, 0.16);
  emitSparks(e.x, e.y, e.z, 7, 0xffd44a, 0x6fd0ff);
  sound.collect(G.combo);
  if (G.combo <= 1 || G.combo % 5 === 0) addPopup(G.combo >= 5 ? '×' + G.combo : '+1', G.combo >= 5);
  updateHud();
}

function hitObstacle() {
  G.invulnT = 1.35; G.stumbleT = 0.6; G.hitCount++;
  G.combo = 0; G.comboT = 0;
  G.thirst = Math.max(0, G.thirst - 16);
  G.speed = Math.max(10, G.speed * 0.72);
  G.shake = 1.2;
  emitSparks(G.x, 1.0, 0.6, 10, 0xff7043, 0xffffff);
  sound.hit();
  flashHit();
  addPopup('آخ!', true);
  updateHud(true);
  if (G.thirst <= 0) gameOver();
}

function collide(sp, dt) {
  const px = G.x, py = G.y;
  for (let i = active.length - 1; i >= 0; i--) {
    const e = active[i];
    if (e.type === 'can') {
      if (Math.abs(e.z) < 0.95 && Math.abs(e.x - px) < 0.9 && Math.abs((py + 1.05) - e.y) < 1.2) collectCan(i);
    } else {
      const hz = e.len / 2 + 0.34 + sp * dt * 0.5;
      const hx = e.w / 2 + 0.34;
      if (G.invulnT <= 0 && Math.abs(e.z) < hz && Math.abs(e.x - px) < hx && py < e.h - 0.12) {
        hitObstacle();
      }
    }
  }
}

function step(dt) {
  G.time += dt;
  if (G.phase === 'loading' || G.phase === 'paused') return;

  if (G.phase === 'menu') {
    G.speed = 9;
    scrollWorld(9 * dt);
    moveEntities(dt, 9);
    G.menuSpawnT -= dt;
    if (G.menuSpawnT <= 0) { G.menuSpawnT = 1.15; spawnCanLine(pick([0, 1, 2]), -70, 4); }
    G.runPhase += dt * (4.2 + 9 * 0.28);
    G.x = damp(G.x, 0, 5, dt);
    G.dustT -= dt;
    if (G.dustT <= 0) { G.dustT = 0.1; emitDust(); }
    updateParticles(dt, 9);
    return;
  }

  if (G.phase === 'over') { updateParticles(dt, 0); return; }

  const maxNow = BASE_SPEED + Math.min(MAX_SPEED - BASE_SPEED, G.dist * 0.0115);
  G.speed = Math.min(maxNow, G.speed + dt * 0.3);
  const sp = G.speed;
  if (sp > G.maxSpeed) G.maxSpeed = sp;
  G.dist += sp * dt;
  G.timePlayed += dt;

  G.thirst -= (5.5 + (sp - BASE_SPEED) * 0.16) * dt;
  if (G.thirst <= 0) { G.thirst = 0; gameOver(); return; }

  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  if (G.invulnT > 0) G.invulnT -= dt;
  if (G.stumbleT > 0) G.stumbleT -= dt;
  if (G.landT > 0) G.landT -= dt;

  G.x = damp(G.x, LANES[G.lane], 15, dt);
  if (!G.onGround) {
    G.vy -= GRAV * dt;
    G.y += G.vy * dt;
    if (G.y <= 0) { G.y = 0; G.vy = 0; G.onGround = true; G.landT = 0.16; emitDustBurst(); }
  }

  G.runPhase += dt * (4.2 + sp * 0.28) / (G.onGround ? 1 : 2.5);
  G.dustT -= dt;
  if (G.onGround && G.dustT <= 0) { G.dustT = 0.075; emitDust(); }

  if (G.autoSpawn) {
    G.spawnAcc += sp * dt;
    let guard = 0;
    while (G.spawnAcc >= G.spawnGap && guard++ < 4) {
      G.spawnAcc -= G.spawnGap;
      spawnPattern();
      G.spawnGap = 9 + sp * 0.52 + rnd(0, 4.5);
    }
  }

  scrollWorld(sp * dt);
  moveEntities(dt, sp);
  collide(sp, dt);
  updateParticles(dt, sp);
  updateHud();
}

function render(dt) {
  const k = clamp((G.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1);
  const fovT = G.phase === 'menu' ? 48 : 58 + k * 16;
  G.camFov = damp(G.camFov, fovT, 4, dt);
  if (Math.abs(camera.fov - G.camFov) > 0.02) { camera.fov = G.camFov; camera.updateProjectionMatrix(); }
  G.shake = Math.max(0, G.shake - dt * 2.6);
  const shx = Math.sin(G.time * 61) * G.shake * 0.22;
  const shy = Math.cos(G.time * 71) * G.shake * 0.18;
  if (G.phase === 'menu' || G.phase === 'loading') {
    camera.position.set(Math.sin(G.time * 0.3) * 1.6, 3.5, 8.8);
    camera.lookAt(0, 1.35, -6);
  } else {
    camera.position.set(G.x * 0.6 + shx, 4.5 + G.y * 0.24 + shy, 9.1 - k * 0.5);
    camera.lookAt(G.x * 0.55, 1.5 + G.y * 0.32, -5.2);
  }
  camera.rotateZ(clamp((LANES[G.lane] - G.x) * 0.032, -0.09, 0.09));

  robot.root.position.set(G.x, 0, 0);
  poseRobot(dt);

  sun.position.set(G.x - 15, 19, -25);
  sun.target.position.set(G.x, 0, -10);
  sun.target.updateMatrixWorld();

  renderer.render(scene, camera);
}

function startGame() {
  sound.resume();
  sound.backToMenuVol();
  clearActive();
  G.phase = 'play';
  G.dist = 0; G.cans = 0; G.combo = 0; G.comboT = 0; G.thirst = 100;
  G.speed = BASE_SPEED; G.maxSpeed = BASE_SPEED; G.lane = 1; G.x = 0; G.y = 0; G.vy = 0; G.onGround = true; G.landT = 0;
  G.invulnT = 0; G.stumbleT = 0; G.hitCount = 0; G.shake = 0;
  G.spawnAcc = 0; G.spawnGap = 20; G.timePlayed = 0; G.autoSpawn = true;
  spawnCanLine(1, -24, 4);
  spawnCanLine(0, -48, 4);
  spawnObstacle('barrier', 2, -72);
  spawnCanArc(2, -72, 5);
  ui.menu.classList.add('hidden');
  ui.over.classList.add('hidden');
  ui.paused.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.controls.classList.remove('hidden');
  document.body.classList.add('playing');
  updateHud(true);
  sound.startMusic();
}

function gameOver() {
  if (G.phase === 'over') return;
  G.phase = 'over';
  const dist = Math.floor(G.dist);
  if (dist > G.best) { G.best = dist; try { localStorage.setItem(LS_BEST, String(G.best)); } catch (e) {} }
  if (G.cans > G.bestCans) { G.bestCans = G.cans; try { localStorage.setItem(LS_BEST + '-cans', String(G.bestCans)); } catch (e) {} }
  sound.gameOver();
  $('overTitle').textContent = 'عطشت!';
  $('overSub').textContent = 'خلصت الطاقة وجوعت للعلب… جرّب مرة تانية';
  $('oCans').textContent = String(G.cans);
  $('oDist').textContent = dist + ' م';
  $('oBest').textContent = G.best + ' م';
  ui.over.classList.remove('hidden');
  ui.controls.classList.add('hidden');
  document.body.classList.remove('playing');
  updateHud(true);
}

function togglePause() {
  if (G.phase === 'play') {
    G.phase = 'paused';
    ui.paused.classList.remove('hidden');
    ui.controls.classList.add('hidden');
  } else if (G.phase === 'paused') {
    G.phase = 'play';
    ui.paused.classList.add('hidden');
    ui.controls.classList.remove('hidden');
  }
}
function toggleMute() {
  sound.setMuted(!sound.muted);
  $('bMute').classList.toggle('off', sound.muted);
  $('bMute').textContent = sound.muted ? 'صامت' : 'صوت';
}

// ---------------------------------------------------------------- actions
function shiftLane(dir) {
  if (G.phase !== 'play') return;
  G.lane = clamp(G.lane + dir, 0, 2);
}
function doJump() {
  if (G.phase !== 'play') return;
  if (!G.onGround) return;
  G.vy = JUMP_V;
  G.y = 0.001;
  G.onGround = false;
  sound.jump();
  emitDustBurst();
}

// ---------------------------------------------------------------- input
$('bStart').addEventListener('click', () => startGame());
$('bAgain').addEventListener('click', () => startGame());
$('bResume').addEventListener('click', () => togglePause());
$('bPause').addEventListener('click', () => togglePause());
$('bMute').addEventListener('click', () => toggleMute());

function bindPointer(id, fn) {
  const el = $(id);
  el.addEventListener('pointerdown', (ev) => { ev.preventDefault(); fn(); });
  el.addEventListener('contextmenu', (ev) => ev.preventDefault());
}
bindPointer('bLeft', () => shiftLane(-1));
bindPointer('bRight', () => shiftLane(1));
bindPointer('bJump', () => doJump());

window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') { if (G.phase === 'play') shiftLane(-1); }
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') { if (G.phase === 'play') shiftLane(1); }
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') {
    e.preventDefault();
    if (e.repeat) return;
    if (G.phase === 'play') doJump();
    else if (G.phase === 'menu') startGame();
  }
  else if (k === 'p' || k === 'P' || k === 'Escape') { if (!e.repeat) togglePause(); }
  else if (k === 'm' || k === 'M') { if (!e.repeat) toggleMute(); }
});

let touchStart = null;
canvas.addEventListener('pointerdown', (e) => {
  if (G.phase !== 'play') return;
  touchStart = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
});
canvas.addEventListener('pointermove', (e) => {
  if (!touchStart || G.phase !== 'play') return;
  const dx = e.clientX - touchStart.x, dy = e.clientY - touchStart.y;
  if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy)) {
    shiftLane(dx > 0 ? 1 : -1);
    touchStart = null;
  } else if (dy < -34 && Math.abs(dy) > Math.abs(dx)) {
    doJump();
    touchStart = null;
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (touchStart && G.phase === 'play') {
    const el = performance.now() - touchStart.t;
    const dx = e.clientX - touchStart.x, dy = e.clientY - touchStart.y;
    if (el < 260 && Math.abs(dx) < 18 && Math.abs(dy) < 18) doJump();
  }
  touchStart = null;
});
canvas.addEventListener('pointercancel', () => { touchStart = null; });

document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.phase === 'play') togglePause();
});

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 150));

// ---------------------------------------------------------------- bot (tests + demo)
function botThink() {
  const sp = G.speed;
  const cur = G.lane;
  const obst = [Infinity, Infinity, Infinity];
  const obstLow = [null, null, null];
  let bestCan = null, bestCanLane = -1, bestCanDz = 999;
  for (const e of active) {
    if (e.z > 0.5) continue;
    const dz = -e.z;
    const ln = Math.abs(e.x) < 1.35 ? 1 : (e.x > 0 ? 2 : 0);
    if (e.type === 'can') {
      if (dz < bestCanDz && dz < 34) { bestCanDz = dz; bestCan = e; bestCanLane = ln; }
    } else {
      const d = dz - e.len / 2;
      if (d < obst[ln]) { obst[ln] = d; obstLow[ln] = e; }
    }
  }
  const o = obstLow[cur];
  if (o && o.h > 1.3 && obst[cur] < sp * 0.55 + 3) {
    const opts = [cur - 1, cur + 1].filter((l) => l >= 0 && l <= 2);
    opts.sort((a, b) => obst[b] - obst[a]);
    if (opts.length && obst[opts[0]] > obst[cur] + 1) { G.lane = opts[0]; return; }
  }
  if (o && o.h <= 1.3 && G.onGround) {
    const clear = obst[cur];
    if (clear > sp * 0.09 && clear < sp * 0.34) { doJump(); return; }
  }
  if (bestCan && bestCanLane !== cur && Math.abs(bestCan.z) < 24) {
    const stepDir = bestCanLane > cur ? 1 : -1;
    const nxt = cur + stepDir;
    if (obst[nxt] > sp * 0.9 + 4) { G.lane = nxt; return; }
  }
}

// ---------------------------------------------------------------- boot
await loadFonts();
initParticles();

let frozen = false;
const API = {
  ready: false,
  fps: 60,
  start: () => startGame(),
  freeze: (v) => { frozen = !!v; last = performance.now(); },
  state: () => ({
    ready: API.ready, phase: G.phase, cans: G.cans, distance: Math.round(G.dist), thirst: Math.round(G.thirst * 10) / 10,
    speed: Math.round(G.speed * 100) / 100, maxSpeed: Math.round(G.maxSpeed * 100) / 100, lane: G.lane,
    x: Math.round(G.x * 100) / 100, y: Math.round(G.y * 100) / 100,
    onGround: G.onGround, combo: G.combo, hitCount: G.hitCount, best: G.best,
    frames: G.frames, fps: Math.round(G.fps), calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
    errors: G.errors.slice(0, 8), active: active.length
  }),
  advance(sec, bot) {
    const dt = 1 / 60;
    const n = Math.max(1, Math.round(sec / dt));
    for (let i = 0; i < n; i++) {
      if (bot && G.phase === 'play') botThink();
      step(dt);
    }
    poseRobot(1 / 60); poseRobot(1 / 60);
    render(1 / 60);
    return API.state();
  },
  jump: () => doJump(),
  lane: (d) => shiftLane(d),
  setThirst: (v) => { G.thirst = v; updateHud(true); },
  autoSpawn: (v) => { G.autoSpawn = !!v; },
  debugClear: () => { clearActive(); G.autoSpawn = false; },
  debugSpawn: (type, opts) => {
    opts = opts || {};
    const lane = opts.lane !== undefined ? opts.lane : G.lane;
    const z = opts.z !== undefined ? opts.z : -14;
    if (type === 'can') return spawnCan(opts.x !== undefined ? opts.x : LANES[lane], opts.y !== undefined ? opts.y : 1.05, z);
    return spawnObstacle(type, lane, z);
  }
};
window.__arabi = API;

step(0);
render(0.016);
try {
  const mBest = $('mBest');
  if (mBest) mBest.textContent = G.best + ' م';
  $('bMute').textContent = sound.muted ? 'صامت' : 'صوت';
  $('bMute').classList.toggle('off', sound.muted);
} catch (e) {}

ui.loader.classList.add('hidden');
ui.menu.classList.remove('hidden');
G.phase = 'menu';
API.ready = true;

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) dt = 0.016;
  if (dt > 0.05) dt = 0.05;
  if (frozen) dt = 0;
  if (!frozen) { step(dt); render(dt); }
  G.frames++;
  if (!frozen) G.fps = lerp(G.fps, 1 / Math.max(dt, 0.0001), 0.06);
  if ((G.frames & 31) === 0) API.fps = Math.round(G.fps);
}
requestAnimationFrame(frame);
