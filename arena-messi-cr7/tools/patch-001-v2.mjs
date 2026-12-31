// One-off patch v2: apply round-2 visual fixes to arena-messi-cr7/app.js, then split into scene.js + app.js.
import fs from 'node:fs';
const P = 'arena-messi-cr7/app.js';
let s = fs.readFileSync(P, 'utf8');
function rep(a, b) {
  if (!s.includes(a)) { console.error('MISSING ANCHOR: ' + a.slice(0, 90)); process.exit(1); }
  s = s.replace(a, b);
}

rep("renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;",
  "renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.14;");
rep("scene.add(new THREE.AmbientLight(0xcfd8ff, 0.30));", "scene.add(new THREE.AmbientLight(0xcfd8ff, 0.42));");
rep("const hemi = new THREE.HemisphereLight(0x9aa8ff, 0x2c4a22, 0.55); scene.add(hemi);", "const hemi = new THREE.HemisphereLight(0xa8b4ff, 0x35582a, 0.62); scene.add(hemi);");
rep("const sun = new THREE.DirectionalLight(0xfff0d8, 1.95);", "const sun = new THREE.DirectionalLight(0xfff2dc, 2.05);");
rep("new THREE.SphereGeometry(160, 32, 24)", "new THREE.SphereGeometry(230, 32, 24)");
rep("const mtn = new THREE.Mesh(new THREE.PlaneGeometry(180, 30), new THREE.MeshBasicMaterial({ map: mtnTex, transparent: true, depthWrite: false, toneMapped: false }));\n  mtn.position.set(0, 7.2, -66); scene.add(mtn);",
  "const mtn = new THREE.Mesh(new THREE.PlaneGeometry(260, 30), new THREE.MeshBasicMaterial({ map: mtnTex, transparent: true, depthWrite: false, toneMapped: false }));\n  mtn.position.set(0, 8.5, -98); scene.add(mtn);");

{
  const i0 = s.indexOf("  const backStand = new THREE.Mesh(");
  const i1 = s.indexOf("  // ---- floodlight towers ----");
  if (i0 < 0 || i1 < 0) { console.error('stands block missing'); process.exit(1); }
  const block = `  const backStand = new THREE.Mesh(new THREE.BoxGeometry(150, 7, 5), [M(0x101638), M(0x101638), M(0x0d1230), M(0x0d1230), standMat, M(0x101638)]);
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
  for (let i = 0; i < 26; i++) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ color: flagCols[i % flagCols.length], side: THREE.DoubleSide, toneMapped: false }));
    fl.position.set(-60 + i * 4.8, 8.1, -54.5); fl.rotation.y = (i % 2 ? 0.25 : -0.25); scene.add(fl);
    fl.userData.flag = i;
  }

`;
  s = s.slice(0, i0) + block + s.slice(i1);
}

rep("for (const [tx, tz, th] of [[-14, -17, 13.5], [14, -17, 13.5], [-22, -4, 14.5], [22, -4, 14.5]]) {",
  "for (const [tx, tz, th] of [[-8.5, -36, 7.6], [8.5, -36, 7.6], [-27, -52, 12], [27, -52, 12]]) {");
rep("glow.scale.set(17, 17, 1); glow.position.set(tx, th + 0.6, tz + 0.6); scene.add(glow);",
  "glow.scale.set(11, 11, 1); glow.position.set(tx, th + 0.6, tz + 0.6); scene.add(glow);");
rep("haze.scale.set(120, 42, 1); haze.position.set(0, 5, -52); scene.add(haze);",
  "haze.scale.set(190, 48, 1); haze.position.set(0, 4.5, -78); scene.add(haze);");
rep("const cx = side * (2.12 - i * 0.14);", "const cx = side * (2.24 - i * 0.13);");

