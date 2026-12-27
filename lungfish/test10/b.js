    c.position.set(Math.cos(a) * rr, (3.55 + rnd() * 0.35) * s, Math.sin(a) * rr * 0.75); c.castShadow = true; g.add(c);
  }
  g.position.set(x, groundH(x, z) - 0.05, z); scene.add(g);
}
makeAcacia(-11.5, -15.0, 1.25, 11);
makeAcacia(3.5, -21.0, 1.5, 23);
makeAcacia(15.5, -13.0, 1.15, 37);
makeAcacia(-23.0, -7.0, 1.3, 51);
makeAcacia(22.0, -24.0, 1.6, 63);

// ---------------------------------------------------------------- dust motes
const NDUST = 90;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(NDUST * 3);
{ const rnd = mulberry32(99); for (let i = 0; i < NDUST; i++) { dustPos[i * 3] = (rnd() - 0.5) * 9; dustPos[i * 3 + 1] = 0.15 + rnd() * 1.3; dustPos[i * 3 + 2] = (rnd() - 0.5) * 9; } }
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dustMat = new THREE.PointsMaterial({ color: 0xffe2a8, size: 0.022, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
const dust = new THREE.Points(dustGeo, dustMat); scene.add(dust);

// ---------------------------------------------------------------- post
const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: isMobileUA ? 0 : 4, depthBuffer: true });
const composer = new EffectComposer(renderer, rt);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.2, 0.6, 1.05);
composer.addPass(bloomPass);
const gradePass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uFade: { value: 1 }, uFlash: { value: 0 }, uTime: { value: 0 }, uVig: { value: 0.22 }, uContrast: { value: 1.08 }, uSat: { value: 1.16 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uFade, uFlash, uTime, uVig, uContrast, uSat;
    varying vec2 vUv;
    float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (!(c.r >= 0.0 && c.r < 60000.0)) c.r = 0.0;
      if (!(c.g >= 0.0 && c.g < 60000.0)) c.g = 0.0;
      if (!(c.b >= 0.0 && c.b < 60000.0)) c.b = 0.0;
      c = max(c, 0.0);
      vec3 a = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
      c = pow(a, vec3(1.0 / 2.2));
      c = clamp((c - 0.5) * uContrast + 0.5, 0.0, 1.0);
      float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = clamp(mix(vec3(g), c, uSat), 0.0, 1.0);
      c = mix(c, vec3(1.0), clamp(uFlash, 0.0, 1.0));
      vec2 q = (vUv - 0.5) * 2.0;
      float r2 = clamp((q.x * q.x + q.y * q.y) * 0.5, 0.0, 1.5);
      c *= 1.0 - uVig * r2;
      c *= uFade;
      c += (hash12(vUv * vec2(1080.0, 1920.0) + floor(uTime * 30.0) * 7.13) - 0.5) * 0.016;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
});
composer.addPass(gradePass);

// ---------------------------------------------------------------- fish (GLB, code-rigged)
const fishRoot = new THREE.Group(); scene.add(fishRoot);
const rig = new THREE.Group(); fishRoot.add(rig); fishRoot.scale.setScalar(S);
const NB = 9, BX0 = 0.26, BLEN = 0.56;
const bones = [];
for (let i = 0; i < NB; i++) {
  const b = new THREE.Bone(); b.name = 'spine' + i;
  if (i === 0) b.position.set(BX0, 0, 0); else b.position.set(-BLEN / (NB - 1), 0, 0);
  if (i > 0) bones[i - 1].add(b);
  bones.push(b);
}
rig.add(bones[0]);
let fishMesh = null, eyeL = null, eyeR = null;
let uSkel = null;
const skelArr = [];
const SWAP_T = 3.3;

function lin(hex) { const c = new THREE.Color(hex); return c; }

