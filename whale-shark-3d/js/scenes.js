/* scenes.js — 31 extra 3D shots for the whale-shark film. Every builder returns { scene, camera, update(lt, dur) }. */
import * as THREE from 'three';
import * as TX from './tex.js';

const W = 1080, H = 1920;
const c3 = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
const clamp01 = x => Math.max(0, Math.min(1, x));
const sm = (t, a, b) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, x) => a + (b - a) * x;
function rndFn(seed) { let s = (seed || 1) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function cv(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

let TXT = null;
function texs() {
  if (TXT) return TXT;
  const R = rndFn(11);
  const sand = cv(256, 256, (g, w, h) => {
    g.fillStyle = '#e7cf9b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const x = R() * w, y = R() * h, r = 0.5 + R() * 1.6; g.fillStyle = R() < 0.5 ? 'rgba(190,160,110,0.35)' : 'rgba(255,240,205,0.35)'; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  });
  sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(14, 14);

  const concrete = cv(256, 256, (g, w, h) => {
    g.fillStyle = '#c9c3b4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) { const x = R() * w, y = R() * h, r = 1 + R() * 3; const v = 180 + R() * 40 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 14},0.22)`; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
    g.strokeStyle = 'rgba(120,112,98,0.18)'; g.lineWidth = 1;
    for (let y = 32; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let x = 42; x < w; x += 84) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  });
  concrete.wrapS = concrete.wrapT = THREE.RepeatWrapping; concrete.repeat.set(2, 2);

  const winTex = cv(128, 256, (g, w, h) => {
    g.fillStyle = '#e6d6b2'; g.fillRect(0, 0, w, h);
    const cols = 3, rows = 6; const mw = w / cols, mh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      g.fillStyle = (r * cols + c) % 7 === 3 ? '#f7e9c4' : '#8fb9d8';
      g.fillRect(c * mw + mw * 0.2, r * mh + mh * 0.22, mw * 0.6, mh * 0.5);
      g.strokeStyle = '#b8a98a'; g.lineWidth = 2; g.strokeRect(c * mw + mw * 0.2, r * mh + mh * 0.22, mw * 0.6, mh * 0.5);
    }
  });
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;

  const sky = cv(64, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#7fc0e6'); gr.addColorStop(0.55, '#aad9f2'); gr.addColorStop(1, '#e8f1e2');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  TXT = { sand, concrete, winTex, sky };
  return TXT;
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const T = texs();
  MAT = {
    sand: new THREE.MeshStandardMaterial({ map: T.sand, roughness: 0.96, metalness: 0 }),
    concrete: new THREE.MeshStandardMaterial({ map: T.concrete, roughness: 0.92, metalness: 0 }),
    concreteDark: new THREE.MeshStandardMaterial({ map: T.concrete, color: 0x9d9a8f, roughness: 0.95 }),
    asphalt: new THREE.MeshStandardMaterial({ color: 0x66686b, roughness: 0.95 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa6b0, roughness: 0.38, metalness: 0.85 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x4d5661, roughness: 0.45, metalness: 0.8 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x2b6ea8, roughness: 0.5, metalness: 0.3 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xd9f4fb, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.6, clearcoat: 0.6 }),
    greenGlass: new THREE.MeshPhysicalMaterial({ color: 0x6fbf8e, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.5 }),
    acrylic: new THREE.MeshPhysicalMaterial({ color: 0xeaf7fb, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.5, clearcoat: 0.8 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x2f9bc6, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
    waterDeep: new THREE.MeshStandardMaterial({ color: 0x2a7fa6, roughness: 0.3, metalness: 0 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.95 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xf07f1f, roughness: 0.45, metalness: 0.1, emissive: 0x812f00, emissiveIntensity: 0.35 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc4241a, roughness: 0.4, metalness: 0.05 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xf2b233, roughness: 0.5 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.8 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.8 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xe8b98f, roughness: 0.7 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3f9a4e, roughness: 0.8, side: THREE.DoubleSide }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x8a6a43, roughness: 0.95 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x6c7680, roughness: 0.9 }),
    foam: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, transparent: true, opacity: 0.9 }),
    sandWet: new THREE.MeshStandardMaterial({ color: 0x8d6b40, roughness: 0.9 }),
    fish: new THREE.MeshStandardMaterial({ color: 0xf08a2a, roughness: 0.5 }),
    sealant: new THREE.MeshStandardMaterial({ color: 0xf29a2e, roughness: 0.4 }),
  };
  return MAT;
}

function baseCam(fov = 36) { return new THREE.PerspectiveCamera(fov, W / H, 0.05, 400); }
function daylight(scene, opts = {}) {
  scene.background = opts.bg || texs().sky;
  scene.fog = new THREE.Fog(opts.fog || 0xcfe6f0, opts.fogNear || 45, opts.fogFar || 140);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc9a97a, 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.1); sun.position.set(-9, 14, 10); scene.add(sun);
  const amb = new THREE.AmbientLight(0xffffff, 0.25); scene.add(amb);
  return { hemi, sun };
}
function box(scene, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); scene.add(m); return m; }
function ground(scene, mat, size = 160, y = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); return m; }

/* ---------- city skyline ---------- */
function city(scene, opt = {}) {
  const T = texs(), M = mats();
  const r = rndFn(opt.seed || 3);
  const n = opt.n || 9, span = opt.span || 40, z0 = opt.z || -34;
  const g = new THREE.Group(); scene.add(g);
  for (let i = 0; i < n; i++) {
    const w = 3 + r() * 3.2, h = (opt.hMin || 10) + r() * (opt.hVar || 16), d = 4;
    const x = -span / 2 + (i + 0.5) * span / n + (r() - 0.5) * 1.4;
    const z = z0 - r() * 9;
    const t = T.winTex.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, Math.round(w / 1.1)), Math.max(1, Math.round(h / 1.5)));
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
    m.position.set(x, h / 2, z); g.add(m);
  }
  return g;
}
function palm(scene, x, z, s = 1) {
  const M = mats(); const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.14 * s, 2.6 * s, 8), M.trunk); tr.position.y = 1.3 * s; tr.rotation.z = 0.06; g.add(tr);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.9 * s, 0.42 * s, 4, 1), M.leaf);
    leaf.position.set(Math.cos(a) * 0.85 * s, 2.55 * s - 0.1 * s, Math.sin(a) * 0.85 * s);
    leaf.rotation.set(0, -a, -0.55);
    g.add(leaf);
  }
  g.position.set(x, 0, z); scene.add(g); return g;
}
function road(scene, z = 4, w = 10, l = 120) {
  const M = mats();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, w), M.asphalt); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.02, z); scene.add(m);
  for (let x = -l / 2; x < l / 2; x += 6) { const d = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.24), M.white); d.rotation.x = -Math.PI / 2; d.position.set(x, 0.03, z); scene.add(d); }
}

