// ARENA LIVE v2 — 3D world (three.js): stadium, real player photo cards, real club crests,
// flying trophy piles, golden balls/boots, moving crowd, floodlight flicker, sparks & confetti.
import * as THREE from 'three';
import { DUR, SHOTS, POPS, POP_GAP, shotIndexAt, scoreInfo, scoreEvents, popCounts, popTimes, clamp, smoothstep, easeOut, easeOutCubic, easeInOutCubic, easeOutBack } from './timeline.js';

export const W = 1080, H = 1920;
export const RTL_FONT = '"Cairo", "CairoLocal", "Noto Kufi Arabic", "Tajawal", "Segoe UI", Arial, sans-serif';

// ---------- small helpers ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function ctex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function M(color, o) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.62, metalness: 0.0 }, o || {})); }
function lerp(a, b, k) { return a + (b - a) * k; }
function roundRect(x, rx, ry, w, h, r) {
  x.beginPath(); x.moveTo(rx + r, ry); x.arcTo(rx + w, ry, rx + w, ry + h, r); x.arcTo(rx + w, ry + h, rx, ry + h, r); x.arcTo(rx, ry + h, rx, ry, r); x.arcTo(rx, ry, rx + w, ry, r); x.closePath();
}
function pulse(t, t0, dur) { const x = t - t0; if (x < 0 || x > dur) return 0; return Math.sin(Math.PI * x / dur); }
function decayPulse(t, t0, k) { const x = t - t0; if (x < 0) return 0; return Math.exp(-x * k); }