function buildSkeleton() {
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xf3ecd8, roughness: 0.5, metalness: 0 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x27231d, roughness: 0.8, metalness: 0 });
  const spineY = (x) => 0.012 + (x - 0.15) * (0.023 / 0.45);
  const boneX = (i) => 0.26 - 0.07 * i;
  function attach(mesh, xa, ya) {
    const i = clamp(Math.round((0.26 - xa) / 0.07), 0, NB - 1);
    mesh.position.set(xa - boneX(i), ya, 0);
    mesh.castShadow = true; mesh.receiveShadow = true;
    bones[i].add(mesh); skelArr.push(mesh);
  }
  // skull: cranium + snout + jaw + eye sockets + teeth
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), boneMat);
  skull.scale.set(0.058, 0.032, 0.025); skull.position.set(0.232 - 0.26, 0.006, 0);
  skull.castShadow = true; bones[0].add(skull); skelArr.push(skull);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), boneMat);
  snout.scale.set(0.022, 0.017, 0.016); snout.position.set(0.281 - 0.26, 0.001, 0);
  snout.castShadow = true; bones[0].add(snout); skelArr.push(snout);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), boneMat);
  jaw.scale.set(0.042, 0.010, 0.019); jaw.position.set(0.230 - 0.26, -0.020, 0);
  jaw.castShadow = true; bones[0].add(jaw); skelArr.push(jaw);
  for (const sg of [1, -1]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.0112, 14, 10), darkMat);
    s.position.set(0.268 - 0.26, 0.012, sg * 0.0158); bones[0].add(s); skelArr.push(s);
  }
  for (let k = 0; k < 5; k++) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.0030, 0.0075, 6), boneMat);
    t.rotation.x = Math.PI; t.position.set(0.266 - 0.26 - k * 0.0095, -0.0105, 0);
    bones[0].add(t); skelArr.push(t);
  }
  // spine: tapered segments along the bone chain + vertebral discs
  const segLen = BLEN / (NB - 1);
  for (let i = 1; i < NB; i++) {
    const r0 = 0.0078 + (0.0022 - 0.0078) * ((i - 1) / (NB - 2));
    const r1 = 0.0078 + (0.0022 - 0.0078) * (i / (NB - 2));
    const cg = new THREE.CylinderGeometry(r0, r1, segLen, 7, 1, false);
    cg.rotateZ(-Math.PI / 2);
    const cm = new THREE.Mesh(cg, boneMat);
    cm.position.set(-segLen * 0.5, spineY(0.26 - 0.07 * i) - spineY(0.26 - 0.07 * (i - 1)) + 0, 0);
    cm.castShadow = true; bones[i].add(cm); skelArr.push(cm);
  }
  for (let k = 0; k < 12; k++) {
    const xv = 0.17 - k * (0.46 / 11), sz = 0.0112 - 0.0045 * (k / 11);
    const v = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), boneMat);
    v.scale.set(sz * 0.62, sz * 1.12, sz * 1.12); attach(v, xv, spineY(xv));
  }
  // ribs: 8 pairs sweeping down and back, following the belly curve
  for (let k = 0; k < 8; k++) {
    const xr = 0.135 - k * 0.048;
    const s = 0.50 + 0.50 * Math.sin(Math.PI * (k + 0.45) / 8.7);
    const y0 = spineY(xr) + 0.004, drop = 0.079 * s;
    for (const sg of [1, -1]) {
      const pts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.009, -0.30 * drop, sg * 0.0045 * s),
        new THREE.Vector3(-0.021, -0.66 * drop, sg * 0.0060 * s),
        new THREE.Vector3(-0.040, -0.95 * drop, sg * 0.0030 * s),
        new THREE.Vector3(-0.052, -1.00 * drop, 0),
      ];
      const rb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0044, 6, false), boneMat);
      attach(rb, xr, y0);
    }
  }
  // gill arch hint behind the head
  for (const sg of [1, -1]) {
    const pts = [new THREE.Vector3(0, 0.010, 0), new THREE.Vector3(-0.012, -0.006, sg * 0.006), new THREE.Vector3(-0.018, -0.026, sg * 0.004)];
    const ga = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.0038, 6, false), boneMat);
    attach(ga, 0.190, 0.0);
  }
}

