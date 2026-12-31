// ARENA LIVE — Messi × Ronaldo (Messi pink #10, Ronaldo yellow #7) — three.js scene + 2D overlay.
import * as THREE from 'three';
import { DUR, SHOTS, POPS, POP_GAP, shotIndexAt, scoreInfo, popCounts, popTimes, clamp, smoothstep, easeOut } from './timeline.js';
import { scheduleAudio } from './audio.js';

const W = 1080, H = 1920;
const RTL_FONT = '"Cairo", "CairoLocal", "Noto Kufi Arabic", "Tajawal", "Segoe UI", Arial, sans-serif';

// ---------- small helpers ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function ctex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function M(color, o) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.62, metalness: 0.0 }, o || {})); }
function lerp(a, b, k) { return a + (b - a) * k; }
function easeOutBack(x) { x = clamp(x, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }

// =========================================================================
//  WORLD
// =========================================================================
function buildWorld() {
  const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: false });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 400);

  // ---- lights ----
  scene.add(new THREE.AmbientLight(0xcfd8ff, 0.30));
  const hemi = new THREE.HemisphereLight(0x9aa8ff, 0x2c4a22, 0.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.95);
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
  const sky = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, toneMapped: false }));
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
  const mtn = new THREE.Mesh(new THREE.PlaneGeometry(180, 30), new THREE.MeshBasicMaterial({ map: mtnTex, transparent: true, depthWrite: false, toneMapped: false }));
  mtn.position.set(0, 7.2, -66); scene.add(mtn);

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
        x.globalAlpha = 0.55 + r() * 0.4;
        x.beginPath(); x.arc(c * 6 + r() * 4, row * 16 + 5 + r() * 4, 2.4, 0, 6.3); x.fill();
      }
    }
    x.globalAlpha = 1;
  });
  crowdTex.wrapS = crowdTex.wrapT = THREE.RepeatWrapping; crowdTex.repeat.set(14, 2.4);
  const standMat = new THREE.MeshStandardMaterial({ map: crowdTex, roughness: 0.9 });
  const backStand = new THREE.Mesh(new THREE.BoxGeometry(70, 12, 4), [M(0x101638), M(0x101638), M(0x0d1230), M(0x0d1230), standMat, M(0x101638)]);
  backStand.position.set(0, 6, -30); scene.add(backStand);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(74, 1.2, 7), M(0x0b0f2a, { roughness: 0.7 }));
  roof.position.set(0, 12.2, -29); scene.add(roof);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(26, 11, 3), [M(0x101638), standMat, M(0x0d1230), M(0x0d1230), M(0x101638), M(0x101638)]);
    side.position.set(sx * 33, 5.5, -14); side.rotation.y = sx * -0.55; scene.add(side);
    const sroof = new THREE.Mesh(new THREE.BoxGeometry(28, 1, 5), M(0x0b0f2a));
    sroof.position.set(sx * 33, 11.2, -14); sroof.rotation.y = sx * -0.55; scene.add(sroof);
  }
  const flagCols = [0x5fc8ff, 0xffffff, 0xffd23f, 0xff6b6b, 0x7ad0a0, 0xff9f43];
  for (let i = 0; i < 22; i++) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95), new THREE.MeshBasicMaterial({ color: flagCols[i % flagCols.length], side: THREE.DoubleSide, toneMapped: false }));
    fl.position.set(-29 + i * 2.75, 11.3, -26.2); fl.rotation.y = (i % 2 ? 0.25 : -0.25); scene.add(fl);
    fl.userData.flag = i;
  }

  // ---- floodlight towers ----
  const glowTex = ctex(256, 256, (x, w, h) => {
    const g = x.createRadialGradient(128, 128, 4, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,246,214,0.95)'); g.addColorStop(0.25, 'rgba(255,228,170,0.55)');
    g.addColorStop(0.6, 'rgba(255,200,130,0.16)'); g.addColorStop(1, 'rgba(255,190,120,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc, toneMapped: false });
  for (const [tx, tz, th] of [[-14, -17, 13.5], [14, -17, 13.5], [-22, -4, 14.5], [22, -4, 14.5]]) {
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
    glow.scale.set(17, 17, 1); glow.position.set(tx, th + 0.6, tz + 0.6); scene.add(glow);
  }
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9f6a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.35, toneMapped: false }));
  haze.scale.set(120, 42, 1); haze.position.set(0, 5, -52); scene.add(haze);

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

  // ---- pedestals ----
  function pedStack(side, cols) {
    const g = new THREE.Group();
    const dims = [[1.55, 0.52, 0.85], [1.22, 0.5, 0.72], [0.95, 0.5, 0.6]];
    let y = 0;
    for (let i = 0; i < 3; i++) {
      const [w, h, d] = dims[i];
      const cx = side * (2.12 - i * 0.14);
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

  // ---- crest characters ----
  function crestTex(kind) {
    return ctex(256, 300, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.beginPath();
      x.moveTo(18, 16); x.lineTo(w - 18, 16); x.lineTo(w - 18, h * 0.58);
      x.quadraticCurveTo(w - 24, h - 48, w / 2, h - 14);
      x.quadraticCurveTo(24, h - 48, 18, h * 0.58); x.closePath();
      x.save(); x.clip();
      if (kind === 'arg') {
        x.fillStyle = '#e8f4ff'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#5fb0e8'; for (let i = 0; i < 3; i++) x.fillRect(30 + i * 76, 0, 38, h);
        x.fillStyle = '#f2c14e'; x.beginPath(); x.arc(w / 2, 92, 22, 0, 6.3); x.fill();
        x.fillStyle = '#1c3f7a'; x.font = '900 44px Arial'; x.textAlign = 'center'; x.fillText('ARG', w / 2, 236);
      } else if (kind === 'psg') {
        x.fillStyle = '#14265e'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#c8102e'; x.beginPath(); x.moveTo(w / 2, 44); x.lineTo(w / 2 + 34, 210); x.lineTo(w / 2 - 34, 210); x.closePath(); x.fill();
        x.fillStyle = '#fff'; x.font = '900 46px Arial'; x.textAlign = 'center'; x.fillText('PSG', w / 2, 262);
      } else if (kind === 'mia') {
        x.fillStyle = '#f7a8c4'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#151515'; x.fillRect(0, 0, w, 34); x.fillRect(0, h - 60, w, 44);
        x.fillStyle = '#151515'; x.font = '900 62px Arial'; x.textAlign = 'center'; x.fillText('M', w / 2, 168);
        x.fillStyle = '#fff'; x.font = '900 30px Arial'; x.fillText('MIAMI', w / 2, 252);
      } else if (kind === 'bar') {
        x.fillStyle = '#a50044'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#004d98'; for (let i = 0; i < 2; i++) x.fillRect(28 + i * 150, 0, 62, h);
        x.fillStyle = '#edbb00'; x.fillRect(98, 0, 18, h); x.fillRect(248, 0, 18, h);
        x.fillStyle = '#edbb00'; x.font = '900 54px Arial'; x.textAlign = 'center'; x.fillText('FCB', w / 2, 248);
      } else if (kind === 'nas') {
        x.fillStyle = '#f4d21c'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#1b3f92'; x.fillRect(0, 108, w, 46);
        x.fillStyle = '#14306f'; x.font = '900 46px Arial'; x.textAlign = 'center'; x.fillText('NASSR', w / 2, 242);
      } else if (kind === 'juv') {
        x.fillStyle = '#111'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#f5f5f5'; for (let i = 0; i < 5; i++) x.fillRect(8 + i * 52, 0, 24, h);
        x.fillStyle = '#111'; x.font = '900 60px Arial'; x.textAlign = 'center'; x.fillText('J', w / 2, 250);
      } else if (kind === 'rm') {
        x.fillStyle = '#f5f6fb'; x.fillRect(0, 0, w, h);
        x.strokeStyle = '#1f4fa0'; x.lineWidth = 12; x.beginPath(); x.moveTo(30, 210); x.lineTo(w - 30, 30); x.stroke();
        x.fillStyle = '#e8b923'; x.beginPath(); x.moveTo(w / 2 - 40, 46); x.lineTo(w / 2 + 40, 46); x.lineTo(w / 2 + 30, 10); x.lineTo(w / 2 - 30, 10); x.closePath(); x.fill();
        x.fillStyle = '#1f4fa0'; x.font = '900 52px Arial'; x.textAlign = 'center'; x.fillText('RM', w / 2, 246);
      } else if (kind === 'mu') {
        x.fillStyle = '#d81f26'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#f9e07a'; x.font = '900 58px Arial'; x.textAlign = 'center'; x.fillText('MU', w / 2, 236);
        x.fillStyle = '#f9e07a'; x.fillRect(0, 0, w, 26);
      }
      x.restore();
      x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,0.45)'; x.stroke();
    });
  }
  const crests = [];
  function makeCrest(kind, mood, idx) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.07), M(0x1c1c2a, { roughness: 0.6 }));
    body.position.y = 0.63; g.add(body);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.61), new THREE.MeshBasicMaterial({ map: crestTex(kind), transparent: true, toneMapped: false }));
    front.position.set(0, 0.63, 0.041); g.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.61), new THREE.MeshBasicMaterial({ map: crestTex(kind), transparent: true, toneMapped: false }));
    back.position.set(0, 0.63, -0.041); back.rotation.y = Math.PI; g.add(back);
    const eyeG = new THREE.Group(); eyeG.position.set(0, 0.9, 0.02); g.add(eyeG);
    const whiteM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const blackM = M(0x121212, { roughness: 0.4 });
    const pupils = [];
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), whiteM); w.scale.set(0.95, 1.1, 0.55); w.position.set(sx * 0.12, 0, 0); eyeG.add(w);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), blackM); p.position.set(sx * 0.115, 0, 0.042); eyeG.add(p); pupils.push(p);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.03), blackM); b.position.set(sx * 0.12, 0.115, 0.055); b.rotation.z = sx * (mood === 'angry' ? 0.42 : -0.12); eyeG.add(b);
    }
    const limbM = M(0x15151c, { roughness: 0.5 });
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 6), limbM); leg.position.set(sx * 0.12, 0.17, 0); g.add(leg);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), limbM); shoe.scale.set(1.2, 0.6, 1.6); shoe.position.set(sx * 0.12, 0.03, 0.03); g.add(shoe);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 6), limbM); arm.position.set(sx * 0.3, 0.58, 0); arm.rotation.z = sx * 0.5; g.add(arm);
    }
    g.userData = { pupils, phase: idx * 1.37 };
    return g;
  }
  const CREST_DEF = [
    { kind: 'bar', mood: 'angry', pos: [-1.0, 0, 0.95], s: 1.18, side: -1 },
    { kind: 'mia', mood: 'smug', pos: [-2.28, 0.52, -0.35], s: 0.82, side: -1 },
    { kind: 'psg', mood: 'smug', pos: [-2.16, 1.04, -0.35], s: 0.82, side: -1 },
    { kind: 'arg', mood: 'happy', pos: [-1.86, 1.56, -0.35], s: 0.82, side: -1 },
    { kind: 'rm', mood: 'angry', pos: [1.0, 0, 0.95], s: 1.18, side: 1 },
    { kind: 'mu', mood: 'smug', pos: [2.28, 0.52, -0.35], s: 0.82, side: 1 },
    { kind: 'juv', mood: 'smug', pos: [2.16, 1.04, -0.35], s: 0.82, side: 1 },
    { kind: 'nas', mood: 'happy', pos: [1.86, 1.56, -0.35], s: 0.82, side: 1 },
  ];
  for (const d of CREST_DEF) {
    const c = makeCrest(d.kind, d.mood, crests.length);
    c.position.set(d.pos[0], d.pos[1], d.pos[2]); c.scale.setScalar(d.s); c.userData.side = d.side; c.userData.baseY = d.pos[1];
    c.traverse(o => { if (o.isMesh) o.castShadow = true; });
    scene.add(c); crests.push(c);
  }

  // ---- trophies (instanced) ----
  const cupPts = [
    new THREE.Vector2(0.001, 0.0), new THREE.Vector2(0.075, 0.0), new THREE.Vector2(0.075, 0.03),
    new THREE.Vector2(0.028, 0.05), new THREE.Vector2(0.022, 0.095), new THREE.Vector2(0.062, 0.115),
    new THREE.Vector2(0.08, 0.19), new THREE.Vector2(0.068, 0.19), new THREE.Vector2(0.05, 0.13),
    new THREE.Vector2(0.001, 0.125),
  ];
  const cupGeo = new THREE.LatheGeometry(cupPts, 12);
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xdfe5ee, roughness: 0.22, metalness: 0.92 });
  const TRO_COLS = 7, TRO_ROWS = 7, TRO_N = TRO_COLS * TRO_ROWS;
  const trophies = new THREE.InstancedMesh(cupGeo, silverMat, TRO_N * 2);
  trophies.castShadow = false; scene.add(trophies);
  const troBase = [];
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < TRO_N; i++) {
      const col = i % TRO_COLS, row = Math.floor(i / TRO_COLS);
      const x = (side === 0 ? -0.42 : 0.42) + (col - (TRO_COLS - 1) / 2) * 0.088;
      const y = 0.03 + row * 0.155;
      troBase.push({ x, y, z: 0.62, order: i, side });
    }
  }

  // ---- golden balls + boots (instanced) ----
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.18, metalness: 0.95, emissive: 0x3a2400, emissiveIntensity: 0.35 });
  const ballGeo = new THREE.SphereGeometry(0.055, 18, 14);
  const balls = new THREE.InstancedMesh(ballGeo, goldMat, 16);
  const bootGeo = new THREE.SphereGeometry(0.058, 16, 12);
  const boots = new THREE.InstancedMesh(bootGeo, goldMat, 12);
  scene.add(balls); scene.add(boots);
  const trayPos = {
    m: { x: -0.98, ballY: 2.5, bootY: 2.8, z: 0.28 },
    r: { x: 0.98, ballY: 2.5, bootY: 2.8, z: 0.28 },
  };
  function slotPos(who, kind, idx) {
    const tp = trayPos[who]; const cols = 4;
    const col = idx % cols, row = Math.floor(idx / cols);
    const baseY = kind === 'ball' ? tp.ballY : tp.bootY;
    return [tp.x + (col - 1.5) * 0.135, baseY - row * 0.13, tp.z];
  }

  // ---- water plane ----
  const waterTex = ctex(256, 256, (x, w, h) => {
    x.fillStyle = '#1a66b8'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(190,230,255,0.35)'; x.lineWidth = 4;
    for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(0, i * 30 + 8); for (let px = 0; px <= w; px += 32) x.lineTo(px, i * 30 + 8 + Math.sin(px * 0.06 + i) * 7); x.stroke(); }
  });
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(6, 5);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshStandardMaterial({ map: waterTex, color: 0x8fd0ff, transparent: true, opacity: 0, roughness: 0.12, metalness: 0.4, emissive: 0x0a2a55, emissiveIntensity: 0.5 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.035, 1.6); scene.add(water);

  // ---- boat ----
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
  boat.position.set(0.72, 0, 1.25); boat.scale.setScalar(0.001); boat.visible = false; scene.add(boat);

  // ---- vote cards (end scene) ----
  function cardTex(label, bg, fg) {
    return ctex(512, 180, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      const r = 34; x.beginPath(); x.moveTo(r, 6); x.arcTo(w - 6, 6, w - 6, h - 6, r); x.arcTo(w - 6, h - 6, 6, h - 6, r); x.arcTo(6, h - 6, 6, 6, r); x.arcTo(6, 6, w - 6, 6, r); x.closePath();
      x.fillStyle = bg; x.fill(); x.lineWidth = 10; x.strokeStyle = 'rgba(255,255,255,0.85)'; x.stroke();
      x.fillStyle = fg; x.font = `900 86px ${RTL_FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(label + ' ✓', w / 2, h / 2 + 6);
    });
  }
  const cardM = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.37), new THREE.MeshBasicMaterial({ map: cardTex('ميسي', '#1f5fd0', '#ffffff'), transparent: true, toneMapped: false }));
  cardM.position.set(-0.95, 0.62, 1.55); cardM.visible = false; scene.add(cardM);
  const cardR = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.37), new THREE.MeshBasicMaterial({ map: cardTex('رونالدو', '#f2b705', '#1a1a1a'), transparent: true, toneMapped: false }));
  cardR.position.set(0.95, 0.62, 1.55); cardR.visible = false; scene.add(cardR);

  // ---- characters ----
  function makeToon(o) {
    const root = new THREE.Group();
    const skin = M(o.skin, { roughness: 0.6 });
    const skinDark = M(o.skinDark, { roughness: 0.6 });
    const jersey = M(o.jersey, { roughness: 0.72 });
    const shortsM = M(o.shorts, { roughness: 0.75 });
    const hairM = M(o.hair, { roughness: 0.85 });
    const white = M(0xf4f4f8, { roughness: 0.5 });
    const darkM = M(0x18151c, { roughness: 0.6 });
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.34, 6, 12), skin); leg.position.set(sx * 0.135, 0.44, 0); root.add(leg);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.17, 12), M(o.sock, { roughness: 0.85 })); sock.position.set(sx * 0.135, 0.24, 0); root.add(sock);
      const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 6, 12), white); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.15, 1, 0.85); shoe.position.set(sx * 0.135, 0.085, 0.06); root.add(shoe);
    }
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.265, 0.34, 20), shortsM); shorts.position.y = 0.78; shorts.scale.z = 0.8; root.add(shorts);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.265, 0.30, 8, 22), jersey); torso.position.y = 1.16; torso.scale.set(1, 1, 0.74); root.add(torso);
    const numTex = ctex(256, 256, (x) => { x.clearRect(0, 0, 256, 256); x.fillStyle = o.numColor; x.font = '900 176px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.number, 128, 140); });
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: numTex, transparent: true, toneMapped: false, depthWrite: false }));
    num.position.set(0, 1.16, 0.205); root.add(num);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.022, 8, 18), M(o.collar, { roughness: 0.7 })); collar.rotation.x = Math.PI / 2; collar.position.y = 1.47; root.add(collar);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.16, 12), skin); neck.position.y = 1.47; root.add(neck);

    const head = new THREE.Group(); head.position.set(0, 1.53, 0); root.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 24), skin); skull.position.y = 0.34; head.add(skull);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), skin); ear.scale.set(0.55, 1, 0.8); ear.position.set(sx * 0.352, 0.36, 0.02); head.add(ear);
    }
    const eyeW = M(0xffffff, { roughness: 0.25 });
    const irisM = M(o.iris, { roughness: 0.3 });
    const pupils = [];
    for (const sx of [-1, 1]) {
      const wh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), eyeW); wh.scale.set(0.9, 1.12, 0.55); wh.position.set(sx * 0.125, 0.41, 0.3); head.add(wh);
      const ir = new THREE.Mesh(new THREE.SphereGeometry(0.047, 14, 12), irisM); ir.position.set(sx * 0.122, 0.405, 0.343); head.add(ir); pupils.push(ir);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 8), darkM); pu.position.set(sx * 0.12, 0.405, 0.362); head.add(pu);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); gl.position.set(sx * 0.12 + 0.016, 0.422, 0.374); head.add(gl);
    }
    const brows = [];
    for (const sx of [-1, 1]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.036, 0.04), M(o.hair, { roughness: 0.8 })); br.position.set(sx * 0.125, 0.535, 0.3); head.add(br); brows.push(br);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), skinDark); nose.scale.set(1, 0.9, 1.05); nose.position.set(0, 0.335, 0.348); head.add(nose);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.375, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.44), hairM);
    hair.position.y = 0.34; hair.rotation.x = -0.22; head.add(hair);
    if (o.quiff) {
      const q = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 6, 10), hairM); q.rotation.z = Math.PI / 2; q.rotation.x = 0.25; q.position.set(0.02, 0.69, 0.13); head.add(q);
    }
    if (o.beard) {
      const brd = new THREE.Mesh(new THREE.SphereGeometry(0.368, 28, 18, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44), hairM);
      brd.scale.set(0.99, 0.86, 1.03); brd.position.set(0, 0.34, 0.01); head.add(brd);
    }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.013, 8, 16, Math.PI), darkM);
    mouth.rotation.z = Math.PI; mouth.position.set(0, 0.255, o.beard ? 0.352 : 0.34); head.add(mouth);

    function makeArm(side) {
      const sh = new THREE.Group(); sh.position.set(side * 0.3, 1.37, 0); root.add(sh);
      const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.18, 6, 12), jersey); up.position.y = -0.12; sh.add(up);
      const el = new THREE.Group(); el.position.y = -0.26; sh.add(el);
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 6, 12), skin); fore.position.y = -0.13; el.add(fore);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), skin); hand.position.y = -0.29; el.add(hand);
      return { sh, el };
    }
    const armA = makeArm(1), armB = makeArm(-1);
    root.traverse(o2 => { if (o2.isMesh) { o2.castShadow = true; } });
    return { root, head, armA, armB, brows, mouth, pupils };
  }

  const messi = makeToon({ skin: 0xe6b28c, skinDark: 0xd39b76, jersey: 0xf2a3b8, shorts: 0xf4f0f2, sock: 0xffffff, hair: 0x3a2418, iris: 0x5a3a22, number: '10', numColor: '#3a1f2a', collar: 0xffffff, beard: true });
  messi.root.position.set(-0.98, 0, 0.55); scene.add(messi.root);
  const ronaldo = makeToon({ skin: 0xdfa67c, skinDark: 0xcb9067, jersey: 0xf5d417, shorts: 0xf5d417, sock: 0xffffff, hair: 0x1c1512, iris: 0x3a2a1a, number: '7', numColor: '#2a2408', collar: 0x1c1512, quiff: true });
  ronaldo.root.position.set(0.98, 0, 0.55); scene.add(ronaldo.root);

  // ---- crowd (instanced) ----
  const crowd = [];
  {
    const r = rng(4242);
    for (let row = 0; row < 9; row++) {
      for (const side of [-1, 1]) {
        for (let c = 0; c < 5; c++) {
          const z = 1.75 + row * 0.72 + (r() - 0.5) * 0.15;
          const x = side * (0.66 + c * 0.52 + (r() - 0.5) * 0.1 + row * 0.05);
          const shirt = r() < 0.48 ? 0xf2a3b8 : r() < 0.9 ? 0xf5d417 : 0xf2f2f5;
          crowd.push({ x, z, shirt, skin: [0xe6b28c, 0xdfa67c, 0xc98e63, 0xf0c39d][Math.floor(r() * 4)], phase: r() * 6.3, row, side, h: 0.92 + r() * 0.18 });
        }
      }
    }
  }
  const fanBody = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.15, 0.24, 6, 10), new THREE.MeshStandardMaterial({ roughness: 0.7 }), crowd.length);
  const fanHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.105, 12, 10), new THREE.MeshStandardMaterial({ roughness: 0.6 }), crowd.length);
  fanBody.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(crowd.length * 3), 3);
  fanHead.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(crowd.length * 3), 3);
  for (let i = 0; i < crowd.length; i++) {
    const c = crowd[i]; const col = new THREE.Color(c.shirt), sk = new THREE.Color(c.skin);
    fanBody.setColorAt(i, col); fanHead.setColorAt(i, sk);
  }
  fanBody.instanceColor.needsUpdate = true; fanHead.instanceColor.needsUpdate = true;
  scene.add(fanBody); scene.add(fanHead);
  const crowdFlags = [];
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.34), new THREE.MeshBasicMaterial({ color: [0x5fc8ff, 0xf5d417, 0xffffff, 0xf2a3b8][i % 4], side: THREE.DoubleSide, toneMapped: false }));
    f.visible = false; scene.add(f); crowdFlags.push(f);
  }

  // ---- gold confetti (end) ----
  const confN = 170;
  const confPos = new Float32Array(confN * 3);
  { const r = rng(777); for (let i = 0; i < confN; i++) { confPos[i * 3] = (r() - 0.5) * 9; confPos[i * 3 + 1] = r() * 8; confPos[i * 3 + 2] = 1 + r() * 9; } }
  const confGeo = new THREE.BufferGeometry(); confGeo.setAttribute('position', new THREE.BufferAttribute(confPos, 3));
  const confetti = new THREE.Points(confGeo, new THREE.PointsMaterial({ color: 0xffd54a, size: 0.085, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  scene.add(confetti);

  // ---- camera rig ----
  const CAM = {
    wide: { p: [0, 1.92, 10.6], l: [0, 0.95, 0], f: 46, mx: 0.16 },
    messi: { p: [-1.05, 1.86, 6.5], l: [-0.98, 1.32, 0.2], f: 42, mx: 0.08 },
    ronaldo: { p: [1.05, 1.86, 6.5], l: [0.98, 1.32, 0.2], f: 42, mx: 0.08 },
    left: { p: [-1.5, 1.55, 5.2], l: [-1.85, 1.35, -0.3], f: 44, mx: 0.07 },
    right: { p: [1.5, 1.55, 5.2], l: [1.85, 1.35, -0.3], f: 44, mx: 0.07 },
    ballsM: { p: [-0.42, 2.22, 5.3], l: [-0.85, 1.78, 0.1], f: 44, mx: 0.06 },
    ballsR: { p: [0.42, 2.22, 5.3], l: [0.85, 1.78, 0.1], f: 44, mx: 0.06 },
    bootsM: { p: [-0.42, 2.42, 5.5], l: [-0.85, 1.98, 0.1], f: 44, mx: 0.06 },
    bootsR: { p: [0.42, 2.42, 5.5], l: [0.85, 1.98, 0.1], f: 44, mx: 0.06 },
    boat: { p: [0.55, 1.85, 5.6], l: [0.55, 0.95, 0.6], f: 44, mx: 0.08 },
    water: { p: [0.2, 2.7, 9.2], l: [0.3, 1.05, 0], f: 46, mx: 0.16 },
    crowd_rise: { p: [0, 4.4, 12.6], l: [0, 0.95, 0.5], f: 46, mx: 0.16 },
    crowd: { p: [0, 5.3, 13.6], l: [0, 0.92, 0.8], f: 46, mx: 0.16 },
    end: { p: [0, 5.6, 14.0], l: [0, 0.9, 0.8], f: 44, mx: 0.2 },
  };
  function camPose(name, t, shot) {
    const c = CAM[name] || CAM.wide;
    const dur = shot ? Math.max(0.2, shot.e - shot.s) : 1;
    const u = shot ? clamp((t - shot.s) / dur, 0, 1) : 0.5;
    const drift = Math.sin(t * 0.55) * c.mx;
    const p = [c.p[0] + drift, c.p[1] + Math.sin(t * 0.4 + 1.2) * 0.05, c.p[2]];
    const l = [c.l[0] + Math.sin(t * 0.3) * 0.05, c.l[1], c.l[2]];
    if (name === 'end' || name === 'crowd') { p[2] -= u * 0.9; p[1] += u * 0.25; }
    if (name === 'crowd_rise') { p[2] -= u * 1.2; }
    return { p, l, f: c.f };
  }

  // ---- poses ----
  const POSES = {
    idle: { aZ: 0.16, aX: 0, aE: 0.08, bZ: -0.16, bX: 0, bE: -0.08, br: 0.08, sm: 0.35 },
    upA: { aZ: 2.55, aX: 0.02, aE: 0.12, bZ: -0.2, bX: 0, bE: -0.1, br: 0.05, sm: 0.9 },
    upBoth: { aZ: 2.5, aX: 0.04, aE: 0.14, bZ: -2.5, bX: 0.04, bE: -0.14, br: 0.02, sm: 0.95 },
    hips: { aZ: 0.78, aX: -0.15, aE: -1.5, bZ: -0.78, bX: -0.15, bE: 1.5, br: 0.12, sm: 0.3 },
    crossed: { aZ: 0.34, aX: -1.05, aE: -1.42, bZ: -0.34, bX: -1.05, bE: 1.42, br: 0.32, sm: 0.15 },
    present: { aZ: 1.12, aX: -0.45, aE: 0.28, bZ: -0.2, bX: 0, bE: -0.1, br: 0.08, sm: 0.5 },
    shade: { aZ: 1.3, aX: -1.0, aE: -1.82, bZ: -0.2, bX: 0, bE: -0.1, br: 0.18, sm: 0.2 },
  };
  function kf(t, name, extra) { return Object.assign({ t }, POSES[name], extra || {}); }
  const MESSI_KEYS = [
    kf(0.0, 'upA', { hy: 0.12 }), kf(3.8, 'crossed', { hy: 0.5, br: 0.1 }), kf(6.4, 'present', { hy: -0.05 }),
    kf(8.8, 'hips', { hy: -0.45 }), kf(10.8, 'upA', { hy: -0.15 }), kf(12.8, 'hips', { hy: 0.5 }),
    kf(14.8, 'upA', { hy: 0.1 }), kf(16.8, 'crossed', { hy: 0.5, br: 0.25 }), kf(18.8, 'hips', { hy: -0.45 }),
    kf(20.8, 'upA', { hy: 0 }), kf(22.8, 'upA', { hy: 0.05 }), kf(24.8, 'crossed', { hy: 0.5, br: 0.3 }),
    kf(26.8, 'upBoth', { hy: 0 }), kf(28.8, 'upBoth', { hy: 0.1 }), kf(30.4, 'hips', { hy: 0.5 }),
    kf(32.0, 'upBoth', { hy: 0 }), kf(33.6, 'hips', { hy: 0.5 }), kf(35.2, 'present', { hy: 0.4 }),
    kf(37.6, 'hips', { hy: 0.45, hp: 0.22 }), kf(40.0, 'present', { hy: 0.35, hp: 0.05 }),
    kf(42.4, 'upA', { hy: 0.55, br: 0.45, sm: 0.2 }), kf(44.6, 'present', { hy: -0.4 }), kf(48.4, 'hips', { hy: 0.45 }),
    kf(51.2, 'upA', { hy: 0.1 }), kf(54.4, 'upBoth', { hy: 0 }), kf(57.2, 'upA', { hy: 0.0, wave: 1 }), kf(63.6, 'upBoth', { hy: 0 }),
  ];
  const RONALDO_KEYS = [
    kf(0.0, 'crossed', { hy: -0.5, br: 0.45 }), kf(3.8, 'upA', { hy: 0.12, sm: 0.95, br: 0.2 }),
    kf(6.4, 'crossed', { hy: -0.45, br: 0.3 }), kf(8.8, 'hips', { hy: -0.45 }), kf(10.8, 'crossed', { hy: -0.4 }),
    kf(12.8, 'upA', { hy: 0 }), kf(14.8, 'upA', { hy: 0 }), kf(16.8, 'upBoth', { hy: 0 }),
    kf(18.8, 'present', { hy: 0.4 }), kf(20.8, 'upBoth', { hy: 0 }), kf(22.8, 'crossed', { hy: -0.5, br: 0.35 }),
    kf(24.8, 'upA', { hy: 0 }), kf(26.8, 'crossed', { hy: -0.4 }), kf(28.8, 'crossed', { hy: -0.5, br: 0.4 }),
    kf(30.4, 'upBoth', { hy: 0 }), kf(32.0, 'hips', { hy: -0.45 }), kf(33.6, 'upBoth', { hy: 0 }),
    kf(35.2, 'hips', { hy: -0.45 }), kf(36.2, 'upA', { hy: 0 }), kf(37.6, 'hips', { hy: -0.4, hp: 0.2 }),
    kf(40.0, 'present', { hy: 0.25 }), kf(42.4, 'hips', { hy: -0.5, br: 0.4 }),
    kf(44.6, 'shade', { hy: 0.5 }), kf(48.4, 'hips', { hy: -0.45 }), kf(51.2, 'upBoth', { hy: 0 }),
    kf(54.4, 'upBoth', { hy: 0 }), kf(57.2, 'upA', { hy: -0.05, wave: 1 }), kf(63.6, 'upBoth', { hy: 0 }),
  ];
  function evalKeys(keys, t) {
    let i = 0; while (i + 1 < keys.length && keys[i + 1].t <= t) i++;
    const cur = keys[i], prev = keys[Math.max(0, i - 1)];
    const k = i === 0 ? 1 : smoothstep((t - cur.t) / 0.32);
    const out = {};
    for (const key of ['aZ', 'aX', 'aE', 'bZ', 'bX', 'bE', 'hy', 'hp', 'br', 'sm', 'wave']) {
      const a = prev[key] || 0, b = cur[key] || 0; out[key] = lerp(a, b, k);
    }
    out.since = t - cur.t;
    return out;
  }
  function applyChar(ch, keys, t, phase, tonic) {
    const p = evalKeys(keys, t);
    const breathe = Math.sin(t * 2.2 + phase) * 0.012;
    ch.root.position.y = breathe + (p.wave ? Math.abs(Math.sin(t * 4.5 + phase)) * 0.03 : 0);
    ch.root.rotation.z = tonic;
    ch.armA.sh.rotation.set(p.aX, 0, p.aZ + (p.wave ? Math.sin(t * 8.5) * 0.22 : 0));
    ch.armA.el.rotation.z = p.aE;
    ch.armB.sh.rotation.set(p.bX, 0, p.bZ);
    ch.armB.el.rotation.z = p.bE;
    ch.head.rotation.set(p.hp - 0.03 + Math.sin(t * 1.7 + phase) * 0.02, p.hy + Math.sin(t * 0.9 + phase) * 0.06, Math.sin(t * 1.1 + phase) * 0.02);
    for (const [i, sx] of [[0, -1], [1, 1]]) {
      ch.brows[i].rotation.z = sx * (0.06 + p.br * 0.55);
      ch.brows[i].position.y = 0.535 + p.br * 0.02;
    }
    ch.mouth.scale.y = 0.35 + p.sm * 0.85;
    ch.mouth.scale.x = 0.9 + p.sm * 0.2;
  }

  // ---- instanced matrix helpers ----
  const dummy = new THREE.Object3D();
  function setInst(mesh, i, x, y, z, sx, sy, sz, ry) {
    dummy.position.set(x, y, z); dummy.rotation.set(0, ry || 0, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  function resetInst(mesh, i) { dummy.position.set(0, -50, 0); dummy.scale.set(0.0001, 0.0001, 0.0001); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }

  // ================= per-frame update =================
  function update(t) {
    const si = shotIndexAt(t), shot = SHOTS[si];

    // camera
    const pose = camPose(shot.cam, t, shot);
    if (si > 0) {
      const prevS = SHOTS[si - 1];
      const k = smoothstep((t - shot.s) / 0.42);
      if (k < 1) {
        const pp = camPose(prevS.cam, prevS.e, prevS);
        pose.p = [lerp(pp.p[0], pose.p[0], k), lerp(pp.p[1], pose.p[1], k), lerp(pp.p[2], pose.p[2], k)];
        pose.l = [lerp(pp.l[0], pose.l[0], k), lerp(pp.l[1], pose.l[1], k), lerp(pp.l[2], pose.l[2], k)];
        pose.f = lerp(pp.f, pose.f, k);
      }
    }
    let shake = 0;
    if (t > 54.4 && t < 58.5) shake = Math.sin((t - 54.4) * 26) * 0.018 * (1 - clamp((t - 55.6) / 2.9, 0, 1));
    camera.position.set(pose.p[0] + shake, pose.p[1] + shake * 0.6, pose.p[2]);
    camera.fov = pose.f; camera.updateProjectionMatrix();
    camera.lookAt(pose.l[0], pose.l[1], pose.l[2]);

    // characters
    applyChar(messi, MESSI_KEYS, t, 0.0, 0.03);
    applyChar(ronaldo, RONALDO_KEYS, t, 1.7, -0.025);
    if (t > 44.7 && t < 48.4) {
      ronaldo.head.rotation.y = Math.sin((t - 44.7) * 2.6) * 0.85;
    }

    // crests bounce
    for (const c of crests) {
      const side = c.userData.side;
      const active = (shot.cam === 'left' && side < 0) || (shot.cam === 'right' && side > 0) || (shot.cam === 'wide' && shot.e > 28 && shot.e < 38);
      const amp = active ? 0.16 : 0.055;
      const sp = active ? 7.5 : 2.4;
      c.position.y = c.userData.baseY + Math.abs(Math.sin(t * sp + c.userData.phase)) * amp;
      c.rotation.z = Math.sin(t * sp * 0.5 + c.userData.phase) * (active ? 0.1 : 0.035);
      for (const p of c.userData.pupils) { p.position.x = (side < 0 ? 1 : -1) * 0.012 + Math.sin(t * 1.3 + c.userData.phase) * 0.012; }
    }

    // trophies
    {
      const score = scoreInfo(t);
      const cnt = [0, 0];
      const durA = 0.9;
      const mNow = score.from.m + (score.to.m - score.from.m) * easeOut(clamp((t - score.at) / durA, 0, 1));
      const rNow = score.from.r + (score.to.r - score.from.r) * easeOut(clamp((t - score.at) / durA, 0, 1));
      cnt[0] = Math.round(mNow); cnt[1] = Math.round(rNow);
      for (let k = 0; k < troBase.length; k++) {
        const b = troBase[k];
        const shown = b.order < cnt[b.side];
        if (shown) {
          const age = t - score.at;
          const fromN = score.from[b.side === 0 ? 'm' : 'r'];
          const pop = b.order < fromN ? 1 : (0.3 + 0.7 * easeOutBack(clamp((age - 0.05 - (b.order - fromN) * 0.015) / 0.25, 0, 1)));
          setInst(trophies, k, b.x, b.y, b.z, pop, pop, pop);
        } else resetInst(trophies, k);
      }
      trophies.instanceMatrix.needsUpdate = true;
    }
    // golden balls & boots
    {
      const pc = popCounts(t);
      const who = ['m', 'r'];
      let idxB = 0, idxBt = 0;
      for (const w of who) {
        for (let i = 0; i < 8; i++) {
          if (i < pc[w].ball) {
            const popTime = POPS[who.indexOf(w)].t + i * POP_GAP;
            const k = easeOutBack(clamp((t - popTime) / 0.22, 0, 1));
            const [x, y, z] = slotPos(w, 'ball', i);
            setInst(balls, idxB, x, y + Math.sin(t * 2 + i) * 0.01, z, k, k, k);
          } else resetInst(balls, idxB);
          idxB++;
        }
        for (let i = 0; i < 6; i++) {
          if (i < pc[w].boot) {
            const popTime = POPS[2 + who.indexOf(w)].t + i * POP_GAP;
            const k = easeOutBack(clamp((t - popTime) / 0.22, 0, 1));
            const [x, y, z] = slotPos(w, 'boot', i);
            setInst(boots, idxBt, x, y + Math.sin(t * 2 + i) * 0.01, z, k * 1.35, k * 0.95, k * 1.05, 0.2);
          } else resetInst(boots, idxBt);
          idxBt++;
        }
      }
      balls.instanceMatrix.needsUpdate = true; boots.instanceMatrix.needsUpdate = true;
    }
    // water
    {
      let op = 0;
      if (t > 40.15) op = clamp((t - 40.15) / 0.55, 0, 1) * 0.78;
      if (t > 44.4) op *= 1 - clamp((t - 44.4) / 1.0, 0, 1);
      water.material.opacity = op;
      water.visible = op > 0.01;
      waterTex.offset.y = t * 0.06; waterTex.offset.x = Math.sin(t * 0.7) * 0.05;
      water.position.y = 0.035 + (t > 40.15 && t < 44.4 ? Math.sin(t * 3) * 0.01 : 0);
    }
    // boat
    {
      if (t > 35.35) {
        boat.visible = true;
        const k = clamp((t - 35.35) / 0.6, 0, 1);
        const drop = (1 - easeOut(k)) * 2.6;
        const settle = t > 35.95 ? Math.exp(-(t - 35.95) * 4) * Math.sin((t - 35.95) * 14) * 0.06 : 0;
        boat.position.y = drop + settle + (t > 40.2 && t < 44.6 ? 0.05 + Math.sin(t * 2.6) * 0.035 : 0);
        boat.rotation.z = (t > 40.2 && t < 44.6 ? Math.sin(t * 2.2) * 0.07 : 0) + settle * 0.6;
        boat.position.x = 0.72 + (t > 40.2 && t < 44.6 ? clamp((t - 40.2) * 0.18, 0, 0.5) : 0);
        boat.scale.setScalar(Math.max(0.001, easeOutBack(k)));
      } else boat.visible = false;
    }
    // vote cards
    {
      const show = t > 54.4;
      cardM.visible = show; cardR.visible = show;
      if (show) {
        const k = easeOutBack(clamp((t - 54.4) / 0.45, 0, 1));
        cardM.scale.setScalar(Math.max(0.001, k)); cardR.scale.setScalar(Math.max(0.001, k));
      }
    }
    // crowd
    {
      const showT = 51.2;
      for (let i = 0; i < crowd.length; i++) {
        const c = crowd[i];
        const rise = clamp((t - showT - c.row * 0.16) / 0.7, 0, 1);
        if (rise <= 0) { setInst(fanBody, i, 0, -60, 0, 0.0001, 0.0001, 0.0001); setInst(fanHead, i, 0, -60, 0, 0.0001, 0.0001, 0.0001); continue; }
        const bob = Math.abs(Math.sin(t * 4.2 + c.phase)) * 0.07;
        const y = -0.7 * (1 - easeOut(rise)) + bob;
        const sc = c.h * rise;
        setInst(fanBody, i, c.x, y + 0.36 * sc, c.z, sc, sc, sc);
        setInst(fanHead, i, c.x, y + 0.72 * sc, c.z, sc, sc, sc);
      }
      fanBody.instanceMatrix.needsUpdate = true; fanHead.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < crowdFlags.length; i++) {
        const f = crowdFlags[i]; const on = t > showT + 1.2;
        f.visible = on;
        if (on) {
          const c = crowd[(i * 13 + 4) % crowd.length];
          f.position.set(c.x, 0.5 + Math.sin(t * 5 + i) * 0.05, c.z + 0.05);
          f.rotation.z = Math.sin(t * 4 + i) * 0.25; f.rotation.y = (i % 2 ? 0.3 : -0.3);
        }
      }
    }
    // confetti
    {
      const on = t > 54.6;
      confetti.material.opacity = on ? clamp((t - 54.6) / 0.6, 0, 1) * 0.95 : 0;
      confetti.visible = on;
      if (on) {
        const arr = confGeo.attributes.position.array;
        for (let i = 0; i < confN; i++) {
          const y = 8 - ((t - 54.6) * 1.35 + (i % 37) * 0.22) % 8;
          arr[i * 3 + 1] = y;
          arr[i * 3] += Math.sin(t * 2 + i) * 0.004;
        }
        confGeo.attributes.position.needsUpdate = true;
      }
    }
    // flag wave
    scene.traverse(o => { if (o.userData && o.userData.flag !== undefined) { o.rotation.y = (o.userData.flag % 2 ? 0.25 : -0.25) + Math.sin(t * 2.4 + o.userData.flag) * 0.18; } });
  }

  return { renderer, glc, scene, camera, update };
}

// =========================================================================
//  OVERLAY (2D canvas: logo, scoreboard, captions)
// =========================================================================
function drawLogo(x) {
  x.save();
  x.translate(34, 34);
  x.strokeStyle = '#ff8a3c'; x.lineWidth = 7; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(4, 56); x.lineTo(26, 6); x.lineTo(48, 56); x.stroke();
  x.beginPath(); x.moveTo(16, 36); x.lineTo(38, 36); x.stroke();
  x.fillStyle = '#ffffff'; x.font = '900 40px Arial, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
  x.fillText('ARENA', 62, 28);
  x.fillStyle = '#ff8a3c'; x.font = '900 20px Arial, sans-serif'; x.fillText('L I V E', 64, 58);
  x.restore();
}
function roundRect(x, rx, ry, w, h, r) {
  x.beginPath(); x.moveTo(rx + r, ry); x.arcTo(rx + w, ry, rx + w, ry + h, r); x.arcTo(rx + w, ry + h, rx, ry + h, r); x.arcTo(rx, ry + h, rx, ry, r); x.arcTo(rx, ry, rx + w, ry, r); x.closePath();
}
function drawBallIcon(x, cx, cy, r) {
  const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.55, '#f5c93a'); g.addColorStop(1, '#b8860b');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
  x.fillStyle = 'rgba(60,40,0,0.55)';
  x.beginPath(); x.arc(cx, cy - r * 0.35, r * 0.22, 0, 6.3); x.fill();
  x.beginPath(); x.arc(cx - r * 0.4, cy + r * 0.25, r * 0.2, 0, 6.3); x.fill();
  x.beginPath(); x.arc(cx + r * 0.4, cy + r * 0.25, r * 0.2, 0, 6.3); x.fill();
}
function drawBootIcon(x, cx, cy, r) {
  const g = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, '#fff0a8'); g.addColorStop(0.6, '#f2c02f'); g.addColorStop(1, '#a9780a');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(cx - r * 0.9, cy - r * 0.85); x.lineTo(cx - r * 0.25, cy - r * 0.85); x.lineTo(cx - r * 0.1, cy + r * 0.05);
  x.lineTo(cx + r * 0.85, cy + r * 0.3); x.quadraticCurveTo(cx + r * 1.05, cy + r * 0.85, cx + r * 0.5, cy + r * 0.85);
  x.lineTo(cx - r * 0.85, cy + r * 0.85); x.closePath(); x.fill();
  x.fillStyle = 'rgba(60,40,0,0.5)'; x.fillRect(cx - r * 0.85, cy + r * 0.55, r * 1.55, r * 0.14);
}
function drawScoreboard(x, t) {
  const info = scoreInfo(t);
  const k = easeOut(clamp((t - info.at) / 0.9, 0, 1));
  const m = Math.round(info.from.m + (info.to.m - info.from.m) * k);
  const r = Math.round(info.from.r + (info.to.r - info.from.r) * k);
  const counting = t - info.at < 0.95 && (info.to.m !== info.from.m || info.to.r !== info.from.r);
  const pulse = counting ? 1 + 0.10 * Math.sin(clamp((t - info.at) / 0.9, 0, 1) * Math.PI) : 1;
  const pc = popCounts(t);
  const cards = [
    { x: 36, name: 'ميسي', num: m, accent: '#59c8ff', nameCol: '#c9ecff', stats: [pc.m.ball, pc.m.boot], side: 'm' },
    { x: 566, name: 'رونالدو', num: r, accent: '#ffd23f', nameCol: '#ffeaa0', stats: [pc.r.ball, pc.r.boot], side: 'r' },
  ];
  for (const c of cards) {
    roundRect(x, c.x, 96, 478, 170, 22);
    x.fillStyle = 'rgba(7,12,28,0.74)'; x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.16)'; x.lineWidth = 3; x.stroke();
    x.save(); roundRect(x, c.x, 96, 478, 170, 22); x.clip();
    x.fillStyle = c.accent; x.fillRect(c.x, 96, 478, 9);
    x.restore();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = c.nameCol; x.font = `800 44px ${RTL_FONT}`;
    x.fillText(c.name, c.x + 239, 138);
    const hasStats = c.stats[0] > 0 || c.stats[1] > 0;
    x.save(); x.translate(c.x + 239, hasStats ? 178 : 200); x.scale(pulse, pulse);
    x.fillStyle = '#ffffff'; x.font = hasStats ? '900 76px Arial, sans-serif' : '900 88px Arial, sans-serif';
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 8; x.lineJoin = 'round';
    x.strokeText(String(c.num), 0, 0); x.fillText(String(c.num), 0, 0);
    x.restore();
    if (hasStats) {
      x.font = '900 32px Arial, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle';
      const by = 233, bx = c.x + 148;
      drawBallIcon(x, bx, by, 13); x.fillText(String(c.stats[0]), bx + 20, by + 1);
      drawBootIcon(x, bx + 96, by, 12); x.fillText(String(c.stats[1]), bx + 116, by + 1);
    }
  }
}
function fitFont(x, text, maxW, size, weight) {
  let s = size;
  while (s > 40) { x.font = `${weight || 900} ${s}px ${RTL_FONT}`; if (x.measureText(text).width <= maxW) break; s -= 4; }
  return s;
}
function drawCaption(x, t, shot) {
  const age = t - shot.s;
  if (age < 0) return;
  const lines = shot.lines;
  const n = lines.length;
  const a = clamp(age / 0.16, 0, 1);
  const sc = 0.84 + 0.16 * easeOutBack(clamp(age / 0.34, 0, 1));
  const baseY = n === 1 ? (shot.sub ? 318 : 350) : (shot.sub ? 268 : 318);
  const lineH = n === 1 ? 0 : 112;
  for (let i = 0; i < n; i++) {
    const [txt, style] = lines[i];
    const size = fitFont(x, txt, 992, 102, 900);
    const y = baseY + i * Math.max(lineH, size * 0.98);
    x.save();
    x.globalAlpha = a;
    x.translate(540, y); x.scale(sc, sc);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `900 ${size}px ${RTL_FONT}`;
    x.lineJoin = 'round'; x.lineWidth = size * 0.19; x.strokeStyle = 'rgba(8,8,14,0.96)';
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 14; x.shadowOffsetY = 6;
    x.strokeText(txt, 0, 0);
    x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
    x.fillStyle = style === 1 ? '#ffd83a' : '#ffffff';
    x.fillText(txt, 0, 0);
    x.restore();
  }
  if (shot.sub) {
    const sz = fitFont(x, shot.sub, 900, 54, 800);
    x.save(); x.globalAlpha = a;
    x.translate(540, (n === 1 ? 318 : 268) + n * 112 + 40); x.scale(sc, sc);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${sz}px ${RTL_FONT}`;
    x.lineJoin = 'round'; x.lineWidth = sz * 0.2; x.strokeStyle = 'rgba(8,8,14,0.95)'; x.strokeText(shot.sub, 0, 0);
    x.fillStyle = '#ffffff'; x.fillText(shot.sub, 0, 0);
    x.restore();
  }
}
function drawOverlay(x, t) {
  const vg = x.createLinearGradient(0, 0, 0, 560);
  vg.addColorStop(0, 'rgba(4,6,18,0.55)'); vg.addColorStop(0.75, 'rgba(4,6,18,0.18)'); vg.addColorStop(1, 'rgba(4,6,18,0)');
  x.fillStyle = vg; x.fillRect(0, 0, W, 560);
  const si = shotIndexAt(t), shot = SHOTS[si];
  drawLogo(x);
  drawScoreboard(x, t);
  drawCaption(x, t, shot);
}

// =========================================================================
//  BOOT + PREVIEW CONTROLS
// =========================================================================
export async function boot(canvas, loadEl) {
  const ctx = canvas.getContext('2d');
  try {
    await Promise.all([
      document.fonts.load('900 100px Cairo'), document.fonts.load('800 44px Cairo'),
      document.fonts.load('900 100px CairoLocal'),
    ]);
  } catch (e) { }
  await document.fonts.ready.catch(() => { });
  const world = buildWorld();
  let curT = 0;
  function renderFrame(t) {
    t = clamp(t, 0, DUR);
    world.update(t);
    world.renderer.render(world.scene, world.camera);
    ctx.drawImage(world.glc, 0, 0, W, H);
    drawOverlay(ctx, t);
  }
  window.__seek = (t) => { curT = t; renderFrame(t); };
  window.__probe = (t) => { renderFrame(t); return { t, shot: SHOTS[shotIndexAt(t)].cam }; };
  window.__diag = () => ({ calls: world.renderer.info.render.calls, tris: world.renderer.info.render.triangles, size: [W, H] });
  window.ARENA_DUR = DUR;

  window.__offlineAudio = async () => {
    const sr = 48000;
    const oac = new OfflineAudioContext(2, Math.ceil(sr * (DUR + 0.3)), sr);
    const ev = scheduleAudio(oac, oac.destination, 0, 0);
    const buf = await oac.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
    let peak = 0; for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (a > peak) peak = a; }
    const g = peak > 0.96 ? 0.96 / peak : 1;
    const ab = new ArrayBuffer(44 + n * 4); const dv = new DataView(ab);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); ws(8, 'WAVE'); ws(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
    ws(36, 'data'); dv.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) {
      dv.setInt16(44 + i * 4, Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), true);
      dv.setInt16(44 + i * 4 + 2, Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), true);
    }
    const u8 = new Uint8Array(ab); let s = ''; const CH = 0x8000;
    for (let k = 0; k < u8.length; k += CH) s += String.fromCharCode.apply(null, u8.subarray(k, k + CH));
    return { b64: btoa(s), events: ev, peak: +peak.toFixed(3), samples: n };
  };

  const pp = document.getElementById('pp'), slider = document.getElementById('t'), tm = document.getElementById('tm');
  let playing = false, actx = null, liveGain = null, lastTs = 0;
  function stopAudio() { if (liveGain) { try { liveGain.gain.value = 0; liveGain.disconnect(); } catch (e) { } liveGain = null; } }
  function startAudio(from) {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      stopAudio();
      liveGain = actx.createGain(); liveGain.connect(actx.destination);
      scheduleAudio(actx, liveGain, actx.currentTime + 0.1, from);
    } catch (e) { }
  }
  function fmt(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + (s < 10 ? '0' : '') + s; }
  function tick(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000); lastTs = ts;
    curT += dt;
    if (curT >= DUR) { curT = DUR; playing = false; stopAudio(); pp.textContent = '↻'; }
    renderFrame(curT);
    if (slider) slider.value = curT; if (tm) tm.textContent = fmt(curT);
    if (playing) requestAnimationFrame(tick);
  }
  if (pp) pp.addEventListener('click', () => {
    if (playing) { playing = false; stopAudio(); pp.textContent = '▶'; return; }
    if (curT >= DUR - 0.05) curT = 0;
    playing = true; lastTs = 0; pp.textContent = '❚❚';
    startAudio(curT); requestAnimationFrame(tick);
  });
  if (slider) {
    slider.max = DUR;
    slider.addEventListener('input', () => {
      curT = parseFloat(slider.value) || 0;
      renderFrame(curT); if (tm) tm.textContent = fmt(curT);
      if (playing) startAudio(curT);
    });
  }
  window.__isPlaying = () => playing;

  renderFrame(0);
  window.__ready = true;
  if (loadEl) loadEl.style.display = 'none';
}