// =========================================================================
//  WORLD
// =========================================================================
export function buildWorld(assets) {
  assets = assets || { crests: {}, players: {} };
  const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: false });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 400);

  // ---- lights ----
  scene.add(new THREE.AmbientLight(0xcfd8ff, 0.42));
  const hemi = new THREE.HemisphereLight(0xa8b4ff, 0x35582a, 0.62); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.05);
  sun.position.set(7, 13, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -6.5; sun.shadow.camera.right = 6.5;
  sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -1.5;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 45;
  sun.shadow.bias = -0.0006; sun.shadow.radius = 3;
  scene.add(sun);

  // ---- sky ----
  const skyTex = ctex(512, 1024, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.00, '#04061c'); g.addColorStop(0.18, '#0c1038'); g.addColorStop(0.33, '#231a5c');
    g.addColorStop(0.44, '#5b2a72'); g.addColorStop(0.492, '#d4576f'); g.addColorStop(0.512, '#ff8a5c');
    g.addColorStop(0.56, '#ff9d5e'); g.addColorStop(0.70, '#ffb46a'); g.addColorStop(1.0, '#ffb46a');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 420; i++) {
      const sy = r() * 430, sx = r() * w, rad = 0.5 + r() * 1.4, a = 0.35 + r() * 0.6;
      x.fillStyle = `rgba(255,255,255,${a})`; x.beginPath(); x.arc(sx, sy, rad, 0, 6.3); x.fill();
    }
    const gl = x.createRadialGradient(256, 520, 10, 256, 520, 300);
    gl.addColorStop(0, 'rgba(255,170,110,0.55)'); gl.addColorStop(1, 'rgba(255,170,110,0)');
    x.fillStyle = gl; x.fillRect(0, 330, w, 380);
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, toneMapped: false }));
  scene.add(sky);

  // ---- distant mountains ----
  const mtnTex = ctex(1024, 256, (x, w, h) => {
    const r = rng(21);
    x.clearRect(0, 0, w, h);
    for (let layer = 0; layer < 2; layer++) {
      x.beginPath(); x.moveTo(0, h);
      let y = h * (0.55 - layer * 0.14);
      for (let px = 0; px <= w; px += 32) {
        y += (r() - 0.5) * 46; y = Math.max(h * 0.18, Math.min(h * 0.72, y));
        x.lineTo(px, y);
      }
      x.lineTo(w, h); x.closePath();
      x.fillStyle = layer === 0 ? 'rgba(92,54,120,0.85)' : 'rgba(58,32,86,0.95)';
      x.fill();
    }
  });
  const mtn = new THREE.Mesh(new THREE.PlaneGeometry(260, 30), new THREE.MeshBasicMaterial({ map: mtnTex, transparent: true, depthWrite: false, toneMapped: false }));
  mtn.position.set(0, 8.5, -98); scene.add(mtn);

  // ---- pitch ----
  const pitchTex = ctex(1024, 1024, (x, w, h) => {
    for (let i = 0; i < 12; i++) {
      x.fillStyle = i % 2 ? '#1e7639' : '#22823f';
      x.fillRect(i * w / 12, 0, w / 12 + 1, h);
    }
    const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,10,0,0.35)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(235,255,240,0.85)'; x.lineWidth = 5; x.lineJoin = 'round';
    const zToY = (z) => (z + 66) / 100 * h;
    const xl = 0.10 * w, xr = 0.90 * w, yFar = zToY(-30), yNear = zToY(14);
    x.strokeRect(xl, yFar, xr - xl, yNear - yFar);
    const yc = zToY(-8);
    x.beginPath(); x.moveTo(xl, yc); x.lineTo(xr, yc); x.stroke();
    x.beginPath(); x.ellipse(w / 2, yc, 0.115 * w, 0.115 * w * 100 / 70 * 1.0 * 0.62, 0, 0, 6.3); x.stroke();
    const yBox = zToY(-24);
    x.strokeRect(w * 0.26, yFar, w * 0.48, yBox - yFar);
    x.strokeRect(w * 0.38, yFar, w * 0.24, (yBox - yFar) * 0.55);
  });
  const pitchMat = new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.85, metalness: 0.0 });
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(70, 100), pitchMat);
  pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, 0, -16); pitch.receiveShadow = true; scene.add(pitch);

  // ---- stands + crowd texture ----
  const crowdTex = ctex(256, 128, (x, w, h) => {
    x.fillStyle = '#141a40'; x.fillRect(0, 0, w, h);
    const r = rng(99);
    const cols = ['#f48fb1', '#ffd54f', '#e8e8f0', '#64b5f6', '#ff8a65', '#b39ddb', '#4db6ac'];
    for (let row = 0; row < 8; row++) {
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, row * 16 + 12, w, 3);
      for (let c = 0; c < 42; c++) {
        x.fillStyle = cols[Math.floor(r() * cols.length)];
        x.beginPath(); x.arc(c * 6.2 + 3, row * 16 + 8, 2.4, 0, 6.3); x.fill();
      }
    }
  });
  crowdTex.wrapS = crowdTex.wrapT = THREE.RepeatWrapping; crowdTex.repeat.set(14, 2.4);
  const standMat = new THREE.MeshStandardMaterial({ map: crowdTex, roughness: 0.9 });
  const backStand = new THREE.Mesh(new THREE.BoxGeometry(150, 7, 5), [M(0x101638), M(0x101638), M(0x0d1230), M(0x0d1230), standMat, M(0x101638)]);
  backStand.position.set(0, 3.5, -58); scene.add(backStand);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(154, 1.0, 8), M(0x0b0f2a, { roughness: 0.7 }));
  roof.position.set(0, 7.2, -57); scene.add(roof);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(70, 7.4, 4), [M(0x101638), standMat, M(0x0d1230), M(0x0d1230), M(0x101638), M(0x101638)]);
    side.position.set(sx * 46, 3.7, -22); side.rotation.y = sx * -0.5; scene.add(side);
    const sroof = new THREE.Mesh(new THREE.BoxGeometry(74, 0.9, 6), M(0x0b0f2a));
    sroof.position.set(sx * 46, 7.6, -22); sroof.rotation.y = sx * -0.5; scene.add(sroof);
  }
  // flags on the back stand
  const flagCols = [0x5fc8ff, 0xffffff, 0xffd23f, 0xff6b6b, 0x7ad0a0, 0xff9f43];
  const flagMeshes = [];
  for (let i = 0; i < 26; i++) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ color: flagCols[i % flagCols.length], side: THREE.DoubleSide, toneMapped: false }));
    fl.position.set(-60 + i * 4.8, 8.1, -54.5); scene.add(fl);
    flagMeshes.push({ mesh: fl, i });
  }

  // ---- floodlight towers (flicker) ----
  const glowTex = ctex(256, 256, (x, w, h) => {
    const g = x.createRadialGradient(128, 128, 4, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,246,214,0.95)'); g.addColorStop(0.25, 'rgba(255,228,170,0.55)');
    g.addColorStop(0.6, 'rgba(255,200,130,0.16)'); g.addColorStop(1, 'rgba(255,190,120,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc, toneMapped: false });
  const floodGlows = [];
  let fti = 0;
  for (const [tx, tz, th] of [[-8.5, -36, 7.6], [8.5, -36, 7.6], [-27, -52, 12], [27, -52, 12]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, th, 10), M(0x23283f, { roughness: 0.6 }));
    pole.position.set(tx, th / 2, tz); scene.add(pole);
    const head = new THREE.Group(); head.position.set(tx, th + 0.6, tz); scene.add(head);
    head.lookAt(0, 3, 6);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.9, 0.5), M(0x1b2038));
    head.add(panel);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), lampMat);
      lamp.position.set(-1.6 + c * 0.8, -0.42 + r * 0.84, 0.28); head.add(lamp);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe6b0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.95, toneMapped: false }));
    glow.scale.set(11, 11, 1); glow.position.set(tx, th + 0.6, tz + 0.6); scene.add(glow);
    floodGlows.push({ sprite: glow, phase: fti * 1.7, bx: tx }); fti++;
  }
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9f6a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.35, toneMapped: false }));
  haze.scale.set(190, 48, 1); haze.position.set(0, 4.5, -78); scene.add(haze);

  // ---- goal ----
  const goal = new THREE.Group(); goal.position.set(0, 0, -8.5); scene.add(goal);
  const postMat = M(0xf2f6ff, { roughness: 0.4 });
  for (const sx of [-2.3, 2.3]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.75, 10), postMat); p.position.set(sx, 0.875, 0); goal.add(p);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.6, 10), postMat); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.75, 0); goal.add(bar);
  const netTex = ctex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 2; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 16); x.lineTo(w, i * 16); x.stroke(); } });
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(8, 3);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.75), new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  net.position.set(0, 0.875, -1.25); goal.add(net);
  const netTop = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.3), new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  netTop.rotation.x = -Math.PI / 2 + 0.22; netTop.position.set(0, 1.78, -0.6); goal.add(netTop);

  // ---- pedestals (trophy towers) ----
  function pedStack(side, cols) {
    const g = new THREE.Group();
    const dims = [[1.55, 0.52, 0.85], [1.22, 0.5, 0.72], [0.95, 0.5, 0.6]];
    let y = 0;
    for (let i = 0; i < 3; i++) {
      const [w, h, d] = dims[i];
      const cx = side * (2.24 - i * 0.13);
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(cols[i], { roughness: 0.55 }));
      box.position.set(cx, y + h / 2, -0.62); box.castShadow = true; box.receiveShadow = true; g.add(box);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.06, d + 0.06), M(cols[i] + 0x101018, { roughness: 0.45 }));
      slab.position.set(cx, y + h + 0.01, -0.62); g.add(slab);
      y += h + 0.05;
    }
    return g;
  }
  scene.add(pedStack(-1, [0x1a357f, 0x21439a, 0x2a52b5]));
  scene.add(pedStack(1, [0x5f1024, 0x74152e, 0x8a1b39]));

  // =========================================================================
  //  REAL CLUB CRESTS (shields)
  // =========================================================================
  const CREST_STYLE = {
    bar: { bg: '#a50044', accent: '#004d98' }, psg: { bg: '#0c2a63', accent: '#da291c' },
    mia: { bg: '#f7b5cd', accent: '#111111' }, arg: { bg: '#75aadb', accent: '#ffffff' },
    rm: { bg: '#f4f6fb', accent: '#1f4fa0' }, mu: { bg: '#d81f26', accent: '#f9e07a' },
    juv: { bg: '#141414', accent: '#ffffff' }, por: { bg: '#046a38', accent: '#da291c' },
    ahl: { bg: '#0e7a3c', accent: '#ffffff' },
  };
  const crestTexCache = {};
  function crestTexture(kind) {
    if (crestTexCache[kind]) return crestTexCache[kind];
    const t = ctex(320, 384, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      const shield = () => {
        x.beginPath(); x.moveTo(22, 18); x.lineTo(w - 22, 18); x.lineTo(w - 22, h * 0.56);
        x.quadraticCurveTo(w - 26, h - 52, w / 2, h - 16); x.quadraticCurveTo(26, h - 52, 22, h * 0.56); x.closePath();
      };
      x.save(); shield();
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#f4ecd4'); g.addColorStop(1, '#d6c184');
      x.fillStyle = g; x.fill(); x.clip();
      const rg = x.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h * 0.42, w * 0.62);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(225,208,158,0.6)'); x.fillStyle = rg; x.fillRect(0, 0, w, h);
      const img = assets.crests && assets.crests[kind];
      if (img && img.width) {
        const pad = 40; const availW = w - 2 * pad, availH = h * 0.76;
        const s = Math.min(availW / img.width, availH / img.height);
        const dw = img.width * s, dh = img.height * s;
        x.drawImage(img, (w - dw) / 2, h * 0.47 - dh / 2, dw, dh);
      } else {
        const st = CREST_STYLE[kind] || { bg: '#223', accent: '#fff' };
        x.fillStyle = st.bg; x.beginPath(); x.arc(w / 2, h * 0.44, 92, 0, 6.3); x.fill();
        x.fillStyle = st.accent; x.lineWidth = 10; x.strokeStyle = st.accent; x.beginPath(); x.arc(w / 2, h * 0.44, 92, 0, 6.3); x.stroke();
        x.fillStyle = '#fff'; x.font = '900 60px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(kind.toUpperCase(), w / 2, h * 0.45);
      }
      x.restore();
      x.save(); shield(); x.lineWidth = 12; x.strokeStyle = '#e8b53a'; x.stroke(); x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.stroke(); x.restore();
    });
    crestTexCache[kind] = t; return t;
  }
  const crests = [];
  function makeCrest(kind, idx) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ map: crestTexture(kind), transparent: true, side: THREE.DoubleSide, toneMapped: false, alphaTest: 0.08 });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.672), mat); pl.position.y = 0.336; g.add(pl);
    return g;
  }
  const CREST_DEF = [
    { kind: 'bar', side: -1, pos: [-1.98, 0.02, 0.92], s: 1.00, big: true },
    { kind: 'psg', side: -1, pos: [-2.44, 0.52, -0.18], s: 0.66 },
    { kind: 'mia', side: -1, pos: [-2.14, 0.99, -0.18], s: 0.66 },
    { kind: 'arg', side: -1, pos: [-1.86, 1.46, -0.18], s: 0.66 },
    { kind: 'rm', side: 1, pos: [1.98, 0.02, 0.92], s: 1.00, big: true },
    { kind: 'mu', side: 1, pos: [2.44, 0.52, -0.18], s: 0.66 },
    { kind: 'juv', side: 1, pos: [2.14, 0.99, -0.18], s: 0.66 },
    { kind: 'por', side: 1, pos: [1.86, 1.46, -0.18], s: 0.66 },
    { kind: 'ahl', side: 1, pos: [2.16, 1.91, -0.18], s: 0.60 },
  ];
  for (const d of CREST_DEF) {
    const c = makeCrest(d.kind, crests.length);
    c.position.set(d.pos[0], d.pos[1], d.pos[2]); c.scale.setScalar(d.s);
    c.userData = { side: d.side, baseY: d.pos[1], baseX: d.pos[0], baseZ: d.pos[2], s: d.s, phase: crests.length * 1.37, big: !!d.big };
    scene.add(c); crests.push(c);
  }

  // =========================================================================
  //  TROPHIES (instanced, fly in + bounce pile)
  // =========================================================================
  const cupPts = [
    new THREE.Vector2(0.001, 0.0), new THREE.Vector2(0.075, 0.0), new THREE.Vector2(0.075, 0.03),
    new THREE.Vector2(0.028, 0.05), new THREE.Vector2(0.022, 0.095), new THREE.Vector2(0.062, 0.115),
    new THREE.Vector2(0.08, 0.19), new THREE.Vector2(0.068, 0.19), new THREE.Vector2(0.05, 0.13),
    new THREE.Vector2(0.001, 0.125),
  ];
  const cupGeo = new THREE.LatheGeometry(cupPts, 12);
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xeef2f8, roughness: 0.28, metalness: 0.45, emissive: 0x4a5568, emissiveIntensity: 0.22 });
  const TRO_COLS = 7, TRO_ROWS = 7, TRO_N = TRO_COLS * TRO_ROWS;
  const trophies = new THREE.InstancedMesh(cupGeo, silverMat, TRO_N * 2);
  trophies.frustumCulled = false; scene.add(trophies);
  const EVENTS = scoreEvents();
  const troDefs = [];
  for (let side = 0; side < 2; side++) {
    // which event fills each slot index
    const slotInfo = [];
    for (let i = 0; i < TRO_N; i++) {
      const ev = EVENTS.find(e => (side === 0 ? e.from.m <= i && e.to.m > i : e.from.r <= i && e.to.r > i));
      slotInfo.push(ev ? { ev, local: i - (side === 0 ? ev.from.m : ev.from.r) } : null);
    }
    for (let i = 0; i < TRO_N; i++) {
      const col = i % TRO_COLS, row = Math.floor(i / TRO_COLS);
      const x = (side === 0 ? -0.44 : 0.44) + (col - (TRO_COLS - 1) / 2) * 0.105;
      const y = 0.03 + row * 0.165;
      const z = 1.04;
      const inf = slotInfo[i];
      const takeoff = inf ? inf.ev.t + inf.local * 0.020 + side * 0.04 : 0;
      const land = takeoff + 0.46;
      troDefs.push({ x, y, z, side, idx: i, takeoff, land, has: !!inf });
    }
  }

  // =========================================================================
  //  GOLDEN BALLS + BOOTS (instanced, fly in, spin, stack)
  // =========================================================================
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcf3a, roughness: 0.30, metalness: 0.45, emissive: 0xe08a00, emissiveIntensity: 0.38 });
  const ballGeo = new THREE.SphereGeometry(0.072, 18, 14);
  const balls = new THREE.InstancedMesh(ballGeo, goldMat, 16);
  // boot geometry from a 2D outline (extruded)
  const bsh = new THREE.Shape();
  bsh.moveTo(-0.06, -0.05); bsh.lineTo(0.01, -0.05); bsh.lineTo(0.018, 0.02); bsh.lineTo(0.075, 0.045);
  bsh.quadraticCurveTo(0.105, 0.062, 0.082, 0.085); bsh.lineTo(-0.058, 0.085); bsh.quadraticCurveTo(-0.07, 0.02, -0.06, -0.05);
  const bootGeo = new THREE.ExtrudeGeometry(bsh, { depth: 0.055, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  bootGeo.translate(-0.01, -0.015, -0.027);
  const boots = new THREE.InstancedMesh(bootGeo, goldMat, 12);
  balls.frustumCulled = false; boots.frustumCulled = false; scene.add(balls); scene.add(boots);
  const trayPos = { m: { x: -1.28, ballY: 2.28, bootY: 2.60, z: 0.45 }, r: { x: 1.28, ballY: 2.28, bootY: 2.60, z: 0.45 } };
  function slotPos(who, kind, idx) {
    const tp = trayPos[who]; const cols = 4;
    const col = idx % cols, row = Math.floor(idx / cols);
    const baseY = kind === 'ball' ? tp.ballY : tp.bootY;
    return [tp.x + (col - 1.5) * 0.16, baseY - row * 0.155, tp.z];
  }
  const popList = popTimes();
  // flight info per who/kind/index
  const popMeta = {};
  for (const p of POPS) {
    for (let i = 0; i < p.n; i++) popMeta[p.who + '_' + p.kind + '_' + i] = { land: p.t + i * POP_GAP + 0.34, start: p.t + i * POP_GAP };
  }

  // =========================================================================
  //  PLAYER PHOTO CARDS (real photos)
  // =========================================================================
  const CARD_W = 1.24, CARD_H = 1.72;
  function cardTexture(img, cfg) {
    return ctex(512, 704, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      roundRect(x, 10, 10, w - 20, h - 20, 46);
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, cfg.bg1); g.addColorStop(0.55, cfg.bg2); g.addColorStop(1, cfg.bg3);
      x.fillStyle = g; x.fill();
      x.save(); roundRect(x, 10, 10, w - 20, h - 20, 46); x.clip();
      const sh = x.createLinearGradient(0, 0, w, h); sh.addColorStop(0, 'rgba(255,255,255,0.20)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); x.fillStyle = sh; x.fillRect(0, 0, w, h);
      x.globalAlpha = 0.08; x.fillStyle = '#fff';
      for (let i = -2; i < 10; i++) { x.save(); x.translate(i * 90, 0); x.rotate(0.35); x.fillRect(0, -250, 26, 1300); x.restore(); }
      x.globalAlpha = 1;
      const cx = w / 2, cy = 300, r = 206;
      x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.clip();
      if (img && img.width) {
        const s = Math.max((2 * r) / img.width, (2 * r) / img.height);
        const dw = img.width * s, dh = img.height * s;
        x.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      } else {
        x.fillStyle = '#223055'; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
        x.fillStyle = '#ffffff'; x.font = `900 150px ${RTL_FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(cfg.name, cx, cy);
      }
      const vg = x.createLinearGradient(0, cy - r, 0, cy + r); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.72, 'rgba(0,0,0,0.03)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
      x.fillStyle = vg; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      x.restore();
      x.lineWidth = 20; x.strokeStyle = '#f6c445'; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.stroke();
      x.lineWidth = 5; x.strokeStyle = 'rgba(255,255,255,0.75)'; x.beginPath(); x.arc(cx, cy, r - 15, 0, 6.3); x.stroke();
      x.lineWidth = 6; x.strokeStyle = 'rgba(90,55,0,0.4)'; x.beginPath(); x.arc(cx, cy, r + 13, 0, 6.3); x.stroke();
      // number badge
      x.fillStyle = '#f6c445'; x.beginPath(); x.arc(94, 94, 54, 0, 6.3); x.fill();
      x.lineWidth = 6; x.strokeStyle = 'rgba(30,20,0,0.4)'; x.stroke();
      x.fillStyle = '#1a1408'; x.font = '900 58px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(cfg.num, 94, 99);
      // name
      x.font = `900 80px ${RTL_FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = 'rgba(0,0,0,0.62)'; x.strokeText(cfg.name, cx, 600);
      x.fillStyle = '#ffffff'; x.fillText(cfg.name, cx, 600);
      x.fillStyle = cfg.accent; roundRect(x, 74, 650, w - 148, 14, 7); x.fill();
      x.restore();
      roundRect(x, 10, 10, w - 20, h - 20, 46); x.lineWidth = 14; x.strokeStyle = '#f6c445'; x.stroke();
      roundRect(x, 24, 24, w - 48, h - 48, 36); x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,0.5)'; x.stroke();
    });
  }
  function cardBackTexture(cfg) {
    return ctex(512, 704, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      roundRect(x, 10, 10, w - 20, h - 20, 46);
      const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, cfg.bg2); g.addColorStop(1, cfg.bg1); x.fillStyle = g; x.fill();
      x.fillStyle = '#f6c445'; x.font = '900 300px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(cfg.num, w / 2, h / 2 + 10);
      roundRect(x, 10, 10, w - 20, h - 20, 46); x.lineWidth = 14; x.strokeStyle = '#f6c445'; x.stroke();
    });
  }
  const stageRingTex = ctex(128, 128, (x, w, h) => {
    const g = x.createRadialGradient(64, 64, 30, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.72, 'rgba(255,255,255,0.0)'); g.addColorStop(0.86, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  function makePlayerCard(side, cfg) {
    const root = new THREE.Group();
    const img = assets.players && assets.players[side < 0 ? 'm' : 'r'];
    const front = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), new THREE.MeshBasicMaterial({ map: cardTexture(img, cfg), transparent: true, toneMapped: false, alphaTest: 0.05 }));
    front.position.z = 0.032; root.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), new THREE.MeshBasicMaterial({ map: cardBackTexture(cfg), transparent: true, toneMapped: false }));
    back.rotation.y = Math.PI; back.position.z = -0.032; root.add(back);
    const py = (0.5 - 300 / 704) * CARD_H;
    const rr = (206 / 512) * CARD_W;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.034, 12, 64), new THREE.MeshStandardMaterial({ color: 0xffcf4a, metalness: 0.85, roughness: 0.24, emissive: 0x5c3f00, emissiveIntensity: 0.55 }));
    ring.position.set(0, py, 0.055); root.add(ring);
    const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: cfg.glow, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false });
    const glow = new THREE.Sprite(glowMat); glow.scale.set(3.6, 4.0, 1); glow.position.set(0, 0, -0.4); root.add(glow);
    root.position.set(cfg.x, 1.06, 0.62);
    scene.add(root);
    // stage ring on the floor + plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.86, 0.08, 40), M(0x161a33, { roughness: 0.45, metalness: 0.3 }));
    plinth.position.set(cfg.x, 0.04, 0.62); plinth.receiveShadow = true; scene.add(plinth);
    const stage = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), new THREE.MeshBasicMaterial({ map: stageRingTex, color: cfg.glow, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    stage.rotation.x = -Math.PI / 2; stage.position.set(cfg.x, 0.095, 0.62); scene.add(stage);
    // soft blob shadow
    const shadTex = ctex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.0), new THREE.MeshBasicMaterial({ map: shadTex, transparent: true, opacity: 0.55, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(cfg.x, 0.1, 0.62); scene.add(shadow);
    return { root, front, back, ring, glow, glowMat, stage, shadow, cfg, side };
  }
  const messi = makePlayerCard(-1, {
    x: -0.80, name: 'ميسي', num: '10', bg1: '#0b1e4f', bg2: '#1746a8', bg3: '#0a2f7a', accent: '#7fd0ff', glow: 0x4aa8ff,
    t0: -0.34, ph: 0.0,
    beats: [{ t: 6.4, k: 'jump' }, { t: 10.8, k: 'jump' }, { t: 14.8, k: 'jump' }, { t: 20.8, k: 'cheer' }, { t: 22.8, k: 'spin' },
      { t: 26.8, k: 'jump' }, { t: 28.9, k: 'cheer' }, { t: 32.1, k: 'cheer' }, { t: 35.2, k: 'jump' }, { t: 42.4, k: 'taunt' },
      { t: 48.4, k: 'jump' }, { t: 51.2, k: 'cheer' }, { t: 54.4, k: 'cheer' }, { t: 57.2, k: 'final' }],
  });
  const ronaldo = makePlayerCard(1, {
    x: 0.80, name: 'رونالدو', num: '7', bg1: '#3a0a14', bg2: '#a3142b', bg3: '#5d0d1d', accent: '#ffd23f', glow: 0xffc23a,
    t0: 3.74, ph: 1.9,
    beats: [{ t: 8.8, k: 'smug' }, { t: 12.8, k: 'jump' }, { t: 16.8, k: 'spin' }, { t: 20.8, k: 'jump' }, { t: 24.8, k: 'jump' },
      { t: 26.8, k: 'smug' }, { t: 28.8, k: 'cheer' }, { t: 30.5, k: 'cheer' }, { t: 33.7, k: 'cheer' }, { t: 37.6, k: 'shock' },
      { t: 40.0, k: 'shock' }, { t: 42.4, k: 'taunt' }, { t: 44.6, k: 'smug' }, { t: 51.2, k: 'cheer' }, { t: 54.4, k: 'cheer' }, { t: 57.2, k: 'final' }],
  });

  // =========================================================================
  //  WATER + BOAT (the "boat = qareb / nearly" gag)
  // =========================================================================
  const waterTex = ctex(256, 256, (x, w, h) => {
    x.fillStyle = '#1a66b8'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(190,230,255,0.35)'; x.lineWidth = 4;
    for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(0, i * 30 + 8); for (let px = 0; px <= w; px += 32) x.lineTo(px, i * 30 + 8 + Math.sin(px * 0.06 + i) * 7); x.stroke(); }
  });
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(6, 5);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), new THREE.MeshStandardMaterial({ map: waterTex, color: 0x8fd0ff, transparent: true, opacity: 0, roughness: 0.12, metalness: 0.4, emissive: 0x0a2a55, emissiveIntensity: 0.5 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.035, 0.5); scene.add(water);

  const boat = new THREE.Group();
  {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.15, 0.3), M(0xb23a2f, { roughness: 0.5 })); hull.position.y = 0.08; boat.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.045, 0.32), M(0xf5f5f5)); stripe.position.y = 0.14; boat.add(stripe);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4), M(0xb23a2f)); bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.set(0.56, 0.08, 0); boat.add(bow);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 8), M(0x6b4a2a)); mast.position.set(0, 0.62, 0); boat.add(mast);
    const shp = new THREE.Shape(); shp.moveTo(0, 0); shp.lineTo(0, 0.86); shp.lineTo(0.55, 0); shp.closePath();
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(shp), new THREE.MeshStandardMaterial({ color: 0xfaf7ef, roughness: 0.8, side: THREE.DoubleSide }));
    sail.position.set(0.03, 0.24, 0.01); boat.add(sail);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.09), new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, toneMapped: false })); flag.position.set(-0.09, 1.05, 0); boat.add(flag);
  }
  boat.position.set(0.62, 0, 1.0); boat.scale.setScalar(0.001); boat.visible = false; scene.add(boat);

  // ---- crowd (instanced) — on the sides, always alive ----
  const crowd = [];
  {
    const r = rng(4242);
    for (let row = 0; row < 11; row++) {
      for (const side of [-1, 1]) {
        for (let c = 0; c < 5; c++) {
          const z = -3.2 + row * 0.82 + (r() - 0.5) * 0.15;
          const x = side * (2.05 + c * 0.55 + (r() - 0.5) * 0.08);
          const shirt = side < 0 ? (r() < 0.86 ? 0xff9ec4 : 0xf7f3f6) : (r() < 0.86 ? 0xffd81c : 0xf7f3f6);
          crowd.push({ x, z, shirt, skin: [0xeec09a, 0xe3ad84, 0xd09a6f, 0xf3cba6][Math.floor(r() * 4)], phase: r() * 6.3, row, side, h: 0.9 + r() * 0.16 });
        }
      }
    }
  }
  const fanBody = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.15, 0.24, 6, 10), new THREE.MeshStandardMaterial({ roughness: 0.7 }), crowd.length);
  const fanHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.105, 12, 10), new THREE.MeshStandardMaterial({ roughness: 0.6 }), crowd.length);
  fanBody.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(crowd.length * 3), 3);
  fanHead.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(crowd.length * 3), 3);
  for (let i = 0; i < crowd.length; i++) {
    const c = crowd[i];
    fanBody.setColorAt(i, new THREE.Color(c.shirt)); fanHead.setColorAt(i, new THREE.Color(c.skin));
  }
  fanBody.instanceColor.needsUpdate = true; fanHead.instanceColor.needsUpdate = true;
  fanBody.frustumCulled = false; fanHead.frustumCulled = false;
  scene.add(fanBody); scene.add(fanHead);
  const crowdFlags = [];
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28), new THREE.MeshBasicMaterial({ color: [0x5fc8ff, 0xffd81c, 0xffffff, 0xff9ec4][i % 4], side: THREE.DoubleSide, toneMapped: false }));
    scene.add(f); crowdFlags.push(f);
  }

  // ---- gold confetti (always drifting, stronger on hits) ----
  const confN = 240;
  const confBase = [];
  { const r = rng(777); for (let i = 0; i < confN; i++) confBase.push({ x: (r() - 0.5) * 11, y: r() * 9, z: 0.8 + r() * 8.5, sp: 0.7 + r() * 0.9, ph: r() * 6.3 }); }
  const confPos = new Float32Array(confN * 3);
  const confGeo = new THREE.BufferGeometry(); confGeo.setAttribute('position', new THREE.BufferAttribute(confPos, 3));
  const confetti = new THREE.Points(confGeo, new THREE.PointsMaterial({ color: 0xffd54a, size: 0.062, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
  confetti.frustumCulled = false; scene.add(confetti);

  // ---- golden sparks (bursts at scores / pops) ----
  const sparkDefs = [];
  {
    const r = rng(31337);
    function addBurst(t, pos, n, power) {
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, sp = (0.7 + r() * 1.9) * power, up = (1.3 + r() * 2.4) * power;
        sparkDefs.push({ t0: t, life: 0.55 + r() * 0.5, p0: pos.slice(), v: [Math.cos(a) * sp, up, Math.sin(a) * sp * 0.55] });
      }
    }
    for (const ev of EVENTS) {
      const dm = ev.to.m - ev.from.m, dr = ev.to.r - ev.from.r;
      if (dm > 0) addBurst(ev.t + 0.45, [-1.35, 1.85, 0.55], Math.min(16, 5 + dm), 1 + Math.min(0.5, dm * 0.04));
      if (dr > 0) addBurst(ev.t + 0.45, [1.35, 1.85, 0.55], Math.min(16, 5 + dr), 1 + Math.min(0.5, dr * 0.04));
    }
    for (const p of popList) {
      const who = p.who; const kind = p.kind;
      const idx = popList.filter(q => q.who === who && q.kind === kind && q.t <= p.t).length - 1;
      const sp = slotPos(who, kind, idx);
      addBurst(p.t + 0.34 + 0.05, sp, 5, 0.7);
    }
    addBurst(51.2, [0, 2.0, 1.5], 40, 1.4);
    addBurst(54.4, [0, 2.2, 1.5], 34, 1.3);
    addBurst(57.3, [0, 2.3, 1.3], 44, 1.5);
  }
  const sparkPos = new Float32Array(sparkDefs.length * 3);
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffd86a, size: 0.075, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sparks.frustumCulled = false; scene.add(sparks);

  // ---- camera rig ----
  const CAMS = {
    messi: { p: [-1.10, 2.05, 6.45], l: [-0.92, 1.15, 0.45], f: 42, mv: [-0.30, 0.22, -1.05], arc: 0.10 },
    ronaldo: { p: [1.10, 2.05, 6.45], l: [0.92, 1.15, 0.45], f: 42, mv: [0.30, 0.22, -1.05], arc: 0.10 },
    wide: { p: [0.00, 2.60, 10.7], l: [0.00, 0.90, 0.15], f: 46, mv: [0.55, 0.25, -1.55], arc: 0.12 },
    left: { p: [-1.60, 1.98, 5.95], l: [-1.90, 1.30, -0.15], f: 44, mv: [-0.25, 0.22, -0.95], arc: 0.08 },
    right: { p: [1.60, 1.98, 5.95], l: [1.90, 1.30, -0.15], f: 44, mv: [0.25, 0.22, -0.95], arc: 0.08 },
    ballsM: { p: [-0.45, 2.42, 5.35], l: [-1.10, 2.00, 0.20], f: 44, mv: [0.15, 0.10, -0.80], arc: 0.07 },
    ballsR: { p: [0.45, 2.42, 5.35], l: [1.10, 2.00, 0.20], f: 44, mv: [-0.15, 0.10, -0.80], arc: 0.07 },
    bootsM: { p: [-0.45, 2.56, 5.50], l: [-1.10, 2.15, 0.20], f: 44, mv: [0.15, 0.12, -0.80], arc: 0.07 },
    bootsR: { p: [0.45, 2.56, 5.50], l: [1.10, 2.15, 0.20], f: 44, mv: [-0.15, 0.12, -0.80], arc: 0.07 },
    boat: { p: [0.45, 1.35, 5.10], l: [0.62, 0.75, 1.00], f: 42, mv: [-0.28, 0.20, -0.85], arc: 0.10 },
    water: { p: [0.20, 2.90, 9.40], l: [0.30, 1.10, 0.00], f: 46, mv: [0.55, 0.45, -1.50], arc: 0.12 },
    crowd_rise: { p: [0, 4.55, 12.6], l: [0, 0.95, 0.6], f: 46, mv: [0, -0.55, -1.6], arc: 0.10 },
    crowd: { p: [0, 5.00, 12.4], l: [0, 0.92, 0.7], f: 46, mv: [0.2, 0.25, -1.2], arc: 0.14 },
    end: { p: [0, 5.15, 12.0], l: [0, 1.05, 0.55], f: 44, mv: [0, 0.45, -2.1], arc: -0.10 },
  };
  function camPose(name, t, shot) {
    const c = CAMS[name] || CAMS.wide;
    const dur = Math.max(0.2, shot.e - shot.s);
    const u = clamp((t - shot.s) / dur, 0, 1);
    const eu = easeInOutCubic(u);
    let px = c.p[0] + c.mv[0] * eu, py = c.p[1] + c.mv[1] * eu, pz = c.p[2] + c.mv[2] * eu;
    const lx = c.l[0], ly = c.l[1], lz = c.l[2];
    const ang = (c.arc || 0) * (eu - 0.5);
    let dx = px - lx, dz = pz - lz;
    px = lx + dx * Math.cos(ang) - dz * Math.sin(ang);
    pz = lz + dx * Math.sin(ang) + dz * Math.cos(ang);
    px += Math.sin(t * 1.3 + c.p[0]) * 0.045 + Math.sin(t * 2.7) * 0.018;
    py += Math.sin(t * 1.7 + 1.1) * 0.04;
    let f = c.f + 1.4 * Math.sin(Math.PI * u);
    let roll = 0;
    const x0 = t - shot.s;
    if (shot.s > 0.01 && x0 < 0.6) {
      const pk = Math.exp(-x0 * 8);
      f -= 7.0 * pk; roll += 0.05 * pk * Math.sin(x0 * 26);
    }
    if (shot.s === 0) {
      const e2 = easeOutCubic(clamp(t / 3.8, 0, 1));
      px = lerp(-1.72, -1.02, e2); py = lerp(1.70, 2.10, e2); pz = lerp(4.85, 6.25, e2);
      roll = lerp(-0.07, 0, e2);
      f = 42 - 7 * Math.exp(-t * 7);
    }
    // impact shake on big score changes
    for (const ev of EVENTS) {
      const dm = Math.abs(ev.to.m - ev.from.m) + Math.abs(ev.to.r - ev.from.r);
      if (dm >= 4) {
        const xs = t - ev.t;
        if (xs >= 0 && xs < 0.7) {
          const sh = 0.05 * Math.exp(-xs * 7) * Math.sin(xs * 46);
          px += sh; py += sh * 0.7;
        }
      }
    }
    return { p: [px, py, pz], l: [lx, ly, lz], f, roll };
  }

  // ---- char animation ----
  function focusAmp(side, shot) {
    const cam = shot.cam;
    const mine = side < 0 ? ['messi', 'left', 'ballsM', 'bootsM'] : ['ronaldo', 'right', 'ballsR', 'bootsR'];
    if (mine.indexOf(cam) >= 0) return 1;
    if (cam === 'wide' || cam === 'end' || cam === 'crowd' || cam === 'crowd_rise') return 0.45;
    return 0;
  }
  function cardAnim(ch, t, shot) {
    const c = ch.cfg, side = ch.side;
    if (t < c.t0) { ch.root.visible = false; ch.glowMat.opacity = 0; ch.stage.visible = false; ch.shadow.visible = false; return; }
    ch.root.visible = true; ch.stage.visible = true; ch.shadow.visible = true;
    let x = c.x, y = 1.06, z = 0.62, rotY = 0, rotZ = 0, rotX = 0, sc = 1;
    // entrance slam
    const ein = t - c.t0;
    if (ein < 0.55) {
      const k = clamp(ein / 0.55, 0, 1);
      const e = 1 - Math.pow(1 - k, 4);
      y = lerp(6.8, 1.06, e);
      rotY = (1 - k) * (side < 0 ? -3.2 : 3.2);
      sc = lerp(0.35, 1, e);
      z = lerp(-2.4, 0.62, e);
    }
    // idle hover + sway
    y += Math.sin(t * 2.0 + c.ph) * 0.055;
    rotY += Math.sin(t * 0.85 + c.ph) * 0.22;
    rotZ += Math.sin(t * 1.35 + c.ph) * 0.028;
    x += Math.sin(t * 1.1 + c.ph) * 0.045;
    // talk / focus energy
    const fa = focusAmp(side, shot);
    if (fa > 0) {
      const rate = 8.2 + (side > 0 ? 0.5 : 0);
      sc += 0.055 * fa * Math.abs(Math.sin(t * rate));
      rotZ += 0.045 * fa * Math.sin(t * rate);
      y += 0.06 * fa * Math.abs(Math.sin(t * 4.2));
      rotY += 0.10 * fa * Math.sin(t * 2.1 + c.ph);
    }
    // beats
    let beatPulse = 0, spinAdd = 0;
    for (const b of c.beats) {
      const x0 = t - b.t; if (x0 < 0 || x0 > 1.6) continue;
      if (b.k === 'jump') {
        const pp = pulse(t, b.t, 0.55);
        y += 0.62 * pp; rotZ += 0.09 * pp * (side < 0 ? 1 : -1); sc += 0.06 * pp;
        beatPulse = Math.max(beatPulse, pp);
      } else if (b.k === 'spin') {
        if (x0 < 0.62) spinAdd += 2 * Math.PI * easeInOutCubic(x0 / 0.62);
        y += 0.25 * pulse(t, b.t, 0.5); beatPulse = Math.max(beatPulse, pulse(t, b.t, 0.62));
      } else if (b.k === 'smug') {
        const d = Math.exp(-x0 * 3);
        rotZ += 0.12 * d * Math.sin(6 * x0) * (side < 0 ? 1 : -1); y += 0.07 * d * Math.abs(Math.sin(9 * x0));
        beatPulse = Math.max(beatPulse, 0.5 * d);
      } else if (b.k === 'taunt') {
        const d = Math.exp(-x0 * 2.5);
        rotZ += 0.17 * d * Math.sin(22 * x0) * (side < 0 ? 1 : -1); x += 0.09 * d * Math.sin(18 * x0);
        beatPulse = Math.max(beatPulse, 0.8 * d);
      } else if (b.k === 'shock') {
        const pp = pulse(t, b.t, 0.42);
        y += 0.36 * pp; rotX += -0.34 * pp; sc += 0.05 * pp;
        beatPulse = Math.max(beatPulse, pp);
      } else if (b.k === 'cheer') {
        const d = Math.exp(-x0 * 2.2);
        y += 0.22 * d * Math.abs(Math.sin(11 * x0)); rotZ += 0.05 * d * Math.sin(11 * x0) * (side < 0 ? 1 : -1);
        beatPulse = Math.max(beatPulse, 0.7 * d * Math.abs(Math.sin(11 * x0)));
      } else if (b.k === 'final') {
        if (x0 < 2.0) { y += 0.16 * Math.abs(Math.sin(x0 * 4.2)); }
        sc += 0.06 * Math.min(1, x0 / 0.4);
        beatPulse = Math.max(beatPulse, 0.6);
      }
    }
    rotY += spinAdd;
    ch.root.position.set(x, y, z);
    ch.root.rotation.set(rotX, rotY, rotZ);
    ch.root.scale.setScalar(sc * 1.0);
    ch.ring.rotation.z = t * 0.9 * (side < 0 ? 1 : -1);
    ch.glowMat.opacity = 0.18 + 0.30 * fa + 0.55 * beatPulse;
    const gs = 3.4 + 0.35 * fa + 0.9 * beatPulse;
    ch.glow.scale.set(gs, gs * 1.1, 1);
    const st = 1 + 0.10 * Math.sin(t * 3 + c.ph) + 0.25 * beatPulse;
    ch.stage.scale.set(st, st, 1);
    ch.stage.material.opacity = 0.55 + 0.3 * fa + 0.35 * beatPulse;
  }

  // ---- instanced matrix helpers ----
  const dummy = new THREE.Object3D();
  function setInst(mesh, i, x, y, z, sx, sy, sz, rx, ry, rz) {
    dummy.position.set(x, y, z); dummy.rotation.set(rx || 0, ry || 0, rz || 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  function hideInst(mesh, i) { dummy.position.set(0, -80, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(0.0001, 0.0001, 0.0001); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }

  // ================= per-frame update =================
  function update(t) {
    const si = shotIndexAt(t), shot = SHOTS[si];

    // ---- camera ----
    const pose = camPose(shot.cam, t, shot);
    camera.position.set(pose.p[0], pose.p[1], pose.p[2]);
    camera.fov = pose.f; camera.updateProjectionMatrix();
    camera.lookAt(pose.l[0], pose.l[1], pose.l[2]);
    if (pose.roll) camera.rotation.z += pose.roll;

    // ---- player cards ----
    cardAnim(messi, t, shot);
    cardAnim(ronaldo, t, shot);

    // ---- crest shields ----
    const activeSide = shot.cam === 'left' ? -1 : (shot.cam === 'right' ? 1 : 0);
    for (const c of crests) {
      const u = c.userData; const side = u.side;
      const active = activeSide === side;
      const amp = active ? 0.19 : 0.065;
      const sp = active ? 7.8 : 2.6;
      let y = u.baseY + Math.abs(Math.sin(t * sp + u.phase)) * amp;
      let rotZ = Math.sin(t * sp * 0.5 + u.phase) * (active ? 0.15 : 0.045);
      let rotY = Math.sin(t * 0.9 + u.phase) * 0.20 + (active ? (t - shot.s) * 2.4 * side : 0);
      let sc = u.s * (1 + 0.03 * Math.sin(t * 2.2 + u.phase));
      // score beat for this side
      for (const ev of EVENTS) {
        const delta = side < 0 ? ev.to.m - ev.from.m : ev.to.r - ev.from.r;
        if (delta <= 0) continue;
        const x0 = t - ev.t;
        if (x0 < 0 || x0 > 1.1) continue;
        const hop = 0.46 * Math.exp(-x0 * 2.6) * Math.abs(Math.sin(Math.PI * Math.min(1, x0 / 0.42)));
        y += hop * (u.big ? 1.0 : 0.65);
        if (u.big && x0 < 0.6) rotY += 2 * Math.PI * easeOutCubic(x0 / 0.6);
        rotZ += 0.12 * Math.exp(-x0 * 3) * Math.sin(16 * x0);
      }
      c.position.set(u.baseX, y, u.baseZ);
      c.rotation.set(0, rotY, rotZ);
      c.scale.setScalar(sc);
    }

    // ---- trophy piles (fly in from the sky, bounce, settle) ----
    {
      let cnt = [0, 0];
      for (const ev of EVENTS) if (ev.t <= t) { cnt[0] = ev.to.m; cnt[1] = ev.to.r; }
      for (let k = 0; k < troDefs.length; k++) {
        const d = troDefs[k];
        if (!d.has || d.idx >= cnt[d.side]) { hideInst(trophies, k); continue; }
        if (t < d.takeoff) { hideInst(trophies, k); continue; }
        const x0 = t - d.land;
        if (x0 < 0) {
          const u = clamp((t - d.takeoff) / 0.46, 0, 1);
          const e = u * u; // gravity drop
          const sx0 = d.x + (d.side === 0 ? -2.4 : 2.4) + ((d.idx * 13) % 7 - 3) * 0.16;
          const sy0 = d.y + 3.6 + ((d.idx * 7) % 5) * 0.22;
          const sz0 = d.z - 2.0 - ((d.idx * 5) % 4) * 0.15;
          const px = lerp(sx0, d.x, e) + Math.sin(Math.PI * u) * d.side * 0.45;
          const py = lerp(sy0, d.y, e);
          const pz = lerp(sz0, d.z, e);
          const sc = 0.45 + 0.55 * u;
          setInst(trophies, k, px, py, pz, sc, sc, sc, u * 5.2 * (d.idx % 2 ? 1 : -1), u * 3.1, u * 2.4);
        } else {
          const bY = 0.15 * Math.exp(-7 * x0) * Math.abs(Math.sin(11 * x0));
          const sq = 1 - 0.26 * Math.exp(-9 * x0) * Math.cos(15 * x0);
          setInst(trophies, k, d.x, d.y + bY, d.z, 1 / Math.sqrt(Math.max(0.4, sq)), sq, 1 / Math.sqrt(Math.max(0.4, sq)), 0, 0, 0);
        }
      }
      trophies.instanceMatrix.needsUpdate = true;
    }

    // ---- golden balls & boots (fly in, spin, bounce into the tray) ----
    {
      const pc = popCounts(t);
      const whoList = ['m', 'r'];
      let idxB = 0, idxBt = 0;
      for (const w of whoList) {
        for (let i = 0; i < 8; i++) {
          if (i < pc[w].ball) {
            const meta = popMeta[w + '_ball_' + i];
            const slot = slotPos(w, 'ball', i);
            const x0 = t - meta.land;
            if (x0 < 0) {
              const u = clamp((t - meta.start) / 0.34, 0, 1);
              const e = easeOutCubic(u);
              const p0x = slot[0] + (w === 'm' ? -1.15 : 1.15), p0y = slot[1] + 2.4, p0z = slot[2] - 1.1;
              setInst(balls, idxB, lerp(p0x, slot[0], e), lerp(p0y, slot[1], e) + Math.sin(Math.PI * u) * 0.25, lerp(p0z, slot[2], e), 0.35 + 0.65 * u, 0.35 + 0.65 * u, 0.35 + 0.65 * u, u * 9, u * 5, u * 4);
            } else {
              const bY = 0.10 * Math.exp(-8 * x0) * Math.abs(Math.sin(14 * x0));
              const pop = 1 + 0.18 * Math.exp(-8 * x0) * Math.sin(18 * x0);
              setInst(balls, idxB, slot[0], slot[1] + bY + Math.sin(t * 2 + i) * 0.008, slot[2], pop, pop, pop, 0, t * 1.2 + i, 0);
            }
          } else hideInst(balls, idxB);
          idxB++;
        }
        for (let i = 0; i < 6; i++) {
          if (i < pc[w].boot) {
            const meta = popMeta[w + '_boot_' + i];
            const slot = slotPos(w, 'boot', i);
            const x0 = t - meta.land;
            if (x0 < 0) {
              const u = clamp((t - meta.start) / 0.34, 0, 1);
              const e = easeOutCubic(u);
              const p0x = slot[0] + (w === 'm' ? -1.15 : 1.15), p0y = slot[1] + 2.4, p0z = slot[2] - 1.1;
              setInst(boots, idxBt, lerp(p0x, slot[0], e), lerp(p0y, slot[1], e) + Math.sin(Math.PI * u) * 0.25, lerp(p0z, slot[2], e), 1.5 * (0.35 + 0.65 * u), 1.5 * (0.35 + 0.65 * u), 1.5 * (0.35 + 0.65 * u), u * 7, u * 4, 0.25);
            } else {
              const bY = 0.10 * Math.exp(-8 * x0) * Math.abs(Math.sin(14 * x0));
              const pop = 1 + 0.18 * Math.exp(-8 * x0) * Math.sin(18 * x0);
              const s = 1.5 * pop;
              setInst(boots, idxBt, slot[0], slot[1] + bY, slot[2], s, s, s, 0, Math.sin(t * 1.8 + i) * 0.35, 0.25);
            }
          } else hideInst(boots, idxBt);
          idxBt++;
        }
      }
      balls.instanceMatrix.needsUpdate = true; boots.instanceMatrix.needsUpdate = true;
    }

    // ---- water + boat ----
    {
      let op = 0;
      if (t > 40.15) op = clamp((t - 40.15) / 0.55, 0, 1) * 0.78;
      if (t > 44.4) op *= 1 - clamp((t - 44.4) / 1.0, 0, 1);
      water.material.opacity = op; water.visible = op > 0.01;
      waterTex.offset.y = t * 0.10; waterTex.offset.x = Math.sin(t * 0.9) * 0.06;
      water.position.y = 0.035 + (t > 40.15 && t < 44.4 ? Math.sin(t * 3) * 0.012 : 0);
    }
    {
      if (t > 35.25 && t < 45.7) {
        boat.visible = true;
        const k = clamp((t - 35.25) / 0.6, 0, 1);
        const drop = (1 - easeOut(k)) * 2.8;
        const settle = t > 35.85 ? Math.exp(-(t - 35.85) * 4) * Math.sin((t - 35.85) * 14) * 0.07 : 0;
        const floaty = t > 40.2 ? 0.05 + Math.sin(t * 2.6) * 0.04 : Math.sin(t * 3.1) * 0.015;
        boat.position.y = drop + settle + floaty;
        boat.rotation.z = (t > 40.2 ? Math.sin(t * 2.2) * 0.10 : Math.sin(t * 2.9) * 0.04) + settle * 0.7;
        boat.rotation.y = Math.sin(t * 1.4) * 0.12;
        boat.position.x = 0.62 + (t > 40.2 ? clamp((t - 40.2) * 0.18, 0, 0.5) : 0);
        const fade = t > 44.6 ? 1 - clamp((t - 44.6) / 1.0, 0, 1) : 1;
        boat.scale.setScalar(Math.max(0.001, 0.85 * easeOutBack(k) * fade));
      } else boat.visible = false;
    }

    // ---- crowd: always alive, goes wild from 51.2 ----
    {
      const wild = t > 51.2;
      for (let i = 0; i < crowd.length; i++) {
        const c = crowd[i];
        const wave = Math.sin(t * (wild ? 6.5 : 2.6) + c.phase + c.x * 0.6);
        let amp = wild ? 0.20 : 0.055;
        for (const ev of EVENTS) {
          const xs = t - ev.t;
          if (xs >= 0 && xs < 1.0) amp += 0.08 * Math.exp(-xs * 3);
        }
        const bob = Math.abs(Math.sin(t * (wild ? 5.2 : 2.6) + c.phase)) * amp;
        const swayX = Math.sin(t * 1.7 + c.phase) * (wild ? 0.07 : 0.03);
        const sc = c.h;
        setInst(fanBody, i, c.x + swayX, 0.36 * sc + bob, c.z, sc, sc, sc, 0, Math.sin(t * 2 + c.phase) * 0.15, wave * (wild ? 0.10 : 0.03));
        setInst(fanHead, i, c.x + swayX, 0.72 * sc + bob, c.z, sc, sc, sc, 0, 0, 0);
      }
      fanBody.instanceMatrix.needsUpdate = true; fanHead.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < crowdFlags.length; i++) {
        const f = crowdFlags[i];
        const on = t > 48.4;
        f.visible = on;
        if (on) {
          const c = crowd[(i * 17 + 6) % crowd.length];
          f.position.set(c.x, 1.35 + Math.abs(Math.sin(t * 5 + i)) * 0.25, c.z + 0.05);
          f.rotation.z = Math.sin(t * 4.4 + i) * 0.3; f.rotation.y = (i % 2 ? 0.3 : -0.3);
        }
      }
    }

    // ---- confetti ----
    {
      let boost = 0.24;
      for (const ev of EVENTS) {
        const xs = t - ev.t;
        if (xs >= 0 && xs < 1.6) boost += 0.55 * Math.exp(-xs * 2.2);
      }
      if (t > 51.2) boost = 0.85;
      confetti.material.opacity = clamp(boost, 0, 0.95);
      const arr = confGeo.attributes.position.array;
      for (let i = 0; i < confN; i++) {
        const b = confBase[i];
        const sp = b.sp * (t > 51.2 ? 1.6 : 1.0);
        const yy = 9 - ((b.y + t * sp) % 9);
        arr[i * 3] = b.x + Math.sin(t * 1.6 + b.ph) * 0.28;
        arr[i * 3 + 1] = yy;
        arr[i * 3 + 2] = b.z + Math.cos(t * 0.9 + b.ph) * 0.2;
      }
      confGeo.attributes.position.needsUpdate = true;
    }

    // ---- sparks ----
    {
      const arr = sparkGeo.attributes.position.array;
      for (let i = 0; i < sparkDefs.length; i++) {
        const s = sparkDefs[i];
        const age = t - s.t0;
        if (age < 0 || age > s.life) { arr[i * 3] = 0; arr[i * 3 + 1] = -100; arr[i * 3 + 2] = 0; continue; }
        arr[i * 3] = s.p0[0] + s.v[0] * age;
        arr[i * 3 + 1] = s.p0[1] + s.v[1] * age - 4.4 * age * age;
        arr[i * 3 + 2] = s.p0[2] + s.v[2] * age;
      }
      sparkGeo.attributes.position.needsUpdate = true;
    }

    // ---- floodlight flicker ----
    for (let i = 0; i < floodGlows.length; i++) {
      const g = floodGlows[i];
      const flick = hash(Math.floor(t * 14) + i * 17) > 0.86 ? 0.55 : 1.0;
      g.sprite.material.opacity = (0.82 + 0.13 * Math.sin(t * 4.2 + g.phase)) * flick;
      const s = 11 * (1 + 0.05 * Math.sin(t * 3.1 + g.phase) + 0.06 * (flick < 1 ? 1 : 0));
      g.sprite.scale.set(s, s, 1);
    }
    sun.intensity = 2.05 + 0.06 * Math.sin(t * 2.6);

    // ---- flags ----
    for (const f of flagMeshes) {
      f.mesh.rotation.y = (f.i % 2 ? 0.25 : -0.25) + Math.sin(t * 2.6 + f.i * 0.7) * 0.22;
      f.mesh.position.y = 8.1 + Math.sin(t * 3.1 + f.i) * 0.08;
    }
  }

  return { renderer, glc, scene, camera, update };
}