async function loadFish() {
  setLoad('جاري تحميل السمكة…');
  const loader = new GLTFLoader();
  const urls = [
    'https://huggingface.co/datasets/codepawl/world-fish-glb/resolve/main/engine/protopterus_annectens/protopterus_annectens.glb',
    'lungfish.glb',
  ];
  let gltf = null, lastErr = null;
  for (const u of urls) { try { gltf = await loader.loadAsync(u); break; } catch (e) { lastErr = e; } }
  if (!gltf) throw lastErr || new Error('glb load failed');
  let src = null; gltf.scene.traverse(o => { if (o.isMesh && !src) src = o; });
  if (!src) throw new Error('no mesh in glb');
  const geo = src.geometry;
  const pos = geo.attributes.position, n = pos.count;
  // custom attributes: aFin (raw _FIN), aFinLever (distance from body surface for fin cards)
  let finSrc = null; for (const k of Object.keys(geo.attributes)) if (k.toLowerCase() === '_fin') finSrc = geo.attributes[k];
  const aFin = new Float32Array(n);
  for (let i = 0; i < n; i++) aFin[i] = finSrc ? finSrc.getX(i) : 0;
  // body vertex grid for nearest-surface queries
  const CELL = 0.02, grid = new Map();
  const key = (ix, iy) => ix * 1000 + iy;
  for (let i = 0; i < n; i++) {
    if (aFin[i] > 0.5) continue;
    const x = pos.getX(i), y = pos.getY(i);
    const k = key(Math.floor(x / CELL), Math.floor(y / CELL));
    let arr = grid.get(k); if (!arr) { arr = []; grid.set(k, arr); } arr.push(i);
  }
  const lever = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (aFin[i] < 0.5 || aFin[i] > 5.5) continue;
    const x = pos.getX(i), y = pos.getY(i); let best = 1e9;
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      const arr = grid.get(key(cx + dx, cy + dy)); if (!arr) continue;
      for (const j of arr) { const d = (pos.getX(j) - x) ** 2 + (pos.getY(j) - y) ** 2; if (d < best) best = d; }
    }
    lever[i] = Math.min(0.10, Math.sqrt(best));
  }
  geo.setAttribute('aFin', new THREE.BufferAttribute(aFin, 1));
  geo.setAttribute('aFinLever', new THREE.BufferAttribute(lever, 1));
  // skinning
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i);
    let t = clamp((BX0 - x) / BLEN, 0, 1);
    const seg = t * (NB - 1); let i0 = Math.floor(seg); if (i0 > NB - 2) i0 = NB - 2;
    const u = clamp(seg - i0, 0, 1);
    si[i * 4] = i0; si[i * 4 + 1] = i0 + 1; si[i * 4 + 2] = 0; si[i * 4 + 3] = 0;
    sw[i * 4] = 1 - u; sw[i * 4 + 1] = u; sw[i * 4 + 2] = 0; sw[i * 4 + 3] = 0;
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));

  const srcMat = src.material;
  const mat = new THREE.MeshStandardMaterial({ map: srcMat.map || null, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.50, metalness: 0.0 });
  mat.envMapIntensity = 0.35;
  const uTime = { value: 0 };
  uSkel = { value: 1 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uSkel = uSkel;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aFin; attribute float aFinLever; varying vec3 vRest; varying float vFin; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRest = position; vFin = aFin;
        if (aFin > 0.5 && aFin < 5.5) {
          float ph = position.x * 22.0 + (aFin > 1.5 ? 1.9 : 0.0);
          transformed.z += aFinLever * 0.34 * sin(uTime * 6.5 + ph);
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRest; varying float vFin; uniform float uSkel;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        vec3 s2l(vec3 c){ return pow(c, vec3(2.2)); }`)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
          diffuseColor.a *= texture2D(map, vMapUv).a;
        #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 P = vRest;
          float ang = atan(P.y, P.z);
          float top = smoothstep(-0.024, 0.010, P.y);
          vec3 cream = s2l(vec3(0.95, 0.90, 0.78));
          vec3 belly = s2l(vec3(0.93, 0.86, 0.72));
          vec3 red   = s2l(vec3(0.86, 0.11, 0.09));
          vec3 redD  = s2l(vec3(0.66, 0.06, 0.06));
          vec3 white = s2l(vec3(0.98, 0.96, 0.92));
          // body: belly -> red back
          vec3 col = mix(belly, red, top);
          col = mix(col, redD, smoothstep(0.030, 0.058, P.y) * 0.45);
          // white dots on the back
          if (top > 0.25) {
            vec2 q = vec2(P.x * 52.0, ang * 1.85);
            vec2 cell = floor(q); vec2 f = fract(q) - 0.5;
            float h0 = h21(cell);
            if (h0 > 0.38) {
              vec2 off = (vec2(h21(cell + 7.3), h21(cell + 13.7)) - 0.5) * 0.42;
              float r = 0.11 + 0.15 * h21(cell + 3.1);
              float m = 1.0 - smoothstep(r * 0.72, r, length(f - off));
              m *= smoothstep(0.25, 0.55, top) * smoothstep(-0.16, -0.08, P.x);
              col = mix(col, white, m * 0.92);
            }
          }
          // striped tail region (body) + fin cards
          float tailStripes = clamp(smoothstep(-0.17, -0.245, P.x), 0.0, 1.0);
          float sStripes = 0.0;
          if (vFin > 0.5 && vFin < 5.5) {
            sStripes = step(0.5, fract(P.x * 30.0 + P.y * 56.0));
            col = mix(red, white, sStripes);
          } else if (tailStripes > 0.0) {
            float s = step(0.5, fract(P.x * 40.0));
            col = mix(col, mix(red, white, s), tailStripes * 0.95);
          }
          // head: cream
          float headM = smoothstep(0.135, 0.180, P.x + 0.02 * sin(ang * 2.0));
          col = mix(col, cream, headM);
          // soft shading: slightly darker low belly
          col *= mix(0.82, 1.0, smoothstep(-0.07, -0.01, P.y));
          diffuseColor.rgb = col;
          // skeleton phase: no flesh, only a faint dithered ghost outline
          if (uSkel > 0.5) {
            float dth = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            if (dth > 0.24) discard;
            diffuseColor.rgb = s2l(vec3(0.72, 0.86, 0.98));
          }
        }`);
  };
  mat.customProgramCacheKey = () => 'lf-glb-fish-v1';

  const smesh = new THREE.SkinnedMesh(geo, mat);
  smesh.castShadow = false; smesh.receiveShadow = true; smesh.frustumCulled = false;
  rig.add(smesh);
  fishRoot.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  smesh.bind(skeleton);
  fishMesh = smesh;

  // cartoon eyes attached to the head bone
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xefb32a, roughness: 0.45, metalness: 0 });
  const pupMat = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.6, metalness: 0 });
  eyeMat.envMapIntensity = 0.25; pupMat.envMapIntensity = 0.04;
  const eGeo = new THREE.SphereGeometry(0.0160, 22, 16), pGeo = new THREE.SphereGeometry(0.0118, 18, 14);
  function mkEye(sgn) {
    const g = new THREE.Group();
    const s = new THREE.Mesh(eGeo, eyeMat); s.castShadow = false; g.add(s);
    const p = new THREE.Mesh(pGeo, pupMat); p.position.set(0.0018, 0.0006, sgn * 0.0062); g.add(p);
    g.position.set(-0.0250, 0.0112, sgn * 0.0106);
    bones[0].add(g);
    return g;
  }
  eyeL = mkEye(1); eyeR = mkEye(-1);
  buildSkeleton();

  window.__FISH_STATS = { verts: n, tris: geo.index ? geo.index.count / 3 : n / 3 };
  let allTris = 0; scene.traverse(o => { if (o.isMesh && o.geometry) { const g = o.geometry; allTris += g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0); } });
  window.__TRIS = Math.round(allTris);
  fishMat = mat; fishTimeU = uTime;
}
let fishMat = null, fishTimeU = null;