/* ---------- whale shark (procedural, PBR skin) ---------- */
function whale(matOpt = {}) {
  const M = mats();
  const g = new THREE.Group();
  const len = matOpt.len || 8, rad = matOpt.rad || 0.95;
  const skin = TX.whaleSkinTex().clone(); skin.needsUpdate = true; skin.wrapS = skin.wrapT = THREE.RepeatWrapping;
  const bodyMat = new THREE.MeshStandardMaterial({ map: skin, roughness: 0.5, metalness: 0.02 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x2c5d78, roughness: 0.55, side: THREE.DoubleSide });
  const pts = [];
  for (let i = 0; i <= 16; i++) { const u = i / 16; const prof = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.7); pts.push(new THREE.Vector2(Math.max(0.001, rad * prof), (u - 0.5) * len)); }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), bodyMat);
  body.rotation.z = -Math.PI / 2; g.add(body);
  // dorsal fin
  { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(len * 0.11, rad * 0.75); s.lineTo(len * 0.2, 0); s.closePath(); const f = new THREE.Mesh(new THREE.ShapeGeometry(s), finMat); f.rotation.y = Math.PI / 2; f.position.set(len * 0.02, rad * 0.85, 0); g.add(f); }
  // tail
  const tail = new THREE.Group(); tail.position.set(-len * 0.5, 0, 0); g.add(tail);
  { const s = new THREE.Shape(); s.moveTo(0.05, 0); s.lineTo(-len * 0.16, rad * 0.95); s.quadraticCurveTo(-len * 0.1, 0, -len * 0.16, -rad * 0.95); s.closePath(); const f = new THREE.Mesh(new THREE.ShapeGeometry(s), finMat); f.rotation.y = Math.PI / 2; tail.add(f); }
  // pectoral fins
  for (const s of [-1, 1]) { const pg = new THREE.Shape(); pg.moveTo(0, 0); pg.lineTo(-len * 0.1, rad * 1.15); pg.lineTo(len * 0.1, rad * 0.25); pg.closePath(); const f = new THREE.Mesh(new THREE.ShapeGeometry(pg), finMat); f.rotation.set(0, s * Math.PI / 2, 0); f.position.set(len * 0.14, -rad * 0.45, s * rad * 0.8); f.rotation.z = s * -0.5; g.add(f); }
  g.userData.tail = tail;
  return g;
}
function fishSchool(n, rad, col) {
  const M = mats(); const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.11, 8, 6);
  const mat = new THREE.MeshStandardMaterial({ color: col || 0xf09a3a, roughness: 0.5 });
  const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; g.add(im);
  const r = rndFn(77); const arr = [];
  for (let i = 0; i < n; i++) arr.push({ a: r() * 6.28, rr: 0.3 + r() * rad, sp: 0.5 + r() * 0.8, y: (r() - 0.5) * rad * 0.9, s: 0.7 + r() * 0.8 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  g.userData.update = (t, cx = 0, cy = 0, cz = 0) => {
    for (let i = 0; i < n; i++) {
      const p = arr[i], a = p.a + t * p.sp;
      v.set(cx + Math.cos(a) * p.rr, cy + p.y + Math.sin(t * 1.3 + p.a) * 0.12, cz + Math.sin(a) * p.rr * 0.5);
      q.identity(); s3.set(p.s, p.s * 0.6, p.s * 0.5);
      m4.compose(v, q, s3); im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  return g;
}
function bubblesFX(n, box3, seed) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.045, 6, 5);
  const mat = new THREE.MeshStandardMaterial({ color: 0xeaf8ff, roughness: 0.15, transparent: true, opacity: 0.8 });
  const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; g.add(im);
  const r = rndFn(seed || 5); const arr = [];
  for (let i = 0; i < n; i++) arr.push({ x: (r() - 0.5) * box3.x, y: r() * box3.y, z: (r() - 0.5) * box3.z, sp: 0.4 + r() * 0.9, s: 0.5 + r() * 1.1 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  g.userData.update = (t, cx = 0, cy = 0, cz = 0) => {
    for (let i = 0; i < n; i++) {
      const p = arr[i]; const y = ((p.y + t * p.sp) % box3.y);
      v.set(cx + p.x + Math.sin(t * 2 + i) * 0.05, cy + y, cz + p.z);
      s3.setScalar(p.s); m4.compose(v, q, s3); im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  return g;
}
function arrows(scene, list, col) {
  // each item {x,y,z, len, dir:[dx,dy,dz]}
  const M = mats(); const g = new THREE.Group(); scene.add(g);
  const mat = col ? new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, emissive: 0x7a2c00, emissiveIntensity: 0.3 }) : M.orange;
  for (const it of list) {
    const a = new THREE.Group();
    const L = it.len || 1.2, r = it.r || 0.12;
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10), mat); sh.rotation.z = -Math.PI / 2; sh.position.x = -L / 2; a.add(sh);
    const hd = new THREE.Mesh(new THREE.ConeGeometry(r * 2.1, r * 3.2, 14), mat); hd.rotation.z = -Math.PI / 2; hd.position.x = r * 1.6; a.add(hd);
    a.position.set(it.x, it.y, it.z);
    if (it.dir) { const d = new THREE.Vector3(...it.dir).normalize(); a.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d); }
    if (it.scale) a.scale.setScalar(it.scale);
    g.add(a);
  }
  return g;
}
function person(scene, x, y, z, col, h = 1.0, face = 0, ry = 0) {
  // simple stylised figure: white thobe body + head + ghutra
  const M = mats(); const g = new THREE.Group();
  const bodyMat = col ? new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }) : M.white;
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * h, 0.24 * h, 1.12 * h, 10), bodyMat); b.position.y = 0.56 * h; g.add(b);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115 * h, 12, 10), M.skin); head.position.y = 1.24 * h; g.add(head);
  const gh = new THREE.Mesh(new THREE.SphereGeometry(0.135 * h, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), M.white); gh.position.y = 1.28 * h; gh.scale.set(1, 1.15, 1); g.add(gh);
  g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g;
}

/* ============================================================ SCENES */
export function buildScene(name) {
  switch (name) {
    case 'ocean_whale': return sOceanWhale();
    case 'street_tank': return sStreetTank();
    case 'crack_burst': return sCrackBurst();
    case 'flood_street': return sFloodStreet();
    case 'pressure_wall': return sPressureWall();
    case 'city_build': return sCityBuild();
    case 'concrete_look': return sConcreteLook();
    case 'wall_opening': return sWallOpening();
    case 'green_glass': return sGreenGlass();
    case 'acrylic_crane': return sAcrylicCrane();
    case 'truck': return sTruck();
    case 'seam_pour': return sSeamPour();
    case 'panel_measure': return sPanelMeasure();
    case 'bolts_crack': return sBoltsCrack();
    case 'frame_gasket': return sFrameGasket();
    case 'pressure_seal': return sPressureSeal();
    case 'flash_burst': return sFlashBurst();
    case 'flat_roof': return sFlatRoof();
    case 'arch_bend': return sArchBend();
    case 'tunnel48': return sTunnel48();
    case 'globe': return sGlobe();
    case 'plane': return sPlane();
    case 'dirty_water': return sDirtyWater();
    case 'pumps_sand': return sPumpsSand();
    case 'bubbles': return sBubbles();
    case 'pump_cycle': return sPumpCycle();
    case 'water_rise': return sWaterRise();
    case 'tunnel_dark': return sTunnelDark();
    case 'whale_pass': return sWhalePass();
    case 'building_cutaway': return sBuildingCutaway();
    case 'outro_cta': return sOutro();
    default: return null;
  }
}

/* 2. ocean_whale — deep sea, sun shafts, whale passes */
function sOceanWhale() {
  const scene = new THREE.Scene(); const M = mats();
  scene.background = c3(0.07, 0.27, 0.42); scene.fog = new THREE.Fog(0x11405c, 8, 46);
  scene.add(new THREE.HemisphereLight(0xbfe8ff, 0x0b3046, 1.0));
  const sun = new THREE.DirectionalLight(0xd8f2ff, 1.6); sun.position.set(2, 12, 4); scene.add(sun);
  ground(scene, new THREE.MeshStandardMaterial({ color: 0x9fb2bf, roughness: 1 }), 120);
  const r = rndFn(9);
  for (let i = 0; i < 14; i++) { const s = 0.3 + r() * 0.9; box(scene, new THREE.IcosahedronGeometry(s, 0), M.rock, (r() - 0.5) * 12, s * 0.4, (r() - 0.5) * 9, r() * 3, r() * 3, 0); }
  // sun shafts
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.8 + r() * 1.2, 16, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.10, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(-4 + i * 1.7, 7, -4 - r() * 4); m.rotation.z = -0.12 * (i - 2.5); scene.add(m);
  }
  const wh = whale({ len: 9.5, rad: 1.15 }); wh.position.set(0, 2.5, 0); scene.add(wh);
  const school = fishSchool(22, 3.4, 0x9ad6ea); scene.add(school);
  const camera = baseCam(34);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      wh.position.x = lerp(-7, 7, u); wh.position.y = 2.5 + Math.sin(lt * 1.2) * 0.18;
      wh.rotation.y = Math.PI * 0.0; wh.rotation.z = Math.sin(lt * 1.1) * 0.04;
      wh.userData.tail.rotation.y = Math.sin(lt * 2.1) * 0.42;
      school.userData.update(lt, 0, 3.6, 0);
      camera.position.set(0.6, 1.8, 9.2); camera.lookAt(0, 2.6, 0);
    }
  };
}

