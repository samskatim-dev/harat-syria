/* home.js — scene A set: warm living room, wooden console, glass aquarium, fish, bucket, water FX. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as TX from './tex.js';

const V2 = (a, b) => new THREE.Vector2(a, b);
const c3 = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);

function cloneRep(t, rx, ry) { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry); return c; }

export function buildHome(scene) {
  const root = new THREE.Group(); scene.add(root);
  const A = { root };

  /* ---------- textures & materials ---------- */
  const wf = TX.woodTex({ size: 512, planks: 5, base: [118, 62, 34], seed: 77 });
  const wc = TX.woodTex({ size: 512, planks: 1, base: [104, 62, 34], seed: 12 });
  const pl = TX.plasterTex({ color: [236, 219, 188], seed: 9 });
  const ft = TX.fabricTex({ color: [44, 122, 118], seed: 31 });
  const fr = TX.fabricTex({ color: [168, 38, 40], seed: 32 });
  const fg = TX.fabricTex({ color: [96, 40, 36], seed: 33 });

  const matFloor = new THREE.MeshStandardMaterial({ map: cloneRep(wf.map, 2.4, 2.4), normalMap: cloneRep(wf.normalMap, 2.4, 2.4), roughnessMap: cloneRep(wf.roughnessMap, 2.4, 2.4), roughness: 0.82, metalness: 0, normalScale: V2(0.55, 0.55), envMapIntensity: 0.45 });
  const matCab = new THREE.MeshStandardMaterial({ map: cloneRep(wc.map, 1.2, 0.6), normalMap: cloneRep(wc.normalMap, 1.2, 0.6), roughnessMap: cloneRep(wc.roughnessMap, 1.2, 0.6), roughness: 0.58, metalness: 0, normalScale: V2(0.5, 0.5), envMapIntensity: 0.5 });
  const matWalnut = new THREE.MeshStandardMaterial({ map: cloneRep(wc.map, 0.7, 0.7), normalMap: cloneRep(wc.normalMap, 0.7, 0.7), roughness: 0.6, metalness: 0, normalScale: V2(0.4, 0.4), envMapIntensity: 0.4 });
  const matWall = new THREE.MeshStandardMaterial({ map: cloneRep(pl.map, 2.4, 1.4), normalMap: cloneRep(pl.normalMap, 2.4, 1.4), roughness: 0.93, metalness: 0, normalScale: V2(0.35, 0.35), envMapIntensity: 0.35 });
  const matTeal = new THREE.MeshStandardMaterial({ map: cloneRep(ft.map, 3, 3), normalMap: cloneRep(ft.normalMap, 3, 3), roughness: 0.95, metalness: 0, normalScale: V2(0.8, 0.8), envMapIntensity: 0.35 });
  const matRed = new THREE.MeshStandardMaterial({ map: cloneRep(fr.map, 2, 2), normalMap: cloneRep(fr.normalMap, 2, 2), roughness: 0.95, normalScale: V2(0.9, 0.9), envMapIntensity: 0.35 });
  const matRug = new THREE.MeshStandardMaterial({ map: cloneRep(fg.map, 4, 3), normalMap: cloneRep(fg.normalMap, 4, 3), roughness: 0.98, normalScale: V2(1, 1), envMapIntensity: 0.2 });
  const matBrass = new THREE.MeshStandardMaterial({ color: 0xc79a4a, roughness: 0.28, metalness: 1.0, envMapIntensity: 1.2 });
  const matDarkFrame = new THREE.MeshStandardMaterial({ color: 0x2a2119, roughness: 0.5, metalness: 0.1 });
  const matGlass = new THREE.MeshPhysicalMaterial({ color: 0xe9fbff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.08, clearcoat: 0.5, clearcoatRoughness: 0.04, envMapIntensity: 0.7, depthWrite: false, side: THREE.DoubleSide, ior: 1.5, specularIntensity: 0.6 });
  const matRim = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.55, metalness: 0.2 });
  const matWaterBody = new THREE.MeshPhysicalMaterial({ color: 0x1f86ad, transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.06, envMapIntensity: 0.4, depthWrite: false, side: THREE.DoubleSide });
  const matGravel = new THREE.MeshStandardMaterial({ map: cloneRep(TX.gravelTex().map, 3, 2), roughness: 0.92, metalness: 0, envMapIntensity: 0.3 });
  const matPlant = new THREE.MeshStandardMaterial({ color: 0x2e8a43, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  const matRock = new THREE.MeshStandardMaterial({ color: 0x6f6a63, roughness: 0.85, metalness: 0, flatShading: true, envMapIntensity: 0.3 });

  /* ---------- room shell ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), matFloor);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.4), matWall);
  backWall.position.set(0, 1.7, -1.45); backWall.receiveShadow = true; root.add(backWall);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.2), matRug);
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.004, 0.95); rug.receiveShadow = true; root.add(rug);

  // framed picture (teal painting) top-left on the back wall
  {
    const g = new THREE.Group();
    const fw = 0.42, fh = 0.32;
    const fr1 = new THREE.Mesh(new RoundedBoxGeometry(fw, fh, 0.03, 3, 0.008), matDarkFrame); fr1.castShadow = true; g.add(fr1);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(fw - 0.07, fh - 0.07), new THREE.MeshStandardMaterial({ map: TX.paintingTex(), roughness: 0.7, metalness: 0, envMapIntensity: 0.4 }));
    pic.position.z = 0.017; g.add(pic);
    g.position.set(-0.36, 2.02, -1.43); g.rotation.z = 0.015; root.add(g);
  }

  /* ---------- sofa (teal) behind the man ---------- */
  {
    const g = new THREE.Group(); g.position.set(0, 0, -0.95);
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    add(new RoundedBoxGeometry(1.34, 0.3, 0.72, 4, 0.05), matTeal, 0, 0.36, 0);            // base 0.21..0.51
    add(new RoundedBoxGeometry(0.64, 0.17, 0.64, 4, 0.06), matTeal, -0.33, 0.585, 0.02);    // seat cushions
    add(new RoundedBoxGeometry(0.64, 0.17, 0.64, 4, 0.06), matTeal, 0.33, 0.585, 0.02);
    add(new RoundedBoxGeometry(1.34, 0.62, 0.2, 4, 0.06), matTeal, 0, 0.84, -0.31);         // back 0.53..1.15
    add(new RoundedBoxGeometry(0.62, 0.44, 0.16, 4, 0.06), matTeal, -0.33, 0.84, -0.16);
    add(new RoundedBoxGeometry(0.62, 0.44, 0.16, 4, 0.06), matTeal, 0.33, 0.84, -0.16);
    add(new RoundedBoxGeometry(0.2, 0.5, 0.72, 4, 0.05), matTeal, -0.67, 0.52, 0);          // arms
    add(new RoundedBoxGeometry(0.2, 0.5, 0.72, 4, 0.05), matTeal, 0.67, 0.52, 0);
    // wooden feet
    const footGeo = new THREE.CylinderGeometry(0.026, 0.018, 0.22, 10);
    for (const [x, z] of [[-0.6, 0.31], [0.6, 0.31], [-0.6, -0.31], [0.6, -0.31]]) add(footGeo, matWalnut, x, 0.11, z);
    // red pillow leaning on the right side
    const pil = add(new RoundedBoxGeometry(0.44, 0.44, 0.15, 5, 0.075), matRed, 0.3, 0.83, -0.02, -0.28, 0.06, 0.22);
    pil.castShadow = true;
    root.add(g);
  }

  /* ---------- console (walnut) ---------- */
  const CONSOLE_Z = 0.14, TOP_Y = 0.9525;
  {
    const g = new THREE.Group(); g.position.set(0, 0, CONSOLE_Z);
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    add(new RoundedBoxGeometry(1.5, 0.055, 0.46, 4, 0.016), matCab, 0, TOP_Y - 0.0275, 0);
    add(new RoundedBoxGeometry(1.36, 0.6, 0.4, 3, 0.012), matCab, 0, 0.59, 0);
    add(new RoundedBoxGeometry(0.58, 0.46, 0.025, 3, 0.01), matCab, -0.33, 0.58, 0.207);
    add(new RoundedBoxGeometry(0.58, 0.46, 0.025, 3, 0.01), matCab, 0.33, 0.58, 0.207);
    const knob = new THREE.SphereGeometry(0.017, 14, 10);
    add(knob, matBrass, -0.075, 0.6, 0.228); add(knob, matBrass, 0.075, 0.6, 0.228);
    const legGeo = new THREE.CylinderGeometry(0.036, 0.02, 0.29, 12);
    for (const [x, z] of [[-0.62, 0.17], [0.62, 0.17], [-0.62, -0.17], [0.62, -0.17]]) add(legGeo, matWalnut, x, 0.145, z);
    // small stack of books at left end
    add(new RoundedBoxGeometry(0.2, 0.03, 0.15, 2, 0.008), new THREE.MeshStandardMaterial({ color: 0x23506e, roughness: 0.7 }), -0.55, TOP_Y + 0.015, 0.05, 0, 0.2, 0);
    add(new RoundedBoxGeometry(0.18, 0.028, 0.14, 2, 0.008), new THREE.MeshStandardMaterial({ color: 0x8a3b2a, roughness: 0.7 }), -0.55, TOP_Y + 0.045, 0.05, 0, 0.05, 0);
    root.add(g);
  }

  /* ---------- aquarium ---------- */
  const TANK = { cx: 0, cz: CONSOLE_Z, baseY: TOP_Y + 0.001, W: 0.56, H: 0.34, D: 0.28 };
  const tankG = new THREE.Group(); tankG.position.set(TANK.cx, TANK.baseY, TANK.cz); root.add(tankG);
  const t = 0.006;
  {
    const add = (geo, mat, x, y, z, order = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.renderOrder = order; tankG.add(m); return m; };
    // glass panes
    add(new THREE.BoxGeometry(TANK.W, t, TANK.D), matGlass, 0, 0.003, 0, 6);
    add(new THREE.BoxGeometry(TANK.W, TANK.H, t), matGlass, 0, TANK.H / 2, TANK.D / 2, 6);
    add(new THREE.BoxGeometry(TANK.W, TANK.H, t), matGlass, 0, TANK.H / 2, -TANK.D / 2, 6);
    add(new THREE.BoxGeometry(t, TANK.H, TANK.D), matGlass, TANK.W / 2, TANK.H / 2, 0, 6);
    add(new THREE.BoxGeometry(t, TANK.H, TANK.D), matGlass, -TANK.W / 2, TANK.H / 2, 0, 6);
    // black silicone rim (12 edges)
    const e = 0.013;
    const ex = new THREE.BoxGeometry(TANK.W + e, e, e), ez = new THREE.BoxGeometry(e, e, TANK.D + e), ey = new THREE.BoxGeometry(e, TANK.H, e);
    for (const yy of [0.006, TANK.H]) {
      for (const sz of [-1, 1]) { const b = new THREE.Mesh(ex, matRim); b.position.set(0, yy, sz * TANK.D / 2); tankG.add(b); }
      for (const sx of [-1, 1]) { const b = new THREE.Mesh(ez, matRim); b.position.set(sx * TANK.W / 2, yy, 0); tankG.add(b); }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const b = new THREE.Mesh(ey, matRim); b.position.set(sx * TANK.W / 2, TANK.H / 2, sz * TANK.D / 2); tankG.add(b); }
  }
  // gravel bed
  const gravelY = 0.028;
  { const bed = new THREE.Mesh(new THREE.BoxGeometry(TANK.W - 0.02, gravelY, TANK.D - 0.02), matGravel); bed.position.y = gravelY / 2 + 0.006; bed.receiveShadow = true; tankG.add(bed);
    const peb = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), matRock, 46); const m4 = new THREE.Matrix4(); TX.seed(88);
    for (let i = 0; i < 46; i++) { const sx = 0.004 + TX.rnd() * 0.006; const x = (TX.rnd() - 0.5) * (TANK.W - 0.05), z = (TX.rnd() - 0.5) * (TANK.D - 0.05); m4.makeScale(sx * 1.3, sx * 0.6, sx); m4.setPosition(x, gravelY + 0.004, z); peb.setMatrixAt(i, m4); }
    peb.instanceMatrix.needsUpdate = true; tankG.add(peb); }
  // rocks & plant
  { const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.032, 0), matRock); r1.scale.set(1.2, 0.75, 0.9); r1.position.set(0.17, gravelY + 0.02, -0.03); r1.castShadow = true; tankG.add(r1);
    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.022, 0), matRock); r2.scale.set(1.1, 0.8, 1); r2.position.set(-0.2, gravelY + 0.014, 0.02); r2.rotation.y = 0.7; tankG.add(r2);
    const bladeGeo = new THREE.PlaneGeometry(0.018, 0.16, 1, 6); const pos = bladeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); const k = (y + 0.08) / 0.16; pos.setX(i, pos.getX(i) * (1 - k * 0.7)); pos.setZ(i, Math.sin(k * 2.2) * 0.03 * k); }
    bladeGeo.computeVertexNormals();
    for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(bladeGeo, matPlant); b.position.set(-0.2 + (i - 3) * 0.008, gravelY + 0.075, 0.03); b.rotation.set(0.15 * (i % 2 ? 1 : -1), i * 0.7, (i - 3) * 0.12); tankG.add(b); } }

  /* water body (scaled with level) + animated surface */
  const innerW = TANK.W - 0.016, innerD = TANK.D - 0.016, W_BASE = gravelY + 0.004;
  const waterBody = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matWaterBody); waterBody.renderOrder = 3; waterBody.scale.set(innerW, 0.1, innerD); tankG.add(waterBody);
  const surfUniforms = { uT: { value: 0 }, uColA: { value: c3(0.16, 0.52, 0.7) }, uColB: { value: c3(0.62, 0.88, 0.96) } };
  const surfMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: surfUniforms,
    vertexShader: `varying vec2 vUv; uniform float uT; void main(){ vUv=uv; vec3 p=position; p.z += 0.006*sin(p.x*55.0+uT*3.1)+0.004*sin(p.y*46.0-uT*2.4); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uT; uniform vec3 uColA; uniform vec3 uColB;
      void main(){ vec2 p=vUv*vec2(9.0,5.0); float w=sin(p.x*1.9+uT*2.4)*0.5+sin(p.y*2.7-uT*1.9)*0.5+sin((p.x+p.y)*1.3+uT*3.4)*0.4;
        float glint=smoothstep(0.72,0.95, sin(p.x*3.1+w*1.4+uT*1.2)*0.5+0.5);
        vec3 col=mix(uColA,uColB,0.35+0.35*w*0.5)+vec3(1.0,0.98,0.9)*glint*0.55;
        gl_FragColor=vec4(col, 0.62); }`
  });
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(innerW - 0.004, innerD - 0.004, 18, 10), surfMat);
  surf.rotation.x = -Math.PI / 2; surf.renderOrder = 4; tankG.add(surf);

  A.setWaterLevel = (h) => {
    const hh = Math.max(0.02, h);
    waterBody.scale.y = hh; waterBody.position.y = W_BASE + hh / 2;
    surf.position.y = W_BASE + hh;
  };
  A.waterTopY = () => W_BASE; // world y = TANK.baseY + returned + current level

  /* ---------- fish (clownfish) ---------- */
  const fish = new THREE.Group(); tankG.add(fish);
  let fishTail;
  {
    const matFish = new THREE.MeshStandardMaterial({ map: TX.fishTex(), roughness: 0.42, metalness: 0.05, envMapIntensity: 0.7 });
    const matFin = new THREE.MeshStandardMaterial({ color: 0xf28a2a, roughness: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), matFish);
    body.scale.set(0.07, 0.04, 0.018); body.castShadow = true; fish.add(body);
    const eyeG = new THREE.SphereGeometry(0.0075, 10, 8), glint = new THREE.SphereGeometry(0.0022, 6, 6);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(eyeG, new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.15, metalness: 0.1 }));
      e.position.set(0.048, 0.008, s * 0.0145); fish.add(e);
      const g2 = new THREE.Mesh(glint, new THREE.MeshBasicMaterial({ color: 0xffffff })); g2.position.set(0.051, 0.011, s * 0.0195); fish.add(g2);
    }
    fishTail = new THREE.Group(); fishTail.position.set(-0.062, 0, 0); fish.add(fishTail);
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(-0.05, 0.045); shape.quadraticCurveTo(-0.035, 0.0, -0.05, -0.045); shape.lineTo(0, 0);
    const tail = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12), matFin); fishTail.add(tail);
    const dorsal = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-0.03, 0); s.lineTo(0.01, 0.036); s.lineTo(0.04, 0); s.lineTo(-0.03, 0); return s; })(), 8), matFin);
    dorsal.position.set(0, 0.034, 0); fish.add(dorsal);
    const pectG = new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(-0.026, -0.02); s.lineTo(0.012, -0.008); s.lineTo(0, 0); return s; })(), 6);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(pectG, matFin); p.position.set(0.025, -0.008, s * 0.017); p.rotation.set(0, s * 0.9, s * 0.5); fish.add(p); }
    fish.userData.matFin = matFin;
  }
  A.fish = { g: fish, tail: fishTail };

  /* ---------- bucket (origin at grip point = top of handle arch) ---------- */
  const bucket = new THREE.Group(); root.add(bucket);
  {
    const matBucket = new THREE.MeshPhysicalMaterial({ color: 0xc4241a, roughness: 0.34, metalness: 0.08, clearcoat: 0.75, clearcoatRoughness: 0.22, envMapIntensity: 0.9, side: THREE.DoubleSide });
    const matHandle = new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.35, metalness: 0.95, envMapIntensity: 1.1 });
    // body: rim at local y=0, bottom at -0.19, placed so rim sits 0.112 under the grip origin
    const pts = [[0.0, -0.19], [0.07, -0.19], [0.078, -0.184], [0.103, -0.014], [0.108, -0.004], [0.106, 0.0], [0.1, 0.0], [0.097, -0.008], [0.07, -0.176], [0.0, -0.176]].map(p => V2(p[0], p[1]));
    const bodyG = new THREE.Group(); bodyG.position.y = -0.112; bucket.add(bodyG);
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), matBucket); body.castShadow = true; body.receiveShadow = true; bodyG.add(body);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.0055, 8, 36), matBucket); rim.rotation.x = Math.PI / 2; rim.position.y = -0.002; bodyG.add(rim);
    // handle arch (semi-circle radius 0.112) with top at y=0
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.005, 8, 30, Math.PI), matHandle); arch.position.y = -0.112; bucket.add(arch);
    for (const s of [-1, 1]) { const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 10), matHandle); lug.rotation.z = Math.PI / 2; lug.position.set(s * 0.109, -0.11, 0); bucket.add(lug); }
    // water inside the bucket
    const bw = new THREE.Mesh(new THREE.CircleGeometry(0.094, 24), new THREE.MeshPhysicalMaterial({ color: 0x2f9bc6, transparent: true, opacity: 0.85, roughness: 0.08, metalness: 0, envMapIntensity: 0.8 }));
    bw.rotation.x = -Math.PI / 2; bw.position.y = -0.112 - 0.075; bodyG.add(bw); bucket.userData.innerWater = bw;
  }
  A.bucket = bucket;

  /* ---------- water stream (pouring) ---------- */
  const streamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uT;
      void main(){ float f=0.5+0.5*sin(vUv.y*46.0-uT*17.0); float lane=0.72+0.28*sin(vUv.x*18.85); vec3 col=mix(vec3(0.52,0.80,0.93),vec3(0.95,0.99,1.0), f*0.65); gl_FragColor=vec4(col, 0.80*lane); }`
  });
  const stream = new THREE.Mesh(new THREE.BufferGeometry(), streamMat); stream.renderOrder = 8; stream.visible = false; root.add(stream);
  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
  A.setStream = (from, to, on, tt) => {
    stream.visible = !!on;
    if (!on) return;
    _p0.copy(from);
    _p2.copy(to);
    _p1.set((from.x + to.x) / 2 - 0.035, (from.y + to.y) / 2 + 0.01, (from.z + to.z) / 2);
    const curve = new THREE.QuadraticBezierCurve3(_p0, _p1, _p2);
    const rad = 0.012 + 0.003 * Math.sin((tt || 0) * 13);
    stream.geometry.dispose();
    stream.geometry = new THREE.TubeGeometry(curve, 18, rad, 7, false);
  };
  A.setTime = (tt) => { surfUniforms.uT.value = tt; streamMat.uniforms.uT.value = tt; };

  /* splash particles + ripples */
  const splash = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshPhysicalMaterial({ color: 0xe8f8ff, roughness: 0.1, transparent: true, opacity: 0.85, envMapIntensity: 1 }), 40);
  splash.instanceMatrix.setUsage(THREE.DynamicDrawUsage); splash.frustumCulled = false; root.add(splash);
  const SPL = []; TX.seed(2024);
  for (let i = 0; i < 40; i++) SPL.push({ vx: (TX.rnd() - 0.5) * 0.34, vy: 0.35 + TX.rnd() * 0.5, vz: (TX.rnd() - 0.5) * 0.2, ph: TX.rnd(), sz: 0.0035 + TX.rnd() * 0.004 });
  A.updateSplash = (t, on, impact) => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < 40; i++) {
      const p = SPL[i]; const lt = ((t * 1.55 + p.ph) % 1);
      if (!on) { m.makeScale(0, 0, 0); splash.setMatrixAt(i, m); continue; }
      const x = impact.x + p.vx * lt, z = impact.z + p.vz * lt, y = impact.y + p.vy * lt - 1.35 * lt * lt;
      const s = p.sz * (1 - lt * 0.8);
      m.makeScale(s, s, s); m.setPosition(x, Math.max(y, impact.y - 0.01), z); splash.setMatrixAt(i, m);
    }
    splash.instanceMatrix.needsUpdate = true;
  };

  /* ripples on the surface */
  const ripples = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.026, 36), new THREE.MeshBasicMaterial({ color: 0xdff7ff, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide }));
    rm.rotation.x = -Math.PI / 2; rm.renderOrder = 7; root.add(rm); ripples.push(rm);
  }
  A.updateRipples = (t, on, impact) => {
    for (let i = 0; i < 3; i++) {
      const rm = ripples[i]; const cyc = ((t * 1.4 + i / 3) % 1);
      rm.visible = !!on; if (!on) continue;
      const r = 1 + cyc * 5.5; rm.scale.set(r, r, r); rm.position.set(impact.x, impact.y + 0.002, impact.z);
      rm.material.opacity = on ? 0.55 * (1 - cyc) * Math.min(1, cyc * 6) : 0;
    }
  };

  /* ---------- dust motes in the light ---------- */
  {
    const N = 70; const pos = new Float32Array(N * 3), ph = new Float32Array(N);
    TX.seed(303); for (let i = 0; i < N; i++) { pos[i * 3] = (TX.rnd() - 0.5) * 2.0; pos[i * 3 + 1] = 1.0 + TX.rnd() * 1.3; pos[i * 3 + 2] = -1.0 + TX.rnd() * 1.8; ph[i] = TX.rnd() * 6.28; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pm = new THREE.PointsMaterial({ color: 0xffe9c4, size: 0.012, transparent: true, opacity: 0.5, depthWrite: false, sizeAttenuation: true });
    const pts = new THREE.Points(g, pm); pts.userData.ph = ph; pts.userData.base = pos.slice(); root.add(pts);
    A.motes = pts;
  }
  A.updateMotes = (t) => {
    const p = A.motes; const a = p.geometry.attributes.position; const b = p.userData.base, ph = p.userData.ph;
    for (let i = 0; i < ph.length; i++) { a.array[i * 3] = b[i * 3] + Math.sin(t * 0.25 + ph[i]) * 0.06; a.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * 0.18 + ph[i] * 1.7) * 0.05; a.array[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * 0.21 + ph[i]) * 0.05; }
    a.needsUpdate = true;
  };

  A.TANK = TANK; A.W_BASE = W_BASE;
  return A;
}