// blob shadow under the fish on the water
const blobTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const ctx = cv.getContext('2d');
  const gr = ctx.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.40)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(cv); return t;
})();
const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55 }));
blob.geometry.rotateX(-Math.PI / 2); blob.scale.set(1.15, 1, 0.42); blob.renderOrder = 2; scene.add(blob);

// ---------------------------------------------------------------- fish motion + camera
function fishState(t) {
  const x = -1.80 + 0.34 * t;
  const z = 0.20 * Math.sin(0.42 * t + 0.35);
  const y = 0.150 + 0.007 * Math.sin(1.25 * t);
  const dz = 0.20 * 0.42 * Math.cos(0.42 * t + 0.35);
  const yaw = Math.atan2(-dz, 0.34);
  return { x, y, z, yaw };
}
const CAMK = [
  { t: 0.0, off: [0.90, 0.42, 4.6], tgt: [0.05, 0.02, 0.00], fov: 37, roll: -1.2 },
  { t: 1.8, off: [0.55, 0.30, 3.5], tgt: [0.05, 0.02, 0.00], fov: 36, roll: -0.8 },
  { t: 3.1, off: [0.10, 0.24, 2.75], tgt: [0.08, 0.02, 0.00], fov: 35, roll: 0.0 },
  { t: 4.3, off: [0.08, 0.22, 2.85], tgt: [0.10, 0.02, 0.00], fov: 35, roll: 0.0 },
  { t: 6.2, off: [0.05, 0.16, 2.45], tgt: [0.16, 0.02, 0.00], fov: 34, roll: 0.5 },
  { t: 7.7, off: [1.35, 0.12, 1.55], tgt: [0.30, 0.02, 0.02], fov: 31, roll: 1.0 },
  { t: 10.0, off: [1.05, 0.08, 1.15], tgt: [0.34, 0.02, 0.03], fov: 29, roll: 1.5 },
];
function catmull(p0, p1, p2, p3, u) { const u2 = u * u, u3 = u2 * u; return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3); }
function camAt(t) {
  const n = CAMK.length; let i = 0; while (i < n - 2 && t > CAMK[i + 1].t) i++;
  const k1 = CAMK[i], k2 = CAMK[i + 1], u = clamp((t - k1.t) / (k2.t - k1.t), 0, 1);
  const k0 = CAMK[i - 1] || k1, k3 = CAMK[i + 2] || k2; const o = { off: [], tgt: [] };
  for (let c = 0; c < 3; c++) { o.off[c] = catmull(k0.off[c], k1.off[c], k2.off[c], k3.off[c], u); o.tgt[c] = catmull(k0.tgt[c], k1.tgt[c], k2.tgt[c], k3.tgt[c], u); }
  o.fov = lerp(k1.fov, k2.fov, u); o.roll = lerp(k1.roll, k2.roll, u);
  return o;
}
function apply(t) {
  const fs = fishState(t);
  const look = smooth(t, 7.3, 8.5); // turn toward camera in the close-up
  const skel = t < SWAP_T;
  if (uSkel) uSkel.value = skel ? 1 : 0;
  for (const m of skelArr) m.visible = skel;
  if (fishMesh) fishMesh.castShadow = !skel;
  gradePass.uniforms.uFlash.value = Math.max(0, 1 - Math.abs(t - (SWAP_T + 0.08)) / 0.15) * 0.85;
  fishRoot.position.set(fs.x, fs.y, fs.z);
  fishRoot.rotation.set(0.02 * Math.sin(1.25 * t + 0.6), fs.yaw - 0.42 * look, 0.035 * Math.sin(2 * Math.PI * 0.5 * t));
  // spine wave
  const w = 2 * Math.PI * 1.12;
  for (let i = 0; i < NB; i++) {
    if (i === 0) { bones[i].rotation.y = -0.14 * look + 0.02 * Math.sin(w * t + 0.4); bones[i].rotation.x = 0.05 * look; continue; }
    const wi = Math.pow(i / (NB - 1), 1.25);
    bones[i].rotation.y = 0.052 * wi * Math.sin(w * t - i * 0.72);
  }
  if (fishTimeU) fishTimeU.value = t;
  waterU.uTime.value = t;
  // camera follows the fish
  const c = camAt(t);
  const cx = fs.x + c.off[0], cy = fs.y + c.off[1], cz = fs.z + c.off[2];
  camera.position.set(cx + 0.004 * Math.sin(t * 1.7), cy + 0.004 * Math.sin(t * 2.3 + 1), cz);
  camera.fov = c.fov; camera.aspect = W / H; camera.updateProjectionMatrix();
  camera.lookAt(fs.x + c.tgt[0], fs.y + c.tgt[1], fs.z + c.tgt[2]);
  camera.rotateZ(c.roll * DEG); camera.updateMatrixWorld();
  sky.position.copy(camera.position);
  // blob shadow
  blob.position.set(fs.x, 0.033, fs.z + 0.02);
  blob.rotation.y = -fs.yaw;
  // dust drift
  const dp = dustGeo.attributes.position;
  for (let i = 0; i < NDUST; i++) { const k = i * 3; dp.array[k] += 0.0016 * Math.sin(t * 0.6 + i); dp.array[k + 1] += 0.0012 * Math.sin(t * 0.9 + i * 1.7); }
  dp.needsUpdate = true;
  dust.position.set(fs.x * 0.6, 0, 0);
  gradePass.uniforms.uTime.value = t;
  composer.render();
}