{
  const i0 = s.indexOf("  const CREST_DEF = [");
  const i1 = s.indexOf("  for (const d of CREST_DEF) {");
  if (i0 < 0 || i1 < 0) { console.error('crest def missing'); process.exit(1); }
  const def = `  const CREST_DEF = [
    { kind: 'bar', mood: 'angry', pos: [-1.95, 0, 0.85], s: 0.98, side: -1 },
    { kind: 'mia', mood: 'smug', pos: [-2.46, 0.52, -0.35], s: 0.78, side: -1 },
    { kind: 'psg', mood: 'smug', pos: [-2.32, 1.04, -0.35], s: 0.78, side: -1 },
    { kind: 'arg', mood: 'happy', pos: [-1.98, 1.56, -0.35], s: 0.78, side: -1 },
    { kind: 'rm', mood: 'angry', pos: [1.95, 0, 0.85], s: 0.98, side: 1 },
    { kind: 'mu', mood: 'smug', pos: [2.46, 0.52, -0.35], s: 0.78, side: 1 },
    { kind: 'juv', mood: 'smug', pos: [2.32, 1.04, -0.35], s: 0.78, side: 1 },
    { kind: 'nas', mood: 'happy', pos: [1.98, 1.56, -0.35], s: 0.78, side: 1 },
  ];
`;
  s = s.slice(0, i0) + def + s.slice(i1);
}

rep("messi.root.position.set(-0.98, 0, 0.55); scene.add(messi.root);", "messi.root.position.set(-0.88, 0, 0.55); scene.add(messi.root);");
rep("ronaldo.root.position.set(0.98, 0, 0.55); scene.add(ronaldo.root);", "ronaldo.root.position.set(0.88, 0, 0.55); scene.add(ronaldo.root);");
rep("const messi = makeToon({ skin: 0xe6b28c, skinDark: 0xd39b76, jersey: 0xf2a3b8, shorts: 0xf4f0f2, sock: 0xffffff, hair: 0x3a2418, iris: 0x5a3a22, number: '10', numColor: '#3a1f2a', collar: 0xffffff, beard: true });",
  "const messi = makeToon({ skin: 0xeec09a, skinDark: 0xd9a37e, jersey: 0xff9ec4, shorts: 0xf7f1f4, sock: 0xffffff, hair: 0x4a2c19, iris: 0x5a3a22, number: '10', numColor: '#4a2030', collar: 0xffffff, beard: true });");
rep("const ronaldo = makeToon({ skin: 0xdfa67c, skinDark: 0xcb9067, jersey: 0xf5d417, shorts: 0xf5d417, sock: 0xffffff, hair: 0x1c1512, iris: 0x3a2a1a, number: '7', numColor: '#2a2408', collar: 0x1c1512, quiff: true });",
  "const ronaldo = makeToon({ skin: 0xe3ad84, skinDark: 0xcf946a, jersey: 0xffd81c, shorts: 0xffd81c, sock: 0xffffff, hair: 0x201812, iris: 0x3a2a1a, number: '7', numColor: '#2a2408', collar: 0x1c1512, quiff: true });");
rep("const brd = new THREE.Mesh(new THREE.SphereGeometry(0.368, 28, 18, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44), hairM);\n      brd.scale.set(0.99, 0.86, 1.03); brd.position.set(0, 0.34, 0.01); head.add(brd);",
  "const brd = new THREE.Mesh(new THREE.SphereGeometry(0.366, 28, 18, 0, Math.PI * 2, Math.PI * 0.63, Math.PI * 0.37), hairM);\n      brd.scale.set(0.97, 0.8, 1.02); brd.position.set(0, 0.34, 0.01); head.add(brd);");

rep("const x = (side === 0 ? -0.42 : 0.42) + (col - (TRO_COLS - 1) / 2) * 0.088;\n      const y = 0.03 + row * 0.155;",
  "const x = (side === 0 ? -0.44 : 0.44) + (col - (TRO_COLS - 1) / 2) * 0.1;\n      const y = 0.03 + row * 0.17;");
rep("const ballGeo = new THREE.SphereGeometry(0.055, 18, 14);", "const ballGeo = new THREE.SphereGeometry(0.062, 18, 14);");
rep("m: { x: -0.98, ballY: 2.5, bootY: 2.8, z: 0.28 },\n    r: { x: 0.98, ballY: 2.5, bootY: 2.8, z: 0.28 },",
  "m: { x: -0.95, ballY: 2.42, bootY: 2.72, z: 0.42 },\n    r: { x: 0.95, ballY: 2.42, bootY: 2.72, z: 0.42 },");