/* 3. street_tank — big display tank on the street with a young whale inside, bucket hanging above */
function sStreetTank() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); road(scene, 5.5, 8); city(scene, { seed: 5, n: 9, z: -30, hMin: 9, hVar: 16 });
  palm(scene, -7, 1.5, 1.3); palm(scene, 7.5, 0.8, 1.1);
  // tank 3.4 x 2.6 x 1.5
  const tw = 3.4, th = 2.6, td = 1.5; const tg = new THREE.Group(); tg.position.set(0, 0, 0); scene.add(tg);
  const gmat = M.glass;
  box(tg, new THREE.BoxGeometry(tw, 0.03, td), gmat, 0, 0.02, 0);
  box(tg, new THREE.BoxGeometry(tw, th, 0.03), gmat, 0, th / 2, td / 2);
  box(tg, new THREE.BoxGeometry(tw, th, 0.03), gmat, 0, th / 2, -td / 2);
  box(tg, new THREE.BoxGeometry(0.03, th, td), gmat, tw / 2, th / 2, 0);
  box(tg, new THREE.BoxGeometry(0.03, th, td), gmat, -tw / 2, th / 2, 0);
  const rim = M.steelDark;
  for (const y of [0.02, th]) { box(tg, new THREE.BoxGeometry(tw + 0.08, 0.08, 0.08), rim, 0, y, td / 2); box(tg, new THREE.BoxGeometry(tw + 0.08, 0.08, 0.08), rim, 0, y, -td / 2); box(tg, new THREE.BoxGeometry(0.08, 0.08, td + 0.08), rim, tw / 2, y, 0); box(tg, new THREE.BoxGeometry(0.08, 0.08, td + 0.08), rim, -tw / 2, y, 0); }
  const water = box(tg, new THREE.BoxGeometry(tw - 0.08, th * 0.62, td - 0.08), M.water, 0, th * 0.31, 0);
  const wh = whale({ len: 1.5, rad: 0.2 }); wh.position.set(0.2, th * 0.32, 0); tg.add(wh);
  fishSchool(10, 0.7, 0xf09a3a).add ? null : null; const sch = fishSchool(10, 0.65, 0xf09a3a); sch.position.set(0, th * 0.34, 0); tg.add(sch);
  // bucket + cable above
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.52, 18, 1, false), M.red); bucket.position.set(-0.1, th + 1.15, 0.1); scene.add(bucket);
  const cable = box(scene, new THREE.CylinderGeometry(0.012, 0.012, 8, 6), M.dark, -0.1, th + 1.15 + 4.2, 0.1);
  person(scene, 2.6, 0, 2.2, 0x2f6fb0, 0.9, 0, -0.4); person(scene, -2.4, 0, 2.6, 0x3f8f5a, 0.85, 0, 0.3);
  const camera = baseCam(38);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      wh.userData.tail.rotation.y = Math.sin(lt * 2.4) * 0.4; wh.position.x = 0.2 + Math.sin(lt * 0.6) * 0.3;
      sch.userData.update(lt, 0.1, th * 0.32, 0);
      bucket.position.y = th + 1.15 + Math.sin(lt * 1.4) * 0.08;
      cable.position.y = bucket.position.y + 4.2;
      camera.position.set(0.3, 2.4 - u * 0.15, 8.4 - u * 0.5); camera.lookAt(0, 1.9, 0);
    }
  };
}

/* 4. crack_burst — glass cracks, water bursts out */
function sCrackBurst() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); road(scene, 5.5, 8); city(scene, { seed: 5, n: 9, z: -30, hMin: 9, hVar: 16 });
  // tank body + water body
  const tw = 3.4, th = 2.6, td = 1.5;
  box(scene, new THREE.BoxGeometry(tw, 0.03, td), M.glass, 0, 0.02, 0);
  box(scene, new THREE.BoxGeometry(0.03, th, td), M.glass, -tw / 2, th / 2, 0);
  box(scene, new THREE.BoxGeometry(tw, th, 0.03), M.glass, 0, th / 2, -td / 2);
  const water = box(scene, new THREE.BoxGeometry(tw - 0.08, th * 0.6, td - 0.08), M.water, 0, th * 0.3, 0);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.52, 18), M.red); bucket.position.set(-0.1, th + 1.05, 0.1); scene.add(bucket);
  // glass shards (front pane replaced by shards flying)
  const N = 54; const shardGeo = new THREE.TetrahedronGeometry(0.16, 0);
  const shardMat = new THREE.MeshPhysicalMaterial({ color: 0xcdf2fb, roughness: 0.05, transparent: true, opacity: 0.55, envMapIntensity: 0.7, flatShading: true });
  const sh = new THREE.InstancedMesh(shardGeo, shardMat, N); sh.frustumCulled = false; scene.add(sh);
  const r = rndFn(21); const SP = [];
  for (let i = 0; i < N; i++) SP.push({ x: (r() - 0.5) * tw * 0.9, y: 0.25 + r() * th * 0.85, z: td / 2 + r() * 0.2, vx: (r() - 0.5) * 2.4, vy: -0.4 + r() * 1.8, vz: 0.8 + r() * 2.8, rx: r() * 6, ry: r() * 6, s: 0.5 + r() * 1.3 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  // water burst droplets
  const drops = bubblesFX(60, { x: 2.6, y: 1.6, z: 1.8 }, 33); drops.position.set(0, 0.4, 1.2); scene.add(drops);
  const camera = baseCam(38);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      for (let i = 0; i < N; i++) {
        const p = SP[i]; const tt = lt * (0.7 + p.s * 0.25);
        v.set(p.x + p.vx * tt, Math.max(0.08, p.y + p.vy * tt - 1.7 * tt * tt), p.z + p.vz * tt);
        e.set(p.rx + tt * 2.2, p.ry + tt * 1.8, tt * 1.4); q.setFromEuler(e); s3.setScalar(p.s);
        m4.compose(v, q, s3); sh.setMatrixAt(i, m4);
      }
      sh.instanceMatrix.needsUpdate = true;
      water.scale.y = 1 - 0.55 * sm(lt, 0, dur * 0.75); water.position.y = th * 0.3 * water.scale.y;
      drops.userData.update(lt); drops.visible = u > 0.05;
      camera.position.set(0.2, 2.2, 7.6 - u * 0.4); camera.lookAt(0, 1.7, 0);
    }
  };
}

/* 5. flood_street — sea fills the street */
function sFloodStreet() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); city(scene, { seed: 8, n: 10, z: -26, hMin: 10, hVar: 14 });
  palm(scene, -7, -4, 1.5); palm(scene, 7, -6, 1.3);
  // water plane rising
  const flood = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshPhysicalMaterial({ color: 0x3aa2c8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.8 }));
  flood.rotation.x = -Math.PI / 2; scene.add(flood);
  const wh = whale({ len: 8, rad: 0.95 }); wh.position.set(0, 1, -6); scene.add(wh);
  const camera = baseCam(40);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      flood.position.y = lerp(0.4, 4.4, sm(lt, 0, dur));
      wh.position.y = flood.position.y + 0.3; wh.position.x = lerp(-5, 3, u);
      wh.userData.tail.rotation.y = Math.sin(lt * 2.3) * 0.4;
      camera.position.set(0, 3.2, 12); camera.lookAt(0, 2.2, -4);
    }
  };
}

/* 6. pressure_wall — cutaway: water pushes on a concrete wall (orange arrows) */
function sPressureWall() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand);
  // wall slab facing camera at angle
  box(scene, new THREE.BoxGeometry(3.2, 8, 0.6), M.concrete, -1.9, 4, 0, 0, 0.28, 0);
  // water column right side
  box(scene, new THREE.BoxGeometry(2.6, 8, 6), M.water, 2.2, 4, -0.2, 0, 0.28, 0);
  const list = [];
  for (let i = 0; i < 7; i++) list.push({ x: lerp(-0.9, 0.6, 0), y: 1.2 + i * 0.95, z: 0.9 - i * 0.12, len: 1.5 + (i % 3) * 0.2, dir: [-1, 0, 0], r: 0.14, scale: 1 + 0.1 * Math.sin(i) });
  arrows(scene, list);
  // blocks at base
  box(scene, new THREE.BoxGeometry(0.7, 0.45, 0.7), M.white, -0.6, 0.23, 1.4); box(scene, new THREE.BoxGeometry(0.7, 0.45, 0.7), M.white, 0.25, 0.23, 1.5);
  const camera = baseCam(42);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      camera.position.set(0.9 - u * 0.5, 2.4, 6.4 - u * 0.3); camera.lookAt(0.1, 3.4, 0);
    }
  };
}