// ---------------------------------------------------------------- playback + controls
let curT = 0, playing = true, lastNow = 0;
function syncUI() {
  if (slEl && document.activeElement !== slEl) slEl.value = String(curT);
  if (tmEl) { const s = Math.floor(curT + 1e-6); tmEl.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  if (ppEl) ppEl.textContent = playing ? '❚❚' : '▶';
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - lastNow) / 1000 || 0); lastNow = now;
  if (playing && window.__ready) { curT += dt; if (curT >= DUR) curT -= DUR; apply(curT); syncUI(); }
}
if (slEl) {
  slEl.min = '0'; slEl.max = String(DUR); slEl.step = '0.001'; slEl.value = '0';
  slEl.addEventListener('input', () => { playing = false; curT = parseFloat(slEl.value); apply(curT); syncUI(); });
}
if (ppEl) ppEl.addEventListener('click', () => { playing = !playing; lastNow = performance.now(); syncUI(); });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); playing = !playing; syncUI(); }
  else if (e.code === 'ArrowRight') { playing = false; curT = Math.min(DUR, curT + 1 / FPS); apply(curT); syncUI(); }
  else if (e.code === 'ArrowLeft') { playing = false; curT = Math.max(0, curT - 1 / FPS); apply(curT); syncUI(); }
});

