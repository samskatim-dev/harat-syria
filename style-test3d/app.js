// style-test3d — «خبايا» style test: 3D cartoon (three.js / WebGL) + 2D compositor + captions + OfflineAudio soundtrack
// Deterministic: everything is a pure function of t (seconds). Exposes window.__seek(t), window.__shot(t,w,h), window.__qaSheet(...)
import * as THREE from 'three';

const W = 1080, H = 1920, FPS = 30, DUR = 7.6, CUT = 3.5;
const RENDER = new URLSearchParams(location.search).get('render') === '1';
const qs = new URLSearchParams(location.search);

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const rnd = (seed) => { let s = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ============================================================ renderer
const glCanvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfe3ea, 26, 200);
const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 1400);

const std = (hex, rough = 0.65, opts = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rough, metalness: 0, ...opts });

// ============================================================ textures
function makeWoodTexture(seedBase = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#8a4a2b'; x.fillRect(0, 0, 512, 512);
  const N = 5, pw = 512 / N;
  for (let i = 0; i < N; i++) {
    const g = x.createLinearGradient(i * pw, 0, (i + 1) * pw, 0);
    g.addColorStop(0.0, '#4f2513'); g.addColorStop(0.06, '#8f4c2a'); g.addColorStop(0.28, '#7c4124');
    g.addColorStop(0.62, '#8e4b29'); g.addColorStop(0.94, '#86462a'); g.addColorStop(1.0, '#46200f');
    x.fillStyle = g; x.fillRect(i * pw, 0, pw + 1, 512);
    for (let k = 0; k < 30; k++) {
      const r1 = rnd(seedBase * 7 + i * 31 + k * 3.7), r2 = rnd(seedBase * 3 + i * 17 + k * 9.1);
      x.strokeStyle = 'rgba(38,16,7,' + (0.05 + r1 * 0.13).toFixed(3) + ')';
      x.lineWidth = 1 + r2 * 2.2;
      const gx = i * pw + 10 + r1 * (pw - 20);
      x.beginPath(); x.moveTo(gx, -10);
      x.bezierCurveTo(gx + (r2 - 0.5) * 14, 150, gx + (r1 - 0.5) * 16, 340, gx + (r2 - 0.5) * 8, 522);
      x.stroke();
    }
    x.fillStyle = 'rgba(28,13,6,0.8)';
    for (const yy of [46, 268, 474]) for (const fx of [0.16, 0.84]) {
      x.beginPath(); x.arc(i * pw + pw * fx, yy, 3.4, 0, 7); x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
function makeCloudTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 128);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 16; i++) {
      const r1 = rnd(i * 5.3 + 1), r2 = rnd(i * 9.7 + 2), r3 = rnd(i * 3.1 + 3);
      const cx = 34 + r1 * 188, cy = 50 + (r2 - 0.5) * 28 + pass * 10, rr = 26 + r3 * 30;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
      if (pass === 0) { g.addColorStop(0, 'rgba(150,180,205,0.85)'); g.addColorStop(0.6, 'rgba(160,190,212,0.5)'); g.addColorStop(1, 'rgba(160,190,212,0)'); }
      else { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeGlowTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,240,200,0.95)');
  g.addColorStop(0.5, 'rgba(255,180,90,0.45)'); g.addColorStop(1, 'rgba(255,140,60,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ============================================================ sky
const skyU = {
  uTop: { value: new THREE.Color('#3f7fc4') }, uMid: { value: new THREE.Color('#8ec1e2') },
  uHor: { value: new THREE.Color('#dfeef3') }, uSunCol: { value: new THREE.Color('#ffe6bd') },
  uSunDir: { value: new THREE.Vector3(-0.35, 0.55, 0.6).normalize() }, uSunAmt: { value: 0.25 }
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(520, 40, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHor, uSunCol, uSunDir; uniform float uSunAmt; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.20, h));
        col = mix(col, uTop, smoothstep(0.16, 0.62, h));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(sd, 300.0) * 1.3 + pow(sd, 20.0) * 0.30) * uSunAmt;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
);
sky.renderOrder = -10;
scene.add(sky);

// ============================================================ sea
const seaU = {
  uTime: { value: 0 }, uSunAmt: { value: 0.5 },
  uDeep: { value: new THREE.Color('#0d4863') }, uMid: { value: new THREE.Color('#1a85a3') },
  uHor: { value: new THREE.Color('#cfe9ee') }, uFoam: { value: new THREE.Color('#ffffff') },
  uSunCol: { value: new THREE.Color('#ffe9c8') }, uSunDir: { value: new THREE.Vector3(-0.35, 0.55, 0.6).normalize() }
};
const seaGeo = new THREE.PlaneGeometry(900, 900, 110, 110);
seaGeo.rotateX(-Math.PI / 2);
const sea = new THREE.Mesh(seaGeo, new THREE.ShaderMaterial({
  uniforms: seaU, fog: false,
  vertexShader: `
    uniform float uTime; varying vec3 vW;
    void main(){
      vec3 p = position;
      float h = sin(p.x*0.35 + uTime*0.9)*0.07 + sin(p.z*0.28 - uTime*0.7)*0.06 + sin((p.x+p.z)*0.55 + uTime*1.5)*0.03;
      p.y += h;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vW = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    uniform float uTime, uSunAmt; uniform vec3 uDeep, uMid, uHor, uFoam, uSunCol, uSunDir;
    varying vec3 vW;
    float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      float a=hash(i), b=hash(i+vec2(1.0,0.0)), c=hash(i+vec2(0.0,1.0)), d=hash(i+vec2(1.0,1.0));
      return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
    void main(){
      float dist = length(vW.xz - cameraPosition.xz);
      vec2 p = vW.xz;
      float dx = 0.35*cos(p.x*0.35 + uTime*0.9)*0.07 + 0.55*cos((p.x+p.y)*0.55 + uTime*1.5)*0.03;
      float dz = 0.28*cos(p.y*0.28 - uTime*0.7)*0.06 + 0.55*cos((p.x+p.y)*0.55 + uTime*1.5)*0.03;
      vec3 N = normalize(vec3(-dx*2.2, 1.0, -dz*2.2));
      vec3 V = normalize(cameraPosition - vW);
      float fres = pow(1.0 - max(dot(N,V), 0.0), 3.0);
      float t = smoothstep(4.0, 150.0, dist);
      vec3 col = mix(uDeep, uMid, smoothstep(0.0, 34.0, dist));
      col = mix(col, uHor, clamp(fres*0.70 + t*0.34, 0.0, 1.0));
      vec3 H = normalize(normalize(uSunDir) + V);
      col += uSunCol * pow(max(dot(N,H), 0.0), 260.0) * 2.2 * uSunAmt;
      float n = noise(p*1.6 + vec2(uTime*0.32, -uTime*0.2));
      float n2 = noise(p*5.5 - vec2(uTime*0.5, uTime*0.28));
      float foam = smoothstep(0.80, 0.97, n*0.62 + n2*0.46) * smoothstep(8.0, 34.0, dist);
      col = mix(col, uFoam, foam*0.30);
      float fog = 1.0 - exp(-dist*0.0062);
      col = mix(col, uHor, clamp(fog, 0.0, 0.94));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}));
sea.position.y = -0.42;
scene.add(sea);

// ============================================================ lights
const hemi = new THREE.HemisphereLight(0x9ecbff, 0x7a5a44, 1.1);
scene.add(hemi);
const dir = new THREE.DirectionalLight(0xfff0d6, 3.1);
dir.castShadow = true;
dir.shadow.mapSize.set(1024, 1024);
dir.shadow.camera.left = -5; dir.shadow.camera.right = 5; dir.shadow.camera.top = 5; dir.shadow.camera.bottom = -5;
dir.shadow.camera.near = 1; dir.shadow.camera.far = 40;
dir.shadow.bias = -0.0007; dir.shadow.normalBias = 0.025;
dir.target.position.set(0, 0.9, 0);
scene.add(dir); scene.add(dir.target);
const rim = new THREE.DirectionalLight(0x7fb0ff, 1.2);
scene.add(rim);
const fireLight = new THREE.PointLight(0xff7a26, 0, 200, 1.5);
scene.add(fireLight);

// ============================================================ clouds / sun
const cloudTex = makeCloudTexture();
const cloudMats = [];
const cloudDefs = [
  [-78, 26, -160, 66, 23], [-24, 17, -150, 52, 18], [28, 22, -156, 70, 24], [78, 27, -164, 60, 21],
  [-50, 12, -136, 44, 15], [8, 11, -138, 48, 16], [54, 13, -142, 46, 15], [-104, 22, -168, 56, 19]
];
for (const [x, y, z, sx, sy] of cloudDefs) {
  const m = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.95, fog: false, color: new THREE.Color('#ffffff') });
  const sp = new THREE.Sprite(m); sp.position.set(x, y, z); sp.scale.set(sx, sy, 1);
  scene.add(sp); cloudMats.push(m);
}
const sunMat = new THREE.SpriteMaterial({ map: makeGlowTexture(), color: new THREE.Color('#ffb060'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const sunSprite = new THREE.Sprite(sunMat);
sunSprite.position.set(6, 13, -200); sunSprite.scale.set(95, 95, 1);
scene.add(sunSprite);

// ============================================================ helpers
function ball(parent, r, mat, pos, scl = [1, 1, 1], seg = 32) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg), mat);
  m.position.set(pos[0], pos[1], pos[2]); m.scale.set(scl[0], scl[1], scl[2]);
  m.castShadow = true; parent.add(m); return m;
}
function limb(parent, a, b, r, mat, seg = 18) {
  const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]);
  const d = new THREE.Vector3().subVectors(B, A); const len = d.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.01, len), 6, seg);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true; parent.add(m); return m;
}
function box(parent, w, h, d, mat, pos, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  m.castShadow = opts.cast !== false; m.receiveShadow = !!opts.receive; parent.add(m); return m;
}

// ============================================================ character (cartoon boy: big head, black hair, orange vest)
function buildCharacter() {
  const M = {
    skin: std('#f9d3b0', 0.5),
    hair: std('#17161c', 0.5),
    shirt: std('#f4efe2', 0.72),
    vest: std('#ef6a1c', 0.55, { side: THREE.DoubleSide }),
    trim: std('#8a4a1e', 0.6),
    pants: std('#6f4526', 0.78),
    shoe: std('#2c1b12', 0.55),
    black: std('#0e0d11', 0.35),
    eyeW: std('#ffffff', 0.28),
    mouth: std('#611e18', 0.6),
    teeth: std('#fffdf3', 0.32),
    rod: std('#5a3418', 0.6),
    line: std('#f0f0f0', 0.5)
  };
  const C = { root: new THREE.Group(), M };
  const body = new THREE.Group(); C.root.add(body); C.body = body;

  // torso (cream shirt) + hips
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.245, 0.44, 8, 28), M.shirt);
  torso.position.set(0, 0.86, 0); torso.castShadow = true; body.add(torso);
  ball(body, 0.275, M.pants, [0, 0.44, 0], [1, 0.82, 0.9]);

  // vest shell, open at the front
  const prof = [[0.255, 0.44], [0.305, 0.50], [0.33, 0.68], [0.332, 0.90], [0.305, 1.09], [0.268, 1.21], [0.235, 1.27]];
  const gap = 0.36;
  const vest = new THREE.Mesh(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 44, gap, Math.PI * 2 - gap * 2), M.vest);
  vest.castShadow = true; body.add(vest);
  // brown trim along the opening + collar
  const ex = Math.sin(gap) * 0.305, ez = Math.cos(gap) * 0.305;
  limb(body, [-ex * 0.86, 0.47, ez * 0.93], [-ex * 0.80, 1.26, ez * 0.86], 0.023, M.trim, 10);
  limb(body, [ex * 0.86, 0.47, ez * 0.93], [ex * 0.80, 1.26, ez * 0.86], 0.023, M.trim, 10);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.05, 12, 30), M.trim);
  collar.rotation.x = Math.PI / 2; collar.position.set(0, 1.255, 0.02); collar.castShadow = true; body.add(collar);
  ball(body, 0.115, M.vest, [-0.30, 1.12, 0.0], [1, 0.9, 1]);
  ball(body, 0.115, M.vest, [0.30, 1.12, 0.0], [1, 0.9, 1]);
  // neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.24, 20), M.skin);
  neck.position.set(0, 1.27, 0.015); neck.castShadow = true; body.add(neck);

  // legs group (pose dependent)
  C.legs = new THREE.Group(); body.add(C.legs);

  // arms: pivots at the shoulders; children hang down in rest pose
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(side * 0.305, 1.10, 0.02);
    limb(g, [0, 0, 0], [0, -0.30, 0.02], 0.088, M.skin);
    limb(g, [0, -0.30, 0.02], [0.01 * side, -0.58, 0.06], 0.08, M.skin);
    ball(g, 0.105, M.skin, [0.01 * side, -0.62, 0.07], [1, 0.95, 1.05]);
    body.add(g);
    if (side < 0) C.armL = g; else C.armR = g;
  }
  // fishing rod (child of the right hand, visible in shot 1)
  const rodG = new THREE.Group();
  rodG.position.set(0.01, -0.62, 0.07);
  {
    const dirV = new THREE.Vector3(0.16, 0.94, 0.30).normalize();
    const rodLen = 1.45;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, rodLen, 8), M.rod);
    cyl.position.copy(dirV).multiplyScalar(rodLen / 2);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV);
    cyl.castShadow = true; rodG.add(cyl);
    const tip = dirV.clone().multiplyScalar(rodLen);
    const lineLen = 0.82;
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, lineLen, 5), M.line);
    line.position.set(tip.x, tip.y - lineLen / 2, tip.z); rodG.add(line);
    const bob = ball(rodG, 0.045, std('#e2342a', 0.4), [tip.x, tip.y - lineLen, tip.z], [1, 1, 1], 16);
    bob.castShadow = false;
    C.bobber = bob;
  }
  C.armR.add(rodG); C.rod = rodG;

  // head: pivot at the neck
  C.head = new THREE.Group(); C.head.position.set(0, 1.30, 0.02); body.add(C.head);
  const hc = new THREE.Group(); hc.position.set(0, 0.34, 0); C.head.add(hc); C.headCore = hc;

  ball(hc, 0.50, M.skin, [0, 0, 0], [1.0, 1.03, 0.94], 48);
  // ears
  ball(hc, 0.10, M.skin, [-0.48, 0.0, -0.02], [0.55, 1.0, 0.78]);
  ball(hc, 0.10, M.skin, [0.48, 0.0, -0.02], [0.55, 1.0, 0.78]);
  // nose
  ball(hc, 0.062, M.skin, [0, -0.03, 0.495], [1, 0.85, 0.92]);

  // hair
  ball(hc, 0.52, M.hair, [0, 0.12, -0.05], [1.02, 0.98, 1.0], 40);
  ball(hc, 0.38, M.hair, [0, 0.02, -0.24], [1.10, 1.0, 0.78], 32);
  const fr1 = ball(hc, 0.17, M.hair, [-0.22, 0.425, 0.30], [1.15, 0.68, 0.85], 24); fr1.rotation.z = 0.35;
  const fr2 = ball(hc, 0.19, M.hair, [0.02, 0.465, 0.33], [1.1, 0.70, 0.9], 24); fr2.rotation.z = -0.2;
  const fr3 = ball(hc, 0.155, M.hair, [0.25, 0.41, 0.275], [1.0, 0.66, 0.85], 24); fr3.rotation.z = -0.45;
  const t1 = ball(hc, 0.12, M.hair, [0.06, 0.535, 0.11], [1.3, 0.7, 1.0], 24); t1.rotation.z = -0.25;
  const t2 = ball(hc, 0.10, M.hair, [-0.16, 0.51, 0.05], [1.1, 0.75, 1.0], 24); t2.rotation.z = 0.25;
  ball(hc, 0.125, M.hair, [-0.465, 0.07, 0.14], [0.55, 1.3, 0.85], 20);
  ball(hc, 0.125, M.hair, [0.465, 0.07, 0.14], [0.55, 1.3, 0.85], 20);

  // eyes
  C.eyes = []; C.brows = [];
  for (const side of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(side * 0.168, 0.045, 0.415); hc.add(eg);
    ball(eg, 0.128, M.black, [0, 0, -0.03], [1, 1.13, 0.5], 24);
    ball(eg, 0.113, M.eyeW, [0, 0, 0.006], [1, 1.13, 0.62], 24);
    ball(eg, 0.058, M.black, [0.008 * side, -0.004, 0.078], [1, 1.15, 0.55], 20);
    const gl = ball(eg, 0.02, new THREE.MeshBasicMaterial({ color: 0xffffff }), [0.024, 0.03, 0.102], [1, 1, 1], 10);
    gl.castShadow = false;
    C.eyes.push(eg);

    const bg = new THREE.Group(); bg.position.set(side * 0.172, 0.222, 0.445); hc.add(bg);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.15, 4, 10), M.black);
    brow.rotation.z = Math.PI / 2 - side * 0.12;
    brow.castShadow = false; bg.add(brow);
    bg.userData.baseY = 0.222;
    C.brows.push(bg);
  }

  // mouth
  const mg = new THREE.Group(); mg.position.set(0, -0.18, 0.43); hc.add(mg); C.mouth = mg;
  ball(mg, 0.11, M.mouth, [0, 0, 0], [1.42, 0.66, 0.42], 26);
  const teeth = new THREE.Mesh(new THREE.CapsuleGeometry(0.033, 0.23, 4, 12), M.teeth);
  teeth.rotation.z = Math.PI / 2; teeth.position.set(0, 0.028, 0.032); teeth.scale.set(1, 1, 0.65); mg.add(teeth);

  // ---------- poses
  C.setPose = function (pose) {
    if (C.pose === pose) return;
    C.pose = pose;
    while (C.legs.children.length) {
      const m = C.legs.children.pop();
      m.geometry && m.geometry.dispose();
    }
    if (pose === 'sit') {
      for (const side of [-1, 1]) {
        const hip = [side * 0.13, 0.43, 0.03];
        const knee = [side * 0.42, 0.28, 0.36];
        const ankle = [-side * 0.09, 0.22, 0.50];
        limb(C.legs, hip, knee, 0.125, M.pants);
        limb(C.legs, knee, ankle, 0.10, M.pants);
        ball(C.legs, 0.115, M.shoe, [ankle[0] - side * 0.03, ankle[1] - 0.02, ankle[2] + 0.09], [1.25, 0.72, 1.05], 20);
      }
      C.armR.rotation.set(-1.18, 0, 0.10);
      C.armL.rotation.set(-0.78, 0, -0.30);
      if (C.rod) C.rod.visible = true;
    } else {
      for (const side of [-1, 1]) {
        const hip = [side * 0.13, 0.44, 0.0];
        const knee = [side * 0.145, 0.24, 0.03];
        const ankle = [side * 0.145, 0.065, 0.0];
        limb(C.legs, hip, knee, 0.125, M.pants);
        limb(C.legs, knee, ankle, 0.10, M.pants);
        ball(C.legs, 0.115, M.shoe, [ankle[0], 0.045, 0.06], [1.15, 0.72, 1.45], 20);
      }
      C.armR.rotation.set(0.12, 0, -0.14);
      C.armL.rotation.set(0.12, 0, 0.14);
      if (C.rod) C.rod.visible = false;
    }
  };
  C.setPose('sit');
  return C;
}
const boy = buildCharacter();
scene.add(boy.root);

// ============================================================ boat
function buildBoat() {
  const B = new THREE.Group();
  const wood = makeWoodTexture(3);
  const deckMat = std('#ffffff', 0.7, { map: wood });
  const sideMat = std('#7a4022', 0.8);
  const sideMat2 = std('#653318', 0.8);
  const ropeMat = std('#c19a5b', 0.95);

  const deck = box(B, 2.75, 0.12, 3.7, deckMat, [0, -0.06, 0], { cast: false, receive: true });
  deck.material.map.repeat.set(1.0, 1.35);

  box(B, 0.13, 0.52, 3.7, sideMat, [-1.375, 0.16, 0]);
  box(B, 0.13, 0.52, 3.7, sideMat2, [1.375, 0.16, 0]);
  box(B, 2.88, 0.56, 0.13, sideMat, [0, 0.18, -1.79]);
  box(B, 0.16, 0.56, 3.75, sideMat, [-1.30, 0.05, 0]);
  box(B, 0.16, 0.56, 3.75, sideMat2, [1.30, 0.05, 0]);
  box(B, 2.6, 0.08, 0.5, sideMat, [0, 0.32, -1.55]);

  const rail = (x, y, z, w, h, d) => box(B, w, h, d, sideMat2, [x, y, z]);
  rail(-1.37, 0.60, -0.9, 0.09, 0.09, 3.5);
  rail(1.37, 0.60, -0.9, 0.09, 0.09, 3.5);
  for (const z of [-1.6, -0.85, -0.1, 0.65]) for (const x of [-1.37, 1.37]) {
    box(B, 0.085, 0.42, 0.085, sideMat2, [x, 0.40, z]);
  }

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.6, 16), sideMat2);
  mast.position.set(-0.95, 1.8, -1.62); mast.castShadow = true; B.add(mast);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 12), sideMat2);
  boom.rotation.z = Math.PI / 2 - 0.10; boom.position.set(-0.38, 2.62, -1.62); boom.castShadow = true; B.add(boom);
  const sailRoll = new THREE.Mesh(new THREE.CapsuleGeometry(0.10, 1.05, 6, 16), std('#e9dcc0', 0.9));
  sailRoll.rotation.z = Math.PI / 2 - 0.10; sailRoll.position.set(-0.38, 2.50, -1.62); sailRoll.castShadow = true; B.add(sailRoll);

  for (let i = 0; i < 3; i++) {
    const tr = new THREE.Mesh(new THREE.TorusGeometry(0.20 - i * 0.015, 0.055, 10, 28), ropeMat);
    tr.rotation.x = Math.PI / 2; tr.position.set(-0.92, 0.05 + i * 0.075, -0.55); tr.castShadow = true; B.add(tr);
  }
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.155, 0.30, 20, 1, true), std('#8a5330', 0.8, { side: THREE.DoubleSide }));
  bucket.position.set(1.02, 0.15, -0.65); bucket.castShadow = true; B.add(bucket);
  const bband = new THREE.Mesh(new THREE.TorusGeometry(0.192, 0.016, 8, 24), std('#3c3c44', 0.4));
  bband.rotation.x = Math.PI / 2; bband.position.set(1.02, 0.24, -0.65); B.add(bband);
  const bbottom = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), std('#5b3419', 0.85));
  bbottom.rotation.x = -Math.PI / 2; bbottom.position.set(1.02, 0.02, -0.65); B.add(bbottom);

  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 10, 24), std('#d2392c', 0.5));
  buoy.position.set(1.42, 0.42, -0.35); buoy.rotation.y = Math.PI / 2; buoy.castShadow = true; B.add(buoy);

  const lpost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.15, 12), sideMat2);
  lpost.position.set(1.30, 0.70, -1.35); lpost.castShadow = true; B.add(lpost);
  const larm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 10), sideMat2);
  larm.rotation.z = Math.PI / 2; larm.position.set(1.10, 1.27, -1.35); B.add(larm);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.20, 12), new THREE.MeshStandardMaterial({ color: 0xffc36b, emissive: 0xff9a3c, emissiveIntensity: 2.2, roughness: 0.4 }));
  lantern.position.set(0.93, 1.10, -1.35); B.add(lantern);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.09, 12), std('#2e2a28', 0.5));
  lanternCap.position.set(0.93, 1.245, -1.35); B.add(lanternCap);

  return B;
}
const boat = buildBoat();
scene.add(boat);
boat.add(boy.root);

// ============================================================ burning ship + smoke (shot 2)
const SHIP_POS = new THREE.Vector3(1.1, 0, -52);
function buildShip() {
  const S = new THREE.Group();
  const hullM = std('#4a5262', 0.75), deckM = std('#c2b9a6', 0.85), cabM = std('#e8e2d4', 0.72), darkM = std('#2c313b', 0.6), redM = std('#c03c2d', 0.6), winM = std('#1a2028', 0.3);
  box(S, 15, 2.5, 4.2, hullM, [0, 0.6, 0], { cast: false });
  box(S, 15.5, 0.26, 4.5, deckM, [0, 1.95, 0], { cast: false });
  box(S, 4.8, 2.6, 3.5, cabM, [-2.7, 3.4, 0], { cast: false });
  box(S, 5.2, 0.26, 3.9, darkM, [-2.7, 4.82, 0], { cast: false });
  for (let i = 0; i < 3; i++) box(S, 0.72, 0.72, 0.08, winM, [-4.05 + i * 1.35, 3.75, 1.79], { cast: false });
  box(S, 3.0, 1.5, 2.6, cabM, [-1.2, 5.5, 0], { cast: false });
  box(S, 3.3, 0.22, 2.9, darkM, [-1.2, 6.32, 0], { cast: false });
  for (let i = 0; i < 2; i++) box(S, 0.7, 0.55, 0.08, winM, [-1.75 + i * 1.1, 5.65, 1.34], { cast: false });
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 2.5, 16), darkM);
  funnel.position.set(0.3, 6.0, 0); funnel.rotation.z = -0.06; S.add(funnel);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.515, 0.55, 0.55, 16), redM);
  band.position.set(0.26, 6.35, 0); band.rotation.z = -0.06; S.add(band);
  const mast1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 8.5, 10), darkM); mast1.position.set(-1.6, 6.4, 0); S.add(mast1);
  const mast2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 7.5, 10), darkM); mast2.position.set(3.9, 5.9, 0); S.add(mast2);
  box(S, 3.2, 0.1, 0.1, darkM, [-1.6, 8.4, 0], { cast: false });
  box(S, 2.6, 0.1, 0.1, darkM, [3.9, 7.6, 0], { cast: false });
  box(S, 15.2, 0.09, 0.09, darkM, [0, 2.75, 2.15], { cast: false });
  for (let i = -7; i <= 7; i += 2) box(S, 0.08, 0.62, 0.08, darkM, [i, 2.45, 2.15], { cast: false });
  box(S, 1.3, 0.32, 0.5, std('#d9702a', 0.6), [-3.2, 2.55, 1.6], { cast: false });
  box(S, 1.3, 0.32, 0.5, std('#d9702a', 0.6), [-1.4, 2.55, 1.6], { cast: false });

  const F = new THREE.Group(); F.position.set(0.4, 2.05, 1.2); F.scale.setScalar(1.5); S.add(F); S.userData.fire = F;
  const fMat1 = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
  const fMat2 = new THREE.MeshBasicMaterial({ color: 0xffc23e });
  const fMat3 = new THREE.MeshBasicMaterial({ color: 0xffe58a });
  const flames = [];
  const flameDefs = [[0, 0.9, 0, 1.25, 2.2, fMat1], [-0.9, 0.6, 0.3, 0.9, 1.7, fMat1], [0.95, 0.55, -0.2, 0.85, 1.6, fMat1],
  [0.1, 1.0, 0.15, 0.8, 1.5, fMat2], [-0.45, 0.8, -0.1, 0.62, 1.15, fMat2], [0.62, 0.8, 0.1, 0.55, 1.05, fMat2], [0.1, 0.75, 0.3, 0.4, 0.85, fMat3]];
  for (const [fx, fy, fz, fr, fh, fm] of flameDefs) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(fr, fh, 10), fm);
    f.position.set(fx, fy + fh * 0.35, fz); F.add(f); flames.push(f);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), color: new THREE.Color('#ff8a30'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.85 }));
  glow.position.set(0.0, 1.5, 0.6); glow.scale.set(10, 8.5, 1); F.add(glow);
  S.userData.flames = flames;
  return S;
}
const ship = buildShip();
ship.position.copy(SHIP_POS);
ship.rotation.y = 0.30;
ship.scale.setScalar(1.0);
scene.add(ship);

const smokeMats = [std('#6b5a52', 0.95, { emissive: new THREE.Color('#2a1c15'), emissiveIntensity: 0.55 }), std('#7d6a60', 0.95, { emissive: new THREE.Color('#31211a'), emissiveIntensity: 0.5 }), std('#574841', 0.95, { emissive: new THREE.Color('#221713'), emissiveIntensity: 0.6 })];
const puffs = [];
const smokeGeo = new THREE.SphereGeometry(1, 18, 12);
for (let i = 0; i < 32; i++) {
  const m = new THREE.Mesh(smokeGeo, smokeMats[i % 3]);
  m.castShadow = false; m.receiveShadow = false;
  scene.add(m); puffs.push(m);
}
const FIRE_W = new THREE.Vector3(SHIP_POS.x + 0.4, 4.6, SHIP_POS.z + 1.9);
fireLight.position.copy(FIRE_W);

// ============================================================ shot configs
const col = (h) => new THREE.Color(h);
const CFG = {
  1: {
    skyTop: col('#2f6fba'), skyMid: col('#69a8dc'), skyHor: col('#cfe6f2'),
    seaDeep: col('#0c4a66'), seaMid: col('#1d97b8'), seaHor: col('#7fcbdb'), foam: col('#ffffff'),
    sunCol: col('#ffe6bd'), sunAmt: 0.30, sunDir: new THREE.Vector3(-0.38, 0.5, 0.55).normalize(),
    hemiSky: col('#d3e6ff'), hemiGnd: col('#a2785c'), hemiI: 1.0,
    dirCol: col('#fff0d2'), dirI: 3.5, dirPos: [-4.5, 8, 6],
    rimCol: col('#9ac0ff'), rimI: 0.9, rimPos: [5, 3.5, -4],
    fog: col('#cfe3ea'), cloudTint: col('#ffffff'), cloudOp: 0.95, fogNear: 30, fogFar: 240
  },
  2: {
    skyTop: col('#223a75'), skyMid: col('#bf5f7a'), skyHor: col('#ffb066'),
    seaDeep: col('#162a42'), seaMid: col('#35516c'), seaHor: col('#f0a070'), foam: col('#ffdcc0'),
    sunCol: col('#ff9e4e'), sunAmt: 1.0, sunDir: new THREE.Vector3(0.05, 0.09, -0.99).normalize(),
    hemiSky: col('#9aa8d0'), hemiGnd: col('#7a5546'), hemiI: 0.8,
    dirCol: col('#ff9c58'), dirI: 2.8, dirPos: [6.5, 4.0, -12],
    rimCol: col('#8fa2d8'), rimI: 0.9, rimPos: [-4, 3, 7],
    fog: col('#e59a78'), cloudTint: col('#ffc09a'), cloudOp: 0.9, fogNear: 24, fogFar: 190
  }
};

// ============================================================ captions
const CAPS = [
  { w: 'قالوا', t0: 0.15, t1: 0.98 },
  { w: 'البحر', t0: 0.98, t1: 1.81 },
  { w: 'ما', t0: 1.81, t1: 2.64 },
  { w: 'بيرحم', t0: 2.64, t1: 3.47 },
  { w: 'بس', t0: 3.62, t1: 4.50 },
  { w: 'هالمرة', t0: 4.50, t1: 5.38 },
  { w: 'غلطوا', t0: 5.38, t1: 6.26 },
  { w: 'كلياً', t0: 6.26, t1: 7.42 }
];

// ============================================================ compositor
const out = document.getElementById('c');
const octx = out.getContext('2d');
const BW = 540, BH = 960;
const bcv = document.createElement('canvas'); bcv.width = BW; bcv.height = BH;
const bctx = bcv.getContext('2d');

const grainCv = document.createElement('canvas'); grainCv.width = grainCv.height = 256;
{
  const gx = grainCv.getContext('2d'); const id = gx.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const v = Math.floor(Math.random() * 255);
    id.data[i * 4] = v; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 26;
  }
  gx.putImageData(id, 0, 0);
}

const CAP_Y = 1190;
function drawCaptions(t) {
  const c = CAPS.find(c => t >= c.t0 && t < c.t1);
  if (!c) return;
  const lt = t - c.t0;
  const dur = c.t1 - c.t0;
  const inT = clamp(lt / 0.17, 0, 1);
  const pop = inT < 0.62 ? lerp(0.72, 1.14, inT / 0.62) : lerp(1.14, 1.0, (inT - 0.62) / 0.38);
  const alpha = clamp(lt / 0.06, 0, 1) * clamp((dur - lt) / 0.05, 0, 1);
  if (alpha <= 0) return;
  octx.save();
  octx.direction = 'rtl';
  octx.textAlign = 'center'; octx.textBaseline = 'middle';
  let size = 168;
  octx.font = `400 ${size}px Lalezar, CairoLocal, sans-serif`;
  const wdt = octx.measureText(c.w).width;
  if (wdt > 850) { size = Math.floor(size * 850 / wdt); octx.font = `400 ${size}px Lalezar, CairoLocal, sans-serif`; }
  octx.translate(W / 2, CAP_Y);
  octx.scale(pop, pop);
  octx.globalAlpha = alpha;
  octx.lineJoin = 'round'; octx.lineCap = 'round';
  octx.lineWidth = 26;
  octx.strokeStyle = '#0d0d0d';
  octx.shadowColor = 'rgba(0,0,0,0.35)'; octx.shadowBlur = 16; octx.shadowOffsetY = 8;
  octx.strokeText(c.w, 0, 0);
  octx.shadowColor = 'transparent';
  octx.fillStyle = '#ffffff';
  octx.fillText(c.w, 0, 0);
  octx.restore();
}

function compose(t) {
  const frame = Math.round(t * FPS);
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; octx.filter = 'none';
  octx.drawImage(renderer.domElement, 0, 0, W, H);

  const shot2 = t >= CUT;
  const g = octx.createLinearGradient(0, 0, W, H);
  if (!shot2) { g.addColorStop(0, 'rgba(255,190,120,0.15)'); g.addColorStop(0.55, 'rgba(255,150,90,0.05)'); g.addColorStop(1, 'rgba(30,80,130,0.10)'); }
  else { g.addColorStop(0, 'rgba(255,140,70,0.18)'); g.addColorStop(0.55, 'rgba(200,90,80,0.08)'); g.addColorStop(1, 'rgba(40,50,110,0.18)'); }
  octx.globalCompositeOperation = 'soft-light';
  octx.fillStyle = g; octx.fillRect(0, 0, W, H);

  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalCompositeOperation = 'source-over'; bctx.globalAlpha = 1;
  bctx.clearRect(0, 0, BW, BH);
  bctx.filter = 'blur(2.6px)';
  bctx.drawImage(out, 0, 0, BW, BH);
  bctx.filter = 'none';
  bctx.globalCompositeOperation = 'destination-out';
  const bcx = shot2 ? BW * 0.58 : BW * 0.5, bcy = shot2 ? BH * 0.64 : BH * 0.44;
  const rg = bctx.createRadialGradient(bcx, bcy, BH * 0.16, bcx, bcy, BH * 0.66);
  rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.55, 'rgba(0,0,0,0.9)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  bctx.fillStyle = rg; bctx.fillRect(0, 0, BW, BH);
  octx.globalCompositeOperation = 'source-over';
  octx.drawImage(bcv, 0, 0, W, H);

  const vg = octx.createRadialGradient(W / 2, H * 0.46, H * 0.30, W / 2, H * 0.5, H * 0.74);
  vg.addColorStop(0, 'rgba(10,8,10,0)'); vg.addColorStop(0.7, 'rgba(10,8,10,0.16)'); vg.addColorStop(1, 'rgba(8,6,8,0.42)');
  octx.fillStyle = vg; octx.fillRect(0, 0, W, H);

  octx.save();
  octx.globalCompositeOperation = 'overlay'; octx.globalAlpha = 0.5;
  const pat = octx.createPattern(grainCv, 'repeat');
  octx.translate(-((frame * 37) % 256), -((frame * 91) % 256));
  octx.fillStyle = pat; octx.fillRect(0, 0, W + 256, H + 256);
  octx.restore();

  drawCaptions(t);
}

// ============================================================ per-time scene update
let curShot = 0;
function applyTime(t) {
  const shot = t < CUT ? 1 : 2;
  const c = CFG[shot];

  skyU.uTop.value.copy(c.skyTop); skyU.uMid.value.copy(c.skyMid); skyU.uHor.value.copy(c.skyHor);
  skyU.uSunCol.value.copy(c.sunCol); skyU.uSunDir.value.copy(c.sunDir); skyU.uSunAmt.value = c.sunAmt;
  seaU.uTime.value = t; seaU.uDeep.value.copy(c.seaDeep); seaU.uMid.value.copy(c.seaMid); seaU.uHor.value.copy(c.seaHor);
  seaU.uFoam.value.copy(c.foam); seaU.uSunCol.value.copy(c.sunCol); seaU.uSunDir.value.copy(c.sunDir);
  seaU.uSunAmt.value = shot === 1 ? 0.55 : 1.25;

  hemi.color.copy(c.hemiSky); hemi.groundColor.copy(c.hemiGnd); hemi.intensity = c.hemiI;
  dir.color.copy(c.dirCol); dir.intensity = c.dirI; dir.position.set(c.dirPos[0], c.dirPos[1], c.dirPos[2]);
  rim.color.copy(c.rimCol); rim.intensity = c.rimI; rim.position.set(c.rimPos[0], c.rimPos[1], c.rimPos[2]);
  scene.fog.color.copy(c.fog); scene.fog.near = c.fogNear; scene.fog.far = c.fogFar;
  for (const m of cloudMats) { m.color.copy(c.cloudTint); m.opacity = c.cloudOp; }

  ship.visible = shot === 2; sunSprite.visible = shot === 2; fireLight.visible = shot === 2;

  if (shot === 1) {
    const k = clamp(t / CUT, 0, 1);
    camera.position.set(lerp(-0.22, 0.10, k), lerp(2.36, 2.25, k), lerp(5.30, 5.02, k));
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 1.50, 0);
    camera.rotateZ(lerp(0.062, 0.046, k));
  } else {
    const k = clamp((t - CUT) / (DUR - CUT), 0, 1);
    camera.position.set(lerp(0.52, 0.30, k), lerp(2.32, 2.24, k), lerp(5.55, 5.18, k));
    camera.up.set(0, 1, 0);
    camera.lookAt(lerp(0.45, 0.40, k), lerp(4.30, 4.58, k), -40);
    camera.rotateZ(lerp(0.05, 0.036, k));
  }

  boat.position.y = Math.sin(t * 1.15) * 0.03;
  boat.rotation.z = Math.sin(t * 0.85) * 0.020;
  boat.rotation.x = Math.sin(t * 0.62 + 0.8) * 0.012;

  if (curShot !== shot) {
    curShot = shot;
    if (shot === 1) { boy.setPose('sit'); boy.root.position.set(0, 0, 0); boy.root.rotation.y = 0.0; }
    else { boy.setPose('stand'); boy.root.position.set(1.24, 0, 0.22); boy.root.rotation.y = Math.PI + 0.16; }
  }
  boy.root.position.y = Math.sin(t * 2.1) * 0.012;
  boy.head.rotation.x = (shot === 1 ? 0.045 : -0.14) + Math.sin(t * 1.5) * 0.028;
  boy.head.rotation.z = (shot === 1 ? 0.03 : 0.0) + Math.sin(t * 1.1 + 0.4) * 0.022;
  const blinkPhase = (t + 0.4) % 2.6;
  const blink = (blinkPhase > 2.40 && blinkPhase < 2.56) ? 0.12 : 1.0;
  for (const eg of boy.eyes) eg.scale.y = blink;
  const bRaise = 0.012 + 0.014 * Math.max(0, Math.sin(t * 2.1));
  for (const bg of boy.brows) bg.position.y = bg.userData.baseY + bRaise;
  if (boy.mouth) boy.mouth.scale.y = 1 + 0.07 * Math.sin(t * 2.6);
  if (shot === 1) {
    boy.armR.rotation.x = -1.18 + Math.sin(t * 1.6) * 0.05;
  }

  if (shot === 2) {
    const fl = ship.userData.flames;
    for (let i = 0; i < fl.length; i++) {
      const s = 1 + 0.14 * Math.sin(t * 12.5 + i * 2.1) + 0.08 * Math.sin(t * 7.3 + i * 1.3);
      fl[i].scale.set(1 + 0.06 * Math.sin(t * 9 + i), s, 1 + 0.06 * Math.cos(t * 8 + i));
    }
    fireLight.intensity = 950 + 220 * Math.sin(t * 15.0) + 140 * Math.sin(t * 8.6 + 1.2);
    for (let i = 0; i < puffs.length; i++) {
      const p = ((t * 0.115 + i / puffs.length) % 1 + 1) % 1;
      const ang = i * 2.399;
      const seedA = rnd(i * 1.7 + 3), seedB = rnd(i * 2.3 + 7);
      const puff = puffs[i];
      const fade = smooth(0, 0.06, p) * (1 - smooth(0.82, 1.0, p));
      const spread = 2.0 + 7.0 * p;
      const sc = (0.8 + 9.2 * Math.pow(p, 0.9)) * fade;
      puff.position.set(
        FIRE_W.x - 13 * p * p + 1.0 * p + Math.cos(ang + p * 3.0 + seedA * 6.28) * spread * 0.55,
        FIRE_W.y + 0.4 + 25 * Math.pow(p, 1.15) + seedB * 1.6,
        FIRE_W.z + 1.0 + Math.sin(ang + p * 2.5) * spread * 0.5 + p * 5.0
      );
      puff.scale.set(sc, sc * 0.92, sc);
      puff.visible = sc > 0.02;
    }
  } else {
    for (const puff of puffs) puff.visible = false;
  }

  renderer.render(scene, camera);
}

function drawFrame(t) {
  applyTime(t);
  compose(t);
}

// ============================================================ public render API
window.ST3D = { duration: DUR, fps: FPS, width: W, height: H, cut: CUT };
window.__seek = function (t) {
  drawFrame(t);
  return out.toDataURL('image/jpeg', 0.93);
};
const qaCv = document.createElement('canvas');
window.__shot = function (t, w, h) {
  drawFrame(t);
  qaCv.width = w; qaCv.height = h;
  const q = qaCv.getContext('2d');
  q.drawImage(out, 0, 0, w, h);
  return qaCv.toDataURL('image/jpeg', 0.9);
};
window.__qaSheet = function (times, cw, ch, cols) {
  const rows = Math.ceil(times.length / cols);
  const sheet = document.createElement('canvas'); sheet.width = cw * cols; sheet.height = ch * rows;
  const sx = sheet.getContext('2d');
  for (let i = 0; i < times.length; i++) {
    drawFrame(times[i]);
    sx.drawImage(out, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch);
  }
  return sheet.toDataURL('image/jpeg', 0.88);
};
window.__diag = function () {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      three: THREE.REVISION, fontsLalezar: document.fonts.check('400 100px Lalezar'),
      errors: window.__ERR || []
    };
  } catch (e) { return { err: String(e) }; }
};

// ============================================================ audio (OfflineAudioContext schedule, same graph used live)
window.__audioSchedule = function (oc, dest, t0, dur) {
  const sr = oc.sampleRate;
  const master = oc.createGain(); master.gain.value = 0.9;
  const comp = oc.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.008; comp.release.value = 0.2;
  master.connect(comp); comp.connect(dest);

  function tone(f0, f1, d, type, g, delay, when) {
    const t = (when != null ? when : t0) + (delay || 0);
    const o = oc.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
    const gn = oc.createGain(); gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(Math.max(0.0003, g), t + Math.min(0.03, d * 0.3));
    gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(gn); gn.connect(master); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(d, f0, f1, g, q, delay, when, type) {
    const t = (when != null ? when : t0) + (delay || 0);
    const len = Math.max(1, Math.floor(sr * d));
    const buf = oc.createBuffer(1, len, sr); const dd = buf.getChannelData(0);
    for (let i = 0; i < len; i++) dd[i] = Math.random() * 2 - 1;
    const src = oc.createBufferSource(); src.buffer = buf;
    const flt = oc.createBiquadFilter(); flt.type = type || 'bandpass'; flt.Q.value = q || 1;
    flt.frequency.setValueAtTime(Math.max(40, f0), t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + d);
    const gn = oc.createGain(); gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(g, t + Math.min(0.05, d * 0.25));
    gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(flt); flt.connect(gn); gn.connect(master); src.start(t); src.stop(t + d + 0.05);
  }

  {
    const len = Math.floor(sr * dur);
    const buf = oc.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const dd = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913;
        dd[i] = (b0 + b1 + b2 + w * 0.1848) * 0.12;
      }
    }
    const src = oc.createBufferSource(); src.buffer = buf;
    const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; lp.Q.value = 0.4;
    const gn = oc.createGain(); gn.gain.setValueAtTime(0.08, t0);
    const lfo = oc.createOscillator(); lfo.frequency.value = 0.17;
    const lg = oc.createGain(); lg.gain.value = 0.045; lfo.connect(lg); lg.connect(gn.gain);
    lfo.start(t0); src.connect(lp); lp.connect(gn); gn.connect(master); src.start(t0); src.stop(t0 + dur + 0.1);
    const len2 = Math.floor(sr * dur); const b2 = oc.createBuffer(1, len2, sr); const d2 = b2.getChannelData(0);
    for (let i = 0; i < len2; i++) d2[i] = Math.random() * 2 - 1;
    const s2 = oc.createBufferSource(); s2.buffer = b2;
    const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2400;
    const g2 = oc.createGain(); g2.gain.setValueAtTime(0.018, t0);
    s2.connect(hp); hp.connect(g2); g2.connect(master); s2.start(t0); s2.stop(t0 + dur + 0.1);
  }
  noise(0.75, 1100, 420, 0.10, 0.8, 0.85);
  noise(0.7, 950, 380, 0.09, 0.8, 2.55);

  {
    const step = 0.42;
    const seq = [220.0, 261.63, 329.63, 440.0, 392.0, 329.63, 293.66, 329.63, 220.0];
    for (let i = 0; i < seq.length; i++) {
      const tt = 0.14 + i * step; if (tt > CUT - 0.15) break;
      tone(seq[i], seq[i], 0.5, 'triangle', 0.052, 0, t0 + tt);
      tone(seq[i] * 2, seq[i] * 2, 0.22, 'sine', 0.016, 0, t0 + tt);
      if (i % 2 === 0) tone(seq[i] / 2, seq[i] / 2, 0.7, 'sine', 0.05, 0, t0 + tt);
      noise(0.035, 6500, 5200, 0.02, 2.0, 0.21 + i * step);
    }
  }
  noise(0.28, 350, 2200, 0.13, 0.7, CUT - 0.12);
  {
    const tt = t0 + CUT + 0.02;
    tone(95, 36, 0.95, 'sine', 0.55, 0, tt);
    noise(0.8, 260, 55, 0.34, 0.6, 0, tt, 'lowpass');
    noise(0.45, 3200, 700, 0.13, 0.9, 0.02, tt);
  }
  {
    const tt = t0 + CUT + 0.15;
    const d = dur - CUT - 0.15;
    const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55;
    const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 150; lp.Q.value = 1.2;
    const gn = oc.createGain(); gn.gain.setValueAtTime(0.0001, tt); gn.gain.exponentialRampToValueAtTime(0.075, tt + 1.2);
    gn.gain.setValueAtTime(0.075, tt + d - 0.5); gn.gain.exponentialRampToValueAtTime(0.0001, tt + d);
    o.connect(lp); lp.connect(gn); gn.connect(master); o.start(tt); o.stop(tt + d + 0.05);
    for (const [f, g] of [[110, 0.032], [130.81, 0.026], [164.81, 0.026], [233.08, 0.014]]) {
      const p = oc.createOscillator(); p.type = 'sine'; p.frequency.value = f;
      const pg = oc.createGain(); pg.gain.setValueAtTime(0.0001, tt); pg.gain.exponentialRampToValueAtTime(g, tt + 1.4);
      pg.gain.setValueAtTime(g, tt + d - 0.6); pg.gain.exponentialRampToValueAtTime(0.0001, tt + d);
      p.connect(pg); pg.connect(master); p.start(tt); p.stop(tt + d + 0.05);
    }
  }
  {
    let seed = 7;
    const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 42; i++) {
      const tt = CUT + 0.12 + R() * (dur - CUT - 0.35);
      const d = 0.015 + R() * 0.035;
      const f0 = 1800 + R() * 2600;
      noise(d, f0, f0 * 0.6, 0.035 + R() * 0.085, 1.4, 0, t0 + tt);
    }
    noise(dur - CUT, 420, 180, 0.05, 0.5, CUT, null, 'lowpass');
  }
  tone(520, 780, 0.10, 'triangle', 0.06, 6.26);
  tone(70, 42, 0.30, 'sine', 0.22, 6.26);
  master.gain.setValueAtTime(0.9, t0 + dur - 0.30);
  master.gain.linearRampToValueAtTime(0.0001, t0 + dur - 0.02);
};

// ============================================================ preview loop (disabled in render mode)
async function boot() {
  try {
    await Promise.race([document.fonts.load('400 160px Lalezar', 'قالوا البحر'), new Promise(r => setTimeout(r, 7000))]);
    await document.fonts.ready;
  } catch (e) { }
  window.__ERR = [];
  window.addEventListener('error', e => window.__ERR.push(String(e.message || e).slice(0, 200)));

  if (RENDER) {
    document.body.classList.add('render');
    document.body.appendChild(out);
    drawFrame(0);
    window.__ready = true;
    return;
  }
  const btn = document.getElementById('playBtn');
  const scrub = document.getElementById('scrub');
  let playing = false, wall0 = 0, actx = null;
  drawFrame(1.2);
  scrub.value = '1.2';

  function startAudio() {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      window.__audioSchedule(actx, actx.destination, actx.currentTime + 0.05, DUR);
    } catch (e) { actx = null; }
  }
  function stopAudio() { try { actx && actx.close(); } catch (e) { } actx = null; }
  function loop(now) {
    if (!playing) return;
    let t = (now - wall0) / 1000;
    if (t >= DUR) {
      wall0 = now; t = 0;
      stopAudio(); startAudio();
    }
    drawFrame(t);
    scrub.value = String(t);
    requestAnimationFrame(loop);
  }
  btn.addEventListener('click', () => {
    if (!playing) {
      playing = true; btn.textContent = '⏸ إيقاف';
      wall0 = performance.now(); startAudio();
      requestAnimationFrame(loop);
    } else {
      playing = false; btn.textContent = '▶ تشغيل'; stopAudio();
    }
  });
  scrub.addEventListener('input', () => {
    playing = false; stopAudio(); btn.textContent = '▶ تشغيل';
    drawFrame(parseFloat(scrub.value) || 0);
  });
  window.__ready = true;
}
boot();