/* 7. city_build — construction site in the city, low concrete walls */
function sCityBuild() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); city(scene, { seed: 12, n: 10, z: -34, hMin: 10, hVar: 18 });
  box(scene, new THREE.BoxGeometry(14, 1.5, 0.5), M.concrete, 0, 0.75, -4);
  box(scene, new THREE.BoxGeometry(0.5, 1.5, 8), M.concrete, -6.8, 0.75, -0.5);
  box(scene, new THREE.BoxGeometry(0.5, 1.5, 8), M.concrete, 6.8, 0.75, -0.5);
  // fence posts
  for (let x = -6; x <= 6; x += 1.5) box(scene, new THREE.BoxGeometry(0.06, 1.0, 0.06), M.steelDark, x, 1.7, -3.7);
  // sand piles
  box(scene, new THREE.ConeGeometry(1.2, 1.0, 14), M.sandWet, -2.6, 0.5, 1.2); box(scene, new THREE.ConeGeometry(0.9, 0.7, 14), M.sandWet, 2.4, 0.35, 2.2);
  person(scene, -4.5, 0, 1.6, 0x2f6fb0, 0.9, 0, 0.4); person(scene, 4.6, 0, 2.0, 0x3f8f5a, 0.85, 0, -0.5);
  const camera = baseCam(40);
  return { scene, camera, update(lt, dur) { const u = clamp01(lt / dur); camera.position.set(0.4, 2.6 - u * 0.3, 9.4 - u * 0.6); camera.lookAt(0, 1.8, -2); } };
}

/* 8. concrete_look — close on concrete corner, people beside it */
function sConcreteLook() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand);
  box(scene, new THREE.BoxGeometry(5.6, 9, 0.8), M.concrete, -0.2, 4.5, -1.2);
  box(scene, new THREE.BoxGeometry(0.8, 9, 5), M.concrete, 2.5, 4.5, -3.2);
  person(scene, -1.9, 0, 0.4, 0xf2efe6, 1.05, 0, 0.15);
  person(scene, -0.7, 0, 0.55, 0x2f6fb0, 1.0, 0, 0.1);
  person(scene, 0.5, 0, 0.55, 0x3f8f5a, 0.95, 0, -0.1);
  const camera = baseCam(38);
  return { scene, camera, update(lt, dur) { camera.position.set(0.3, 1.7, 5.2 - lt * 0.12); camera.lookAt(0.1, 1.9, -0.6); } };
}

/* 9. wall_opening — big wall with a rectangular window opening */
function sWallOpening() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); city(scene, { seed: 15, n: 6, z: -40, hMin: 12, hVar: 12, span: 34 });
  const W0 = 12, H0 = 7, ow = 4.2, oh = 2.6, th = 0.7;
  box(scene, new THREE.BoxGeometry(W0, oh, th), M.concrete, 0, oh / 2, 0);
  box(scene, new THREE.BoxGeometry(W0, H0 - oh - oh, th), M.concrete, 0, oh + (H0 - oh - oh) / 2 + oh, 0);
  box(scene, new THREE.BoxGeometry((W0 - ow) / 2, oh, th), M.concrete, -(ow / 2 + (W0 - ow) / 4), oh + oh / 2, 0);
  box(scene, new THREE.BoxGeometry((W0 - ow) / 2, oh, th), M.concrete, (ow / 2 + (W0 - ow) / 4), oh + oh / 2, 0);
  box(scene, new THREE.BoxGeometry(ow + 0.5, 0.25, th + 0.2), M.concreteDark, 0, oh * 2 + 0.1, 0);
  // measure arrows (width & height)
  arrows(scene, [{ x: -ow / 2, y: oh + 0.4, z: 1.0, len: ow, dir: [1, 0, 0], r: 0.06 }, { x: -ow / 2 - 0.4, y: oh + oh / 2, z: 1.0, len: oh, dir: [0, 1, 0], r: 0.06 }], 0xf2c53a);
  person(scene, -3.2, 0, 2.2, 0x2f6fb0, 0.9, 0, 0.3); person(scene, 2.8, 0, 2.6, 0x3f8f5a, 0.85, 0, -0.3);
  const camera = baseCam(40);
  return { scene, camera, update(lt, dur) { camera.position.set(0.5, 2.2, 12.4 - lt * 0.25); camera.lookAt(0, 2.6, 0); } };
}

/* 10. green_glass — thick glass slab tinted green, buildings behind */
function sGreenGlass() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); city(scene, { seed: 17, n: 7, z: -18, hMin: 8, hVar: 10, span: 26 });
  const g = new THREE.Mesh(new THREE.BoxGeometry(5.4, 7.6, 0.32), M.greenGlass); g.position.set(0, 3.8, 0); scene.add(g);
  box(scene, new THREE.BoxGeometry(5.6, 0.12, 0.5), M.steelDark, 0, 0.06, 0);
  person(scene, -1.4, 0, 1.6, 0xf2efe6, 1.0, 0, 0.6); person(scene, -0.2, 0, 1.7, 0x2f6fb0, 0.95, 0, 0.7); person(scene, 1.0, 0, 1.7, 0x3f8f5a, 0.9, 0, 0.75);
  const camera = baseCam(38);
  return { scene, camera, update(lt, dur) { camera.position.set(0.8, 2.0, 10.2 - lt * 0.2); camera.lookAt(0, 2.6, 0); } };
}

/* 11. acrylic_crane — blue A-frame crane lifting an acrylic sheet */
function sAcrylicCrane() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); city(scene, { seed: 19, n: 6, z: -26, hMin: 8, hVar: 12, span: 28 });
  const g = new THREE.Group(); scene.add(g);
  // A-frame: two legs + top bar
  box(g, new THREE.BoxGeometry(0.22, 6.4, 0.22), M.blue, -1.4, 3.2, 0, 0, 0, 0.26);
  box(g, new THREE.BoxGeometry(0.22, 6.4, 0.22), M.blue, 1.4, 3.2, 0, 0, 0, -0.26);
  box(g, new THREE.BoxGeometry(2.6, 0.18, 0.18), M.blue, 0, 6.3, 0);
  box(g, new THREE.BoxGeometry(2.2, 0.55, 1.4), M.yellow, 0, 0.28, 0);
  // cable + acrylic panel
  const cable = box(g, new THREE.CylinderGeometry(0.02, 0.02, 2.6, 6), M.dark, -1.4, 5.0, 0);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.0, 0.08), M.acrylic); panel.position.set(-1.4, 2.4, 0); g.add(panel);
  person(scene, 2.9, 0, 2.0, 0x2f6fb0, 0.95, 0, -0.4); person(scene, 4.1, 0, 2.2, 0x3f8f5a, 0.9, 0, -0.5);
  const camera = baseCam(40);
  return {
    scene, camera,
    update(lt, dur) {
      const up = sm(lt, 0, dur * 0.75);
      panel.position.y = 2.4 + up * 1.6; cable.position.y = (panel.position.y + 1.5 + 6.3) / 2; cable.scale.y = (6.3 - panel.position.y - 1.5) / 2.6;
      panel.rotation.z = Math.sin(lt * 1.6) * 0.05; panel.rotation.y = Math.sin(lt * 0.9) * 0.08;
      camera.position.set(1.4, 3.0, 10.8 - lt * 0.2); camera.lookAt(-0.4, 3.2, 0);
    }
  };
}

/* 12. truck — flatbed carrying a giant acrylic panel */
function sTruck() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); road(scene, 2.5, 9); city(scene, { seed: 23, n: 7, z: -26, hMin: 10, hVar: 14, span: 30 });
  const t = new THREE.Group(); scene.add(t);
  box(t, new THREE.BoxGeometry(7.2, 0.5, 2.4), M.steelDark, 0, 0.9, 0);
  box(t, new THREE.BoxGeometry(2.0, 2.0, 2.3), M.blue, 3.4, 1.9, 0);
  box(t, new THREE.BoxGeometry(2.1, 0.5, 2.2), M.glass, 3.5, 2.35, 0);
  for (const x of [-2.5, -0.6, 2.6]) for (const s of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 16), M.dark); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.55, s * 1.15); t.add(wh); }
  const panel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.6, 0.1), M.acrylic); panel.position.set(-0.4, 3.6, 0); panel.rotation.x = 0.08; t.add(panel);
  person(scene, -4.8, 0, 3.4, 0x2f6fb0, 0.9, 0, 0.5); person(scene, 5.6, 0, 3.6, 0x3f8f5a, 0.85, 0, -0.4);
  const camera = baseCam(42);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      t.position.x = lerp(-9, 6, u);
      camera.position.set(1.2, 3.0, 12.8); camera.lookAt(0, 2.8, 0);
    }
  };
}