// ---------------------------------------------------------------- public API
window.__DUR = DUR; window.__FPS = FPS;
window.__seek = function (t) { playing = false; curT = clamp(+t, 0, DUR - 0.0005); apply(curT); syncUI(); return { t: curT }; };
window.__play = function (p) { playing = !!p; syncUI(); };
window.__diag = function () {
  const info = renderer.info;
  return { ready: window.__ready, t: curT, tris: window.__TRIS, fish: window.__FISH_STATS, draws: info.render.calls, geo: info.memory.geometries, tex: info.memory.textures, errs: errors.slice(0, 8) };
};
window.__probe = function (t) {
  window.__seek(t);
  const c2 = document.createElement('canvas'); c2.width = 270; c2.height = 480; const x2 = c2.getContext('2d'); x2.drawImage(canvas, 0, 0, 270, 480);
  const grid = []; let nonblack = 0;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) {
    const d = x2.getImageData(Math.floor((i + 0.5) * 270 / 5), Math.floor((j + 0.5) * 480 / 8), 1, 1).data;
    const mean = Math.round((d[0] + d[1] + d[2]) / 3);
    grid.push(mean); if (mean > 12) nonblack++;
  }
  return { t: curT, nonblack, n: 40, grid };
};

loadFish().then(() => {
  apply(0); syncUI();
  window.__ready = true;
  if (statusEl) statusEl.style.display = 'none';
  requestAnimationFrame((n) => { lastNow = n; loop(n); });
}).catch(e => { errors.push('load: ' + (e && e.message ? e.message : e)); showErr('فشل التحميل: ' + (e && e.message ? e.message : e)); });

// ---- v2 look tune (exposure, sky, water, fog, grade) ----
sun.intensity = 2.2 * 0.8 * Math.PI * 0.72;
hemi.intensity = 1.0 * Math.PI * 0.72;
skyU.uZen.value.setRGB(0.055, 0.25, 0.66, THREE.LinearSRGBColorSpace);
skyU.uHor.value.setRGB(0.56, 0.67, 0.82, THREE.LinearSRGBColorSpace);
skyU.uExp.value = 0.72;
waterU.uZen.value.copy(skyU.uZen.value); waterU.uHor.value.copy(skyU.uHor.value);
waterU.uDeep.value.setRGB(0.045, 0.055, 0.045, THREE.LinearSRGBColorSpace);
waterU.uAmp.value = 0.008; waterU.uLen.value = 0.55; waterU.uExp.value = 0.72;
waterU.uFogCol.value.setRGB(0.62, 0.62, 0.55, THREE.LinearSRGBColorSpace);
scene.fog.color.setRGB(0.62, 0.62, 0.55, THREE.LinearSRGBColorSpace); scene.fog.density = 0.0038;
waterU.uFogDen.value = 0.0038;
gradePass.uniforms.uContrast.value = 1.12; gradePass.uniforms.uSat.value = 1.30;