rep("return [tp.x + (col - 1.5) * 0.135, baseY - row * 0.13, tp.z];", "return [tp.x + (col - 1.5) * 0.15, baseY - row * 0.145, tp.z];");
rep("trophies.castShadow = false; scene.add(trophies);", "trophies.castShadow = false; trophies.frustumCulled = false; scene.add(trophies);");
rep("scene.add(balls); scene.add(boots);", "balls.frustumCulled = false; boots.frustumCulled = false; scene.add(balls); scene.add(boots);");
rep("boat.position.set(0.72, 0, 1.25); boat.scale.setScalar(0.001); boat.visible = false; scene.add(boat);",
  "boat.position.set(0.62, 0, 1.0); boat.scale.setScalar(0.001); boat.visible = false; scene.add(boat);");
rep("      if (t > 35.35) {\n        boat.visible = true;", "      if (t > 35.35 && t < 45.6) {\n        boat.visible = true;");
rep("        boat.scale.setScalar(Math.max(0.001, easeOutBack(k)));", "        const fade = t > 44.6 ? 1 - clamp((t - 44.6) / 1.0, 0, 1) : 1;\n        boat.scale.setScalar(Math.max(0.001, 0.85 * easeOutBack(k) * fade));");
rep("        boat.position.x = 0.72 + (t > 40.2 && t < 44.6 ? clamp((t - 40.2) * 0.18, 0, 0.5) : 0);",
  "        boat.position.x = 0.62 + (t > 40.2 && t < 44.6 ? clamp((t - 40.2) * 0.18, 0, 0.5) : 0);");

{
  const i0 = s.indexOf("  const crowd = [];");
  const i1 = s.indexOf("  const fanBody = new THREE.InstancedMesh(");
  if (i0 < 0 || i1 < 0) { console.error('crowd block missing'); process.exit(1); }
  const block = `  const crowd = [];
  {
    const r = rng(4242);
    for (let row = 0; row < 11; row++) {
      for (const side of [-1, 1]) {
        for (let c = 0; c < 5; c++) {
          const z = 1.5 + row * 0.62 + (r() - 0.5) * 0.12;
          const x = side * (0.68 + c * 0.5 + (r() - 0.5) * 0.08 + row * 0.055);
          const shirt = side < 0 ? (r() < 0.86 ? 0xff9ec4 : 0xf7f3f6) : (r() < 0.86 ? 0xffd81c : 0xf7f3f6);
          crowd.push({ x, z, shirt, skin: [0xeec09a, 0xe3ad84, 0xd09a6f, 0xf3cba6][Math.floor(r() * 4)], phase: r() * 6.3, row, side, h: 0.9 + r() * 0.16 });
        }
      }
    }
  }
`;
  s = s.slice(0, i0) + block + s.slice(i1);
}
rep("scene.add(fanBody); scene.add(fanHead);", "fanBody.frustumCulled = false; fanHead.frustumCulled = false;\n  scene.add(fanBody); scene.add(fanHead);");
rep("const rise = clamp((t - showT - c.row * 0.16) / 0.7, 0, 1);", "const rise = clamp((t - showT - c.row * 0.13) / 0.7, 0, 1);");
rep("const f = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.34), new THREE.MeshBasicMaterial({ color: [0x5fc8ff, 0xf5d417, 0xffffff, 0xf2a3b8][i % 4], side: THREE.DoubleSide, toneMapped: false }));",
  "const f = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28), new THREE.MeshBasicMaterial({ color: [0x5fc8ff, 0xffd81c, 0xffffff, 0xff9ec4][i % 4], side: THREE.DoubleSide, toneMapped: false }));");
rep("for (let i = 0; i < 8; i++) {\n    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.46", "for (let i = 0; i < 6; i++) {\n    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.46");
rep("          f.position.set(c.x, 0.5 + Math.sin(t * 5 + i) * 0.05, c.z + 0.05);", "          f.position.set(c.x, 1.2 + Math.sin(t * 5 + i) * 0.05, c.z + 0.05);");
rep("new THREE.PointsMaterial({ color: 0xffd54a, size: 0.085, transparent: true", "new THREE.PointsMaterial({ color: 0xffd54a, size: 0.06, transparent: true");