/* 13. seam_pour — vertical seam between two wall pieces, sealant pouring down */
function sSeamPour() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); city(scene, { seed: 25, n: 6, z: -34, hMin: 9, hVar: 12, span: 30 });
  box(scene, new THREE.BoxGeometry(3.6, 9, 0.4), M.concrete, -2.2, 4.5, 0);
  box(scene, new THREE.BoxGeometry(3.6, 9, 0.4), M.concrete, 2.2, 4.5, 0);
  const seam = box(scene, new THREE.BoxGeometry(0.7, 9, 0.44), M.sealant, 0, 4.5, 0);
  const pour = box(scene, new THREE.CylinderGeometry(0.16, 0.2, 3.2, 12), M.sealant, 0, 7.4, 0.5);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.55, 16), M.red); bucket.position.set(0.5, 8.9, 0.5); bucket.rotation.z = -0.5; scene.add(bucket);
  person(scene, -3.4, 0, 3.0, 0x2f6fb0, 0.85, 0, 0.2); person(scene, 3.4, 0, 3.2, 0x3f8f5a, 0.8, 0, -0.2);
  const camera = baseCam(42);
  return {
    scene, camera,
    update(lt, dur) {
      const h = lerp(1.0, 9.0, clamp01(lt / dur));
      seam.scale.y = h / 9; seam.position.y = h / 2;
      camera.position.set(0.2, 4.0, 13.5 - lt * 0.2); camera.lookAt(0, 4.4, 0);
    }
  };
}

/* 14. panel_measure — tall panel with dimension arrows */
function sPanelMeasure() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); city(scene, { seed: 27, n: 5, z: -30, hMin: 14, hVar: 10, span: 26 });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 9, 0.14), M.acrylic); panel.position.set(0, 4.5, 0); scene.add(panel);
  box(scene, new THREE.BoxGeometry(0.8, 9, 0.5), M.concrete, -1.8, 4.5, -0.2);
  box(scene, new THREE.BoxGeometry(0.4, 0.3, 0.4), M.concreteDark, 0, 0.15, 0.4);
  arrows(scene, [{ x: -1.2, y: 4.4, z: 0.6, len: 2.4, dir: [1, 0, 0], r: 0.07 }], 0xf2c53a);
  const camera = baseCam(40);
  return { scene, camera, update(lt, dur) { const u = clamp01(lt / dur); camera.position.set(0.4, 5.2 - u * 1.2, 13.6 - u * 1.0); camera.lookAt(0, 4.6, 0); } };
}

/* 15. bolts_crack — steel bolts under load, cracks */
function sBoltsCrack() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand);
  box(scene, new THREE.BoxGeometry(4.4, 10, 0.5), M.concrete, 0, 5, -0.4);
  for (let i = 0; i < 4; i++) { const b = box(scene, new THREE.CylinderGeometry(0.26, 0.26, 0.9, 14), M.steel, -1.35 + i * 0.9, 2.4, 0.25, Math.PI / 2, 0, 0); b.rotation.x = Math.PI / 2; }
  const list = []; for (let i = 0; i < 6; i++) list.push({ x: 1.6, y: 1.8 + i * 1.25, z: 2.0, len: 1.7, dir: [-1, 0, 0], r: 0.17 });
  arrows(scene, list);
  const camera = baseCam(40);
  return { scene, camera, update(lt, dur) { const u = clamp01(lt / dur); const k = 1 + Math.sin(lt * 9) * 0.03 * u; camera.position.set(0.6 + Math.sin(lt * 20) * 0.02 * u, 3.4, 8.6 - u * 0.4); camera.lookAt(0.2, 3.8, 0); camera.rotation.z += Math.sin(lt * 30) * 0.004 * u; } };
}

/* 16. frame_gasket — concrete frame with rubber gasket, panel sits in it */
function sFrameGasket() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); city(scene, { seed: 29, n: 5, z: -28, hMin: 10, hVar: 10, span: 26 });
  box(scene, new THREE.BoxGeometry(4.6, 10, 0.8), M.concrete, -1.6, 5, 0);
  box(scene, new THREE.BoxGeometry(0.9, 10, 1.4), M.concrete, 1.55, 5, 0.1);
  const gasket = box(scene, new THREE.BoxGeometry(0.34, 10, 0.9), M.rubber, 0.95, 5, 0.15);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 10, 1.2), M.acrylic); panel.position.set(0.55, 5, 0.2); scene.add(panel);
  const camera = baseCam(40);
  return { scene, camera, update(lt, dur) { const u = clamp01(lt / dur); camera.position.set(1.2, 4.2 + u * 0.8, 12.8 - u * 0.8); camera.lookAt(0.8, 4.8, 0); } };
}

/* 17. pressure_seal — cross-section: gasket squeezed by water pressure */
function sPressureSeal() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand);
  // water left
  box(scene, new THREE.BoxGeometry(4, 12, 4), M.water, -4.4, 6, 0);
  // concrete right
  box(scene, new THREE.BoxGeometry(4, 12, 4), M.concrete, 4.0, 6, 0);
  // gasket (rounded dark capsule) + acrylic plate
  const gk = box(scene, new THREE.CapsuleGeometry(0.45, 5.2, 6, 14), M.rubber, -0.35, 6, 0.2, 0, 0, 0);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 10, 1.6), M.acrylic); plate.position.set(-1.05, 6, 0.2); scene.add(plate);
  for (let i = 0; i < 4; i++) arrows(scene, [{ x: -2.2 - i * 0.1, y: 2.6 + i * 2.1, z: 1.2, len: 1.5, dir: [1, 0, 0], r: 0.16 }]);
  const camera = baseCam(40);
  return { scene, camera, update(lt, dur) { const u = clamp01(lt / dur); const sq = 1 - 0.25 * sm(lt, 0, dur); gk.scale.x = 1; gk.position.x = -0.35 + (1 - sq) * -0.25; plate.position.x = -1.05 - (1 - sq) * 0.3; camera.position.set(-0.4, 5.2, 11.6 - u * 0.4); camera.lookAt(-0.4, 5.6, 0); } };
}

/* 18. flash_burst — old tank bursts in a bright flash */
function sFlashBurst() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); road(scene, 5.5, 8); city(scene, { seed: 5, n: 9, z: -30, hMin: 9, hVar: 16 });
  box(scene, new THREE.BoxGeometry(3.4, 2.6, 1.5), M.water, 0, 1.3, 0);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.52, 18), M.red); bucket.position.set(-0.1, 3.5, 0.2); scene.add(bucket);
  // flash sprite
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0 }));
  flash.position.set(0, 1.6, 1); scene.add(flash);
  const drops = bubblesFX(70, { x: 4.2, y: 2.4, z: 2.4 }, 41); drops.position.set(0, 0.2, 0.4); scene.add(drops);
  const camera = baseCam(38);
  return { scene, camera, update(lt, dur) { const fl = Math.exp(-Math.pow((lt - dur * 0.3) / (dur * 0.12), 2)); flash.scale.setScalar(0.6 + fl * 6); flash.material.opacity = 0.85 * fl; drops.userData.update(lt * 1.6); camera.position.set(0.2, 2.4, 8.0); camera.lookAt(0, 1.7, 0); } };
}