{
  const i0 = s.indexOf("  const CAM = {");
  const i1 = s.indexOf("  function camPose(name, t, shot) {");
  if (i0 < 0 || i1 < 0) { console.error('CAM missing'); process.exit(1); }
  const cam = `  const CAM = {
    wide: { p: [0, 2.5, 10.2], l: [0, 0.82, 0], f: 46, mx: 0.16 },
    messi: { p: [-1.05, 2.15, 6.3], l: [-0.98, 1.35, 0.2], f: 42, mx: 0.08 },
    ronaldo: { p: [1.05, 2.15, 6.3], l: [0.98, 1.35, 0.2], f: 42, mx: 0.08 },
    left: { p: [-1.55, 1.9, 5.8], l: [-1.95, 1.3, -0.35], f: 44, mx: 0.07 },
    right: { p: [1.55, 1.9, 5.8], l: [1.95, 1.3, -0.35], f: 44, mx: 0.07 },
    ballsM: { p: [-0.42, 2.35, 5.4], l: [-0.9, 1.9, 0.1], f: 44, mx: 0.06 },
    ballsR: { p: [0.42, 2.35, 5.4], l: [0.9, 1.9, 0.1], f: 44, mx: 0.06 },
    bootsM: { p: [-0.42, 2.55, 5.6], l: [-0.9, 2.1, 0.1], f: 44, mx: 0.06 },
    bootsR: { p: [0.42, 2.55, 5.6], l: [0.9, 2.1, 0.1], f: 44, mx: 0.06 },
    boat: { p: [0.3, 2.0, 7.7], l: [0.5, 1.15, 0.8], f: 44, mx: 0.08 },
    water: { p: [0.2, 2.9, 9.2], l: [0.3, 1.1, 0], f: 46, mx: 0.16 },
    crowd_rise: { p: [0, 4.6, 12.4], l: [0, 0.95, 0.6], f: 46, mx: 0.16 },
    crowd: { p: [0, 5.0, 12.2], l: [0, 0.9, 0.7], f: 46, mx: 0.16 },
    end: { p: [0, 5.1, 11.8], l: [0, 1.0, 0.5], f: 44, mx: 0.2 },
  };
`;
  s = s.slice(0, i0) + cam + s.slice(i1);
}

// ---- split into scene.js + app.js ----
const markW = "// =========================================================================\n//  WORLD";
const markO = "// =========================================================================\n//  OVERLAY";
const iw = s.indexOf(markW), io = s.indexOf(markO);
if (iw < 0 || io < 0) { console.error('split markers missing'); process.exit(1); }
const hStart = s.indexOf("// ---------- small helpers ----------");
const worldPart = s.slice(iw, io);
const helpers = s.slice(hStart, iw);
const overlayPart = s.slice(io);
const sceneJs = "// ARENA LIVE — 3D world (three.js): stadium, characters, crests, trophies, crowd.\n"
  + "import * as THREE from 'three';\n"
  + "import { DUR, SHOTS, POPS, POP_GAP, shotIndexAt, scoreInfo, popCounts, popTimes, clamp, smoothstep, easeOut } from './timeline.js';\n\n"
  + "export const W = 1080, H = 1920;\n"
  + "export const RTL_FONT = '\"Cairo\", \"CairoLocal\", \"Noto Kufi Arabic\", \"Tajawal\", \"Segoe UI\", Arial, sans-serif';\n\n"
  + helpers + worldPart + "\nexport { buildWorld };\n";
const appJs = "// ARENA LIVE — 2D overlay (logo, scoreboard, captions) + preview controls.\n"
  + "import { DUR, SHOTS, shotIndexAt, scoreInfo, popCounts, clamp, easeOut } from './timeline.js';\n"
  + "import { scheduleAudio } from './audio.js';\n"
  + "import { buildWorld, W, H, RTL_FONT } from './scene.js';\n\n"
  + "function easeOutBack(x) { x = clamp(x, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }\n\n"
  + overlayPart;
fs.writeFileSync('arena-messi-cr7/scene.js', sceneJs);
fs.writeFileSync('arena-messi-cr7/app.js', appJs);
console.log('patched + split ok', sceneJs.length, appJs.length);