/* 19-21,29: aquarium tunnel entrance / interior (shared builder) */
function tunnelSet(opt) {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand);
  // deck / stairs
  box(scene, new THREE.BoxGeometry(5, 0.3, 14), M.concrete, 0, 0.15, 5);
  // arch structure: big block with tunnel arch hole (approx with ring segments)
  const R = opt.R || 2.1, cx = 0, cz = -1.5;
  const ringMat = opt.dark ? M.steelDark : M.concrete;
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * (i / 16); const x = Math.cos(a) * R, y = Math.sin(a) * R;
    if (opt.flat) continue;
    box(scene, new THREE.BoxGeometry(0.42, 0.42, 1.2), ringMat, cx + x, y + 0.3, cz);
  }
  if (opt.flat) box(scene, new THREE.BoxGeometry(R * 2.4, 0.5, 1.2), ringMat, 0, R + 0.3, cz);
  // tunnel interior (dark)
  const inner = new THREE.Mesh(new THREE.CircleGeometry(R * 0.98, 28), new THREE.MeshBasicMaterial({ color: opt.dark ? 0x05080c : 0x0b1c28 }));
  inner.position.set(cx, R * 0.35 + 0.3, cz - 0.4); scene.add(inner);
  // side walls
  box(scene, new THREE.BoxGeometry(R * 0.9, opt.flat ? 1.2 : R * 1.8, 1.2), ringMat, -(R + R * 0.45), (opt.flat ? 0.9 : R), cz);
  box(scene, new THREE.BoxGeometry(R * 0.9, opt.flat ? 1.2 : R * 1.8, 1.2), ringMat, (R + R * 0.45), (opt.flat ? 0.9 : R), cz);
  // water ceiling (aquarium above)
  const sea = new THREE.Mesh(new THREE.BoxGeometry(22, 4, 12), M.water); sea.position.set(0, (opt.flat ? R + 2.6 : R + 2.2), -3.5); scene.add(sea);
  if (opt.whale) { const wh = whale({ len: 12, rad: 1.5 }); wh.position.set(-1, (opt.flat ? R + 2.4 : R + 2.2), -3.2); scene.add(wh); scene.userData.whale = wh; }
  if (opt.fish) { const sch = fishSchool(18, 2.6, 0xf0b23a); sch.position.set(0, (opt.flat ? R + 1.6 : R + 1.4), -2); scene.add(sch); scene.userData.sch = sch; }
  // people
  const ppl = [];
  if (opt.people) {
    const cols = [0xf2efe6, 0xe9e3d0, 0x2f6fb0, 0x3f8f5a, 0xf2b233, 0x2a2a2e];
    const xs = opt.people;
    for (let i = 0; i < xs.length; i++) ppl.push(person(scene, xs[i], 0.3, 5.4 - i * 0.5, cols[i % cols.length], 0.95 - i * 0.06, 0, (i - 1) * 0.08));
  }
  if (opt.arrows) { const list = []; for (let i = 0; i < 7; i++) { const a = Math.PI * (0.15 + 0.7 * i / 6); list.push({ x: Math.cos(a) * (R + 1.1), y: Math.sin(a) * (R + 1.1) + 0.3, z: cz + 0.4, len: 1.5, dir: [-Math.cos(a), -Math.sin(a), 0], r: 0.15 }); } arrows(scene, list); }
  const camera = baseCam(opt.fov || 42);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      if (scene.userData.whale) { const w = scene.userData.whale; w.userData.tail.rotation.y = Math.sin(lt * 1.8) * 0.35; w.position.x = -1 + lerp(-4, 4, sm(lt, 0, dur)); }
      if (scene.userData.sch) scene.userData.sch.userData.update(lt, 0, (opt.flat ? R + 1.6 : R + 1.4), -2);
      camera.position.set(opt.camX || 0, opt.camY || 2.4, (opt.camZ || 11) - u * (opt.dolly || 1)); camera.lookAt(0, opt.lookY || 1.9, cz);
    }
  };
}
function sFlatRoof() { return tunnelSet({ flat: true, fish: true, people: [-1.3, -0.5, 0.4], camY: 2.6, camZ: 11.5, lookY: 2.0, R: 2.2 }); }
function sArchBend() { return tunnelSet({ arrows: true, flat: false, fish: true, people: [-0.8, 0, 0.8], camY: 2.4, camZ: 12, lookY: 2.2, R: 2.1 }); }
function sTunnel48() { return tunnelSet({ flat: false, fish: true, people: [-1.2, -0.4, 0.4, 1.2], camY: 2.2, camZ: 10.4, lookY: 1.9, R: 2.0, dark: false, dolly: 1.4 }); }
function sTunnelDark() { return tunnelSet({ flat: false, dark: true, people: [-0.9, 0, 0.9], camY: 2.0, camZ: 9.4, lookY: 1.7, R: 2.0, fov: 44 }); }

/* 22. globe — earth with a marker, slowly turning */
function sGlobe() {
  const scene = new THREE.Scene();
  scene.background = c3(0.02, 0.06, 0.16);
  scene.add(new THREE.AmbientLight(0xbfd8ff, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(4, 3, 5); scene.add(sun);
  const t = cv(512, 256, (g, w, h) => {
    g.fillStyle = '#1d5f9c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4a8f58';
    const blobs = [[70, 60, 46, 34], [120, 150, 30, 42], [250, 70, 40, 30], [260, 130, 26, 38], [380, 150, 34, 26], [420, 80, 44, 30], [200, 60, 20, 16]];
    for (const [x, y, rx, ry] of blobs) { g.beginPath(); g.ellipse(x, y, rx, ry, 0.2, 0, 6.3); g.fill(); }
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(3, 48, 36), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
  earth.rotation.z = 0.35; scene.add(earth);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(3.1, 32, 24), new THREE.MeshBasicMaterial({ color: 0x6fb8ff, transparent: true, opacity: 0.12 })); scene.add(halo);
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 24), new THREE.MeshBasicMaterial({ color: 0xfff2a8, side: THREE.DoubleSide })); mark.position.set(0.9, 1.2, 2.7); scene.add(mark);
  const camera = baseCam(38);
  return { scene, camera, update(lt, dur) { earth.rotation.y = 0.8 + lt * 0.18; halo.rotation.y = earth.rotation.y; mark.lookAt(camera.position); mark.scale.setScalar(1 + Math.sin(lt * 4) * 0.15); camera.position.set(0, 0, 10.4); camera.lookAt(0, 0, 0); } };
}

/* 23. plane — airliner in the clouds */
function sPlane() {
  const scene = new THREE.Scene(); const M = mats(); scene.background = c3(0.67, 0.85, 0.95);
  scene.fog = new THREE.Fog(0xd8eef8, 30, 90);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbcd6e6, 1.1));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.8); sun.position.set(3, 8, 4); scene.add(sun);
  // clouds
  const r = rndFn(31);
  for (let i = 0; i < 12; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(1.2 + r() * 1.6, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })); c.position.set((r() - 0.5) * 22, -2 + r() * 5, -6 - r() * 20); c.scale.set(1.4, 0.6, 1); scene.add(c); }
  const p = new THREE.Group(); scene.add(p);
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 });
  box(p, new THREE.CylinderGeometry(0.55, 0.55, 7.4, 18), white, 0, 0, 0, 0, 0, Math.PI / 2);
  box(p, new THREE.SphereGeometry(0.55, 16, 12), white, 3.7, 0, 0);
  box(p, new THREE.ConeGeometry(0.55, 1.4, 16), white, -4.4, 0.1, 0, 0, 0, Math.PI / 2);
  box(p, new THREE.BoxGeometry(1.1, 0.18, 7.2), white, 0.3, 0.1, 0);
  box(p, new THREE.BoxGeometry(0.7, 1.4, 0.16), white, -3.6, 0.8, 0);
  box(p, new THREE.BoxGeometry(0.5, 0.9, 4.6), white, -3.6, 0.3, 0);
  for (const z of [-2.2, 2.2]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.3, 12), M.steelDark); e.rotation.x = Math.PI / 2; e.position.set(0.9, -0.45, z); p.add(e); }
  box(p, new THREE.BoxGeometry(2.6, 0.06, 0.5), new THREE.MeshStandardMaterial({ color: 0x2b6ea8, roughness: 0.4 }), 0.2, 0.56, 0);
  const camera = baseCam(40);
  return { scene, camera, update(lt, dur) { const u = clamp01(lt / dur); p.position.set(lerp(-7, 5, u), 1.2 + Math.sin(lt * 1.6) * 0.15, 0); p.rotation.z = Math.sin(lt * 1.4) * 0.05; p.rotation.y = Math.PI; p.rotation.y = 0.1; camera.position.set(0, 1.4, 12); camera.lookAt(p.position.x * 0.5, 1.2, 0); } };
}

/* 24. dirty_water — water in tank turns murky, fish swimming */
function sDirtyWater() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand); city(scene, { seed: 33, n: 5, z: -30, hMin: 8, hVar: 8, span: 28 });
  // big tank interior seen from front: glass box with greenish water
  const tw = 4.4, th = 5.0, td = 1.4;
  box(scene, new THREE.BoxGeometry(tw, 0.05, td), M.steelDark, 0, 0.03, 0);
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x4aa9b8, roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false });
  const water = box(scene, new THREE.BoxGeometry(tw - 0.1, th * 0.86, td - 0.1), waterMat, 0, th * 0.43, 0);
  const wh = whale({ len: 2.4, rad: 0.33 }); wh.position.set(-0.3, th * 0.55, 0); scene.add(wh);
  const sch = fishSchool(12, 1.0, 0xf08a2a); sch.position.set(0.2, th * 0.6, 0); scene.add(sch);
  const dirt = bubblesFX(80, { x: tw - 0.3, y: th * 0.85, z: td - 0.3 }, 55); dirt.position.set(0, 0.1, 0); scene.add(dirt);
  const camera = baseCam(40);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      waterMat.color.setRGB(lerp(0.25, 0.42, u), lerp(0.62, 0.5, u), lerp(0.72, 0.38, u));
      waterMat.opacity = lerp(0.4, 0.78, u);
      wh.userData.tail.rotation.y = Math.sin(lt * 2) * 0.4; wh.position.x = -0.6 + u * 0.9;
      sch.userData.update(lt, 0.3, th * 0.62, 0);
      dirty2(dirt, u, lt);
      camera.position.set(0, 2.6, 11.2 - u * 0.5); camera.lookAt(0, 2.4, 0);
    }
  };
  function dirty2(d, u, lt) { d.visible = u > 0.25; d.userData.update(lt * 0.7); }
}

/* 25. pumps_sand — pipes, pump and sand filter tank */
function sPumpsSand() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.concrete);
  const wall = box(scene, new THREE.BoxGeometry(22, 9, 0.4), M.concreteDark, 0, 4.5, -3.6);
  // big pipe along wall
  box(scene, new THREE.CylinderGeometry(0.5, 0.5, 16, 18), M.steel, 0, 5.4, -2.6, 0, 0, Math.PI / 2);
  box(scene, new THREE.CylinderGeometry(0.5, 0.5, 3, 18), M.steel, 3.4, 4.0, -2.6);
  // pump
  const pump = new THREE.Group(); pump.position.set(-3.4, 0.9, -0.2); scene.add(pump);
  box(pump, new THREE.CylinderGeometry(0.62, 0.62, 1.0, 20), M.blue, 0, 0, 0, 0, 0, Math.PI / 2);
  const blade = new THREE.Group(); blade.position.x = 0.56; pump.add(blade);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.16), M.white); b.position.y = 0.25 * Math.cos(i * Math.PI / 2); b.position.z = 0.25 * Math.sin(i * Math.PI / 2); b.rotation.x = i * Math.PI / 2; blade.add(b); }
  // sand tank
  const tank = new THREE.Group(); tank.position.set(2.2, 0, -0.2); scene.add(tank);
  box(tank, new THREE.CylinderGeometry(1.35, 1.35, 4.2, 22, 1, true), M.acrylic, 0, 2.4, 0);
  box(tank, new THREE.CylinderGeometry(1.35, 1.35, 0.16, 22), M.steel, 0, 4.55, 0);
  box(tank, new THREE.CylinderGeometry(1.35, 1.35, 0.16, 22), M.steel, 0, 0.35, 0);
  box(tank, new THREE.CylinderGeometry(1.28, 1.28, 1.1, 22), M.sandWet, 0, 1.0, 0);
  box(tank, new THREE.CylinderGeometry(1.28, 1.28, 0.9, 22), M.sand, 0, 2.0, 0);
  const bub = bubblesFX(40, { x: 2.0, y: 1.0, z: 2.0 }, 61); bub.position.set(2.2, 0.6, -0.2); scene.add(bub);
  // elbow pipe from big pipe into tank
  box(scene, new THREE.CylinderGeometry(0.42, 0.42, 2.0, 16), M.steel, 2.2, 5.6, -1.6, 0.6, 0, 0);
  const camera = baseCam(42);
  return {
    scene, camera,
    update(lt, dur) {
      blade.rotation.x = lt * 9; bub.userData.update(lt * 1.6);
      camera.position.set(0.2, 2.6, 11.6 - clamp01(lt / dur) * 0.6); camera.lookAt(0, 2.1, -1);
    }
  };
}

/* 26. bubbles — vertical bubble column / foam in a glass cylinder */
function sBubbles() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.concrete);
  box(scene, new THREE.BoxGeometry(26, 9, 0.4), M.concreteDark, 0, 4.5, -4.4);
  box(scene, new THREE.CylinderGeometry(0.4, 0.4, 22, 14), M.steelDark, 0, 6.6, -3.8, 0, 0, Math.PI / 2);
  // glass cylinder
  const R = 1.55, Hc = 4.6; const cyl = new THREE.Group(); cyl.position.set(0, 0, 0); scene.add(cyl);
  box(cyl, new THREE.CylinderGeometry(R, R, Hc, 26, 1, true), M.acrylic, 0, Hc / 2 + 0.35, 0);
  box(cyl, new THREE.TorusGeometry(R, 0.09, 10, 30), M.steelDark, 0, Hc + 0.35, 0, Math.PI / 2, 0, 0);
  box(cyl, new THREE.TorusGeometry(R, 0.09, 10, 30), M.steelDark, 0, 0.35, 0, Math.PI / 2, 0, 0);
  // foam top
  const foam = box(cyl, new THREE.CylinderGeometry(R - 0.1, R - 0.1, 0.5, 24), M.foam, 0, Hc - 0.1, 0);
  // bubbles column instanced
  const N = 150; const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshStandardMaterial({ color: 0xf2fbff, roughness: 0.2, transparent: true, opacity: 0.85 }), N); im.frustumCulled = false; cyl.add(im);
  const r = rndFn(71); const arr = []; for (let i = 0; i < N; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * (R - 0.22); arr.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, y: r() * Hc, sp: 0.5 + r() * 1.3, s: 0.5 + r() * 1.1 }); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  const camera = baseCam(42);
  return {
    scene, camera,
    update(lt, dur) {
      for (let i = 0; i < N; i++) { const p = arr[i]; const y = 0.45 + ((p.y + lt * p.sp) % (Hc - 0.6)); v.set(p.x + Math.sin(lt * 2 + i) * 0.04, y, p.z); s3.setScalar(p.s); m4.compose(v, q, s3); im.setMatrixAt(i, m4); }
      im.instanceMatrix.needsUpdate = true;
      foam.position.y = Hc - 0.15 + Math.sin(lt * 3) * 0.04;
      camera.position.set(0.2, 2.6, 11.4 - clamp01(lt / dur) * 0.5); camera.lookAt(0, 2.6, 0);
    }
  };
}

/* 27. pump_cycle — cutaway: tank above ground + pumps/sand filter below, cycle arrows */
function sPumpCycle() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand);
  // building/tank on top-left
  box(scene, new THREE.BoxGeometry(10, 3.2, 6), M.concrete, -2.5, 1.6 + 3.4, -2.4);
  const water = box(scene, new THREE.BoxGeometry(7.4, 2.2, 4.4), M.water, -2.2, 3.0 + 3.4, -2.4);
  const wh = whale({ len: 3.4, rad: 0.42 }); wh.position.set(-2.2, 3.6 + 3.4, -2.4); scene.add(wh);
  // ground slab cut
  box(scene, new THREE.BoxGeometry(24, 0.3, 8), M.sandWet, 0, 3.35, 1.0);
  // underground: sand tank + pump
  box(scene, new THREE.CylinderGeometry(1.2, 1.2, 3.6, 18, 1, true), M.acrylic, 3.4, 1.5, 2.2);
  box(scene, new THREE.CylinderGeometry(1.15, 1.15, 1.2, 18), M.sandWet, 3.4, 0.5, 2.2);
  box(scene, new THREE.CylinderGeometry(1.15, 1.15, 1.2, 18), M.sand, 3.4, 1.7, 2.2);
  box(scene, new THREE.CylinderGeometry(0.5, 0.5, 0.9, 16), M.blue, -3.2, 0.9, 3.0, 0, 0, Math.PI / 2);
  // pipes
  box(scene, new THREE.CylinderGeometry(0.2, 0.2, 8, 12), M.steel, 0, 1.0, 2.6, 0, 0, Math.PI / 2);
  box(scene, new THREE.CylinderGeometry(0.2, 0.2, 3.6, 12), M.steel, 3.4, 3.0, 2.2);
  // cycle arrows
  arrows(scene, [{ x: -1.2, y: 4.6, z: 0.8, len: 1.4, dir: [1, 0, 0] }, { x: 2.2, y: 3.8, z: 1.8, len: 1.3, dir: [0, -1, 0] }, { x: -3.6, y: 1.9, z: 3.2, len: 1.3, dir: [-1, 0, 0] }]);
  const camera = baseCam(42);
  return {
    scene, camera,
    update(lt, dur) {
      wh.userData.tail.rotation.y = Math.sin(lt * 1.8) * 0.35;
      camera.position.set(0.6, 4.4, 13.6 - clamp01(lt / dur) * 0.6); camera.lookAt(0, 2.8, 0);
    }
  };
}

/* 28. water_rise — closeup: water level rises against the acrylic panel, pressure arrow */
function sWaterRise() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand);
  box(scene, new THREE.BoxGeometry(3.4, 12, 4), M.concrete, 2.6, 6, 0);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 11, 3), M.acrylic); plate.position.set(0.6, 5.5, 0); scene.add(plate);
  box(scene, new THREE.BoxGeometry(0.5, 11, 3), M.rubber, 0.25, 5.5, 0);
  const water = new THREE.Mesh(new THREE.BoxGeometry(3.6, 12, 3), new THREE.MeshPhysicalMaterial({ color: 0x2f9bc6, roughness: 0.1, transparent: true, opacity: 0.62, depthWrite: false })); scene.add(water);
  // bubbles
  const bub = bubblesFX(40, { x: 2.4, y: 9, z: 2.2 }, 81); bub.position.set(-1.6, 0.2, 0); scene.add(bub);
  arrows(scene, [{ x: -1.4, y: 5.2, z: 0.4, len: 2.0, dir: [1, 0, 0], r: 0.24 }]);
  const camera = baseCam(42);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      const h = lerp(2.2, 10.5, sm(lt, 0, dur));
      water.scale.y = h / 12; water.position.set(-0.9, h / 2, 0);
      bub.userData.update(lt * 1.4);
      camera.position.set(-0.4, 5.0, 11.8 - u * 0.5); camera.lookAt(0, 5.2, 0);
    }
  };
}

/* 30. whale_pass — whale passes over the tunnel: belly + fish above, people below */
function sWhalePass() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene);
  ground(scene, M.sand);
  // tunnel opening background
  const tg = new THREE.Group(); scene.add(tg);
  box(tg, new THREE.BoxGeometry(20, 0.5, 8), M.concrete, 0, 0.25, -0.5);
  const ring = new THREE.Group(); tg.add(ring);
  for (let i = 0; i <= 14; i++) { const a = Math.PI * (i / 14); box(ring, new THREE.BoxGeometry(0.5, 0.5, 1.2), M.concrete, Math.cos(a) * 2.3, Math.sin(a) * 2.3 + 0.4, -3.2); }
  const dark = new THREE.Mesh(new THREE.CircleGeometry(2.25, 30), new THREE.MeshBasicMaterial({ color: 0x0a1620 })); dark.position.set(0, 2.0, -3.7); tg.add(dark);
  person(tg, -0.8, 0.5, 0.4, 0xf2efe6, 1.05, 0, 0.1); person(tg, 0.1, 0.5, 0.6, 0x2f6fb0, 0.95, 0, 0); person(tg, 1.0, 0.5, 0.5, 0x3f8f5a, 0.9, 0, -0.1);
  // giant whale above, seen from below: big ellipsoid belly
  const belly = new THREE.Mesh(new THREE.SphereGeometry(6.4, 32, 24), new THREE.MeshStandardMaterial({ map: TX.whaleSkinTex(), roughness: 0.55 }));
  belly.scale.set(1.0, 0.55, 1.6); belly.position.set(0, 8.4, -4.5); scene.add(belly);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(1.0, 4.0, 8), new THREE.MeshStandardMaterial({ color: 0x2c5d78, roughness: 0.55 })); fin.position.set(-3.9, 6.0, -3.4); fin.rotation.z = 0.9; scene.add(fin);
  const fin2 = fin.clone(); fin2.position.x = 3.9; fin2.rotation.z = -0.9; scene.add(fin2);
  const sch = fishSchool(12, 3.0, 0xe8d15a); scene.add(sch);
  const camera = baseCam(44);
  return {
    scene, camera,
    update(lt, dur) {
      const u = clamp01(lt / dur);
      belly.position.z = lerp(-9, 1.5, sm(lt, 0, dur)); belly.position.x = Math.sin(lt * 0.7) * 0.8;
      fin.position.z = belly.position.z + 1.1; fin.position.x = -3.9 + belly.position.x; fin2.position.z = belly.position.z + 1.1; fin2.position.x = 3.9 + belly.position.x;
      const s = 1 + 0.06 * Math.sin(lt * 9); sch.userData.update(lt, 0, 7.4, -3);
      camera.position.set(0, 1.6, 8.4); camera.lookAt(0, 3.2, -2.5);
    }
  };
}

/* 31. building_cutaway — building with the ocean tank inside */
function sBuildingCutaway() {
  const scene = new THREE.Scene(); const M = mats(); daylight(scene, { bg: undefined });
  ground(scene, M.sand); city(scene, { seed: 41, n: 7, z: -36, hMin: 12, hVar: 16, span: 30 });
  // building shell with a big glass room
  box(scene, new THREE.BoxGeometry(12, 3.0, 7), M.concrete, 0, 1.5, -1.5);
  box(scene, new THREE.BoxGeometry(12, 1.0, 7), M.concrete, 0, 8.2, -1.5);
  box(scene, new THREE.BoxGeometry(1.0, 5.0, 7), M.concrete, -5.6, 5.6, -1.5);
  box(scene, new THREE.BoxGeometry(1.0, 5.0, 7), M.concrete, 5.6, 5.6, -1.5);
  box(scene, new THREE.BoxGeometry(11, 4.4, 0.2), M.glass, 0, 5.4, 1.9);
  box(scene, new THREE.BoxGeometry(10.4, 4.2, 5.4), M.water, 0, 5.4, -1.6);
  const wh = whale({ len: 6.4, rad: 0.8 }); wh.position.set(0, 5.5, -1.6); scene.add(wh);
  // street furniture
  box(scene, new THREE.BoxGeometry(2.2, 0.5, 0.8), M.steelDark, -3.4, 0.25, 4.2);
  person(scene, 3.9, 0, 3.6, 0x2f6fb0, 0.95, 0, 0.3); person(scene, 4.9, 0, 3.8, 0x3f8f5a, 0.9, 0, 0.4);
  const camera = baseCam(40);
  return { scene, camera, update(lt, dur) { wh.userData.tail.rotation.y = Math.sin(lt * 2) * 0.4; wh.position.x = Math.sin(lt * 0.5) * 1.2; camera.position.set(0.4, 4.6, 15.4 - clamp01(lt / dur) * 0.8); camera.lookAt(0, 4.4, -1); } };
}

/* 32. outro — whale & fish swimming in blue water (clean end frame) */
function sOutro() {
  const scene = new THREE.Scene();
  scene.background = c3(0.16, 0.45, 0.66); scene.fog = new THREE.Fog(0x2e6d95, 10, 44);
  scene.add(new THREE.HemisphereLight(0xdff4ff, 0x123a52, 1.1));
  const sun = new THREE.DirectionalLight(0xd8f2ff, 1.4); sun.position.set(2, 10, 5); scene.add(sun);
  const wh = whale({ len: 10, rad: 1.2 }); wh.position.set(1.5, 3.4, 0); scene.add(wh);
  const sch = fishSchool(16, 3.2, 0xf0b23a); scene.add(sch);
  const bub = bubblesFX(30, { x: 8, y: 5, z: 3 }, 91); scene.add(bub);
  const camera = baseCam(36);
  return {
    scene, camera,
    update(lt, dur) {
      wh.position.x = 1.8 + Math.sin(lt * 0.5) * 1.2; wh.position.y = 3.4 + Math.sin(lt * 0.9) * 0.2;
      wh.userData.tail.rotation.y = Math.sin(lt * 1.9) * 0.42;
      sch.userData.update(lt, -1.5, 4.4, 1); bub.userData.update(lt * 0.8);
      camera.position.set(0, 3.0, 11.6); camera.lookAt(0.4, 3.4, 0);
    }
  };
}
