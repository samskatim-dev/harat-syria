#!/usr/bin/env python3
# كعك رانر — باتش: جبنة (مكعب بيضا/عشقوان/مثلث) كعناصر جمع + تصليح شكل الكعكة (بلا هالة، أكبر، كاميرا أقرب)
import io, sys

def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for a, b in pairs:
        if a not in s:
            print('MISSING in', path, ':', a[:90].replace('\n', '\\n'))
            sys.exit(1)
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, len(s.encode('utf-8')))

# ---------------- logic.js
patch('kaak-runner/js/logic.js', [
 ("    kaakSesame: 10,\n",
  "    kaakSesame: 10,\n    cheeseSesame: 2,\n    cheeseScore: 12,\n"),
 ("  const FULL_WIDTH = { wall: true, bar: true };",
  "  const FULL_WIDTH = { wall: true, bar: true };\n  const CHEESE_TYPES = { cheeseCube: true, akkawi: true, cheeseTri: true };\n  const CHEESES = ['cheeseCube', 'akkawi', 'cheeseTri'];"),
 ("      this.runKaak = 0;\n",
  "      this.runKaak = 0;\n      this.runCheese = 0;\n"),
 ("""    _addPickup(cat, lane, z, xOverride) {
      const l = clamp(lane | 0, 0, MAX_LANE);
      const e = {
        id: this.nextId++, cat: cat, type: cat, x: xOverride !== undefined ? xOverride : LANES[l], z: z,
        w: 0.5, h: 0.5, d: 0.5, kind: 'pickup', bottom: 0, lane: l,
        dead: false, collected: false, ph: this.rng() * 6.28,
      };
      this.entities.push(e);
      return e;
    }
    // API للاختبار
    spawnEntity(type, lane, z) {
      if (OBSTACLES[type]) return this._addObstacle(type, lane, z);
      if (type === 'sesame' || type === 'kaak') return this._addPickup(type, lane, z);
      return null;
    }""",
  """    _addPickup(type, lane, z) {
      const l = clamp(lane | 0, 0, MAX_LANE);
      const cat = (type === 'sesame' || type === 'kaak') ? type : (CHEESE_TYPES[type] ? 'cheese' : 'sesame');
      const e = {
        id: this.nextId++, cat: cat, type: type, x: LANES[l], z: z,
        w: 0.5, h: 0.5, d: 0.5, kind: 'pickup', bottom: 0, lane: l,
        dead: false, collected: false, ph: this.rng() * 6.28,
      };
      this.entities.push(e);
      return e;
    }
    // API للاختبار
    spawnEntity(type, lane, z) {
      if (OBSTACLES[type]) return this._addObstacle(type, lane, z);
      if (type === 'sesame' || type === 'kaak' || CHEESE_TYPES[type]) return this._addPickup(type, lane, z);
      return null;
    }
    _coinType(r) {
      if (r() < 0.45) return 'sesame';
      return CHEESES[(r() * CHEESES.length) | 0];
    }"""),
 ("""        if (type === 'barrier' || type === 'chair') {
          // قوس سمسم فوق العائق
          if (r() < 0.75) {
            for (let i = -2; i <= 2; i++) this._addPickup('sesame', lane, z0 - i * 2.1);
          }
        } else if (r() < 0.4) {
          // سمسم بمسار تاني
          const other = (lane + 1 + ((r() * 2) | 0)) % 3;
          for (let i = 0; i < 5; i++) this._addPickup('sesame', other, z0 - 2 - i * 2.2);
        }
      } else if (pattern === 'double') {
        const free = (r() * 3) | 0;
        for (let l = 0; l < 3; l++) {
          if (l === free) continue;
          this._addObstacle(pick(tallTypes), l, z0);
        }
        for (let i = 0; i < 5; i++) this._addPickup('sesame', free, z0 - 4 - i * 2.2);
      } else if (pattern === 'wall') {
        this._addObstacle('wall', 1, z0);
        const lane = (r() * 3) | 0;
        for (let i = -2; i <= 2; i++) this._addPickup('sesame', lane, z0 - i * 2.0);
      } else if (pattern === 'bar') {
        this._addObstacle('bar', 1, z0);
        const lane = (r() * 3) | 0;
        for (let i = -1; i <= 3; i++) this._addPickup('sesame', lane, z0 - 2 - i * 1.9);
      } else if (pattern === 'coins') {
        const lane = (r() * 3) | 0;
        const n = 6 + ((r() * 3) | 0);
        for (let i = 0; i < n; i++) this._addPickup('sesame', lane, z0 - i * 2.2);
      }""",
  """        if (type === 'barrier' || type === 'chair') {
          // قوس سمسم/جبنة فوق العائق
          if (r() < 0.75) {
            const ct = this._coinType(r);
            for (let i = -2; i <= 2; i++) this._addPickup(ct, lane, z0 - i * 2.1);
          }
        } else if (r() < 0.4) {
          // سمسم/جبنة بمسار تاني
          const other = (lane + 1 + ((r() * 2) | 0)) % 3;
          const ct = this._coinType(r);
          for (let i = 0; i < 5; i++) this._addPickup(ct, other, z0 - 2 - i * 2.2);
        }
      } else if (pattern === 'double') {
        const free = (r() * 3) | 0;
        for (let l = 0; l < 3; l++) {
          if (l === free) continue;
          this._addObstacle(pick(tallTypes), l, z0);
        }
        const ct = this._coinType(r);
        for (let i = 0; i < 5; i++) this._addPickup(ct, free, z0 - 4 - i * 2.2);
      } else if (pattern === 'wall') {
        this._addObstacle('wall', 1, z0);
        const lane = (r() * 3) | 0;
        const ct = this._coinType(r);
        for (let i = -2; i <= 2; i++) this._addPickup(ct, lane, z0 - i * 2.0);
      } else if (pattern === 'bar') {
        this._addObstacle('bar', 1, z0);
        const lane = (r() * 3) | 0;
        const ct = this._coinType(r);
        for (let i = -1; i <= 3; i++) this._addPickup(ct, lane, z0 - 2 - i * 1.9);
      } else if (pattern === 'coins') {
        const lane = (r() * 3) | 0;
        const n = 6 + ((r() * 3) | 0);
        const ct = this._coinType(r);
        for (let i = 0; i < n; i++) this._addPickup(ct, lane, z0 - i * 2.2);
      }"""),
 ("""      } else if (e.cat === 'kaak') {
        e.collected = true;
        this.save.sesame += CFG.kaakSesame;""",
  """      } else if (e.cat === 'cheese') {
        e.collected = true;
        this.save.sesame += CFG.cheeseSesame;
        this.runSesame += CFG.cheeseSesame;
        this.runCheese++;
        this.score += CFG.cheeseScore * this.mult;
        this.emit({ type: 'cheese', kind: e.type, x: e.x, z: e.z });
      } else if (e.cat === 'kaak') {
        e.collected = true;
        this.save.sesame += CFG.kaakSesame;"""),
 ("        if (e.cat === 'sesame' || e.cat === 'kaak') {\n          // مغناطيس",
  "        if (e.cat === 'sesame' || e.cat === 'cheese' || e.cat === 'kaak') {\n          // مغناطيس"),
 ("  const api = {\n    SAVE_KEY, LANES, CFG, OBSTACLES, UPGRADES, RunnerCore,",
  "  const api = {\n    SAVE_KEY, LANES, CFG, OBSTACLES, UPGRADES, CHEESE_TYPES, RunnerCore,"),
])

# ---------------- main.js
CHEESE_BUILDERS = '''const POOL_COUNT = { cart: 4, container: 3, palm: 4, barrier: 5, chair: 4, wall: 2, bar: 2, sesame: 70, kaak: 3, cheeseCube: 14, akkawi: 12, cheeseTri: 14 };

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
  const mat = new THREE.MeshStandardMaterial({ color: 0xfaf4e4, roughness: 0.38, metalness: 0.03, emissive: 0x2b2414, emissiveIntensity: 0.22 });
  const geo = roundedBoxGeo(0.36, 0.3, 0.36, 0.085, 4);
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
  const topSlice = new THREE.Mesh(roundedBoxGeo(0.3, 0.05, 0.3, 0.05, 3), new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.3, metalness: 0.02, emissive: 0x332c1a, emissiveIntensity: 0.2 }));
  topSlice.position.y = 0.19; topSlice.rotation.y = 0.35; g.add(topSlice);
  // رشة نعناع/زعتر أخضر صغيرة
  const herb = new THREE.MeshStandardMaterial({ color: 0x4f8a3c, roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), herb);
    h.position.set(Math.cos(i * 1.7) * 0.09, 0.24, Math.sin(i * 2.3) * 0.09);
    g.add(h);
  }
  return g;
}
function buildAkkawiMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf3d98c, roughness: 0.46, metalness: 0.02, emissive: 0x3a2e10, emissiveIntensity: 0.24 });
  const crust = new THREE.MeshStandardMaterial({ color: 0xe7c26a, roughness: 0.55 });
  // 3 شرائح متراكمة مائلة شوي
  const offs = [[0, 0, 0, 0.08], [0.05, 0.075, 0.03, -0.11], [-0.04, 0.15, -0.03, 0.05]];
  for (let i = 0; i < offs.length; i++) {
    const [ox, oy, oz, ry] = offs[i];
    const slice = new THREE.Mesh(roundedBoxGeo(0.44, 0.062, 0.44, 0.055, 3), i === 1 ? crust : mat);
    slice.position.set(ox, oy, oz); slice.rotation.y = ry; slice.rotation.x = i === 2 ? 0.08 : 0;
    slice.castShadow = true; g.add(slice);
  }
  // ثقوب عشقوان صغيرة على الوجه
  const holeMat = new THREE.MeshStandardMaterial({ color: 0xd9b25a, roughness: 0.7 });
  for (const [hx, hz] of [[0.1, 0.08], [-0.09, 0.12], [0.03, -0.1], [-0.12, -0.05]]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.02, 8), holeMat);
    h.position.set(hx, 0.185, hz); g.add(h);
  }
  return g;
}
function buildCheeseTriMesh() {
  const g = new THREE.Group();
  // مثلث بزوايا مدوّرة (Extrude) — جبنة مثلثة متل البيكون
  const R = 0.27;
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
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 3, curveSegments: 6 });
  geo.translate(0, 0, -0.1);
  geo.rotateX(-Math.PI / 2);
  const cheese = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf8e7b4, roughness: 0.4, metalness: 0.02, emissive: 0x342a12, emissiveIntensity: 0.22 }));
  cheese.castShadow = true; g.add(cheese);
  // غلاف فويل أزرق على الزاوية العريضة (بلا أي كتابة/لوجو)
  const foil = new THREE.Mesh(roundedBoxGeo(0.3, 0.115, 0.19, 0.045, 3), new THREE.MeshStandardMaterial({ color: 0x1f66b0, roughness: 0.32, metalness: 0.55, emissive: 0x061a33, emissiveIntensity: 0.3 }));
  foil.position.set(0, 0.08, 0.1); g.add(foil);
  const foilRim = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 14), new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.3, metalness: 0.7 }));
  foilRim.rotation.x = Math.PI / 2; foilRim.position.set(0.12, 0.145, 0.1); g.add(foilRim);
  return g;
}
'''

patch('kaak-runner/js/main.js', [
 ("const HERO = { baseY: 0.56, scale: 6.3, radius: 0.5 };", "const HERO = { baseY: 0.5, scale: 7.2, radius: 0.55 };"),
 ("camera.position.set(0, 3.05, 6.7);\ncamera.lookAt(0, 1.12, -9);", "camera.position.set(0, 2.75, 6.0);\ncamera.lookAt(0, 1.0, -9);"),
 ("  camera.position.y = lerp(camera.position.y, 3.05 + shakeY + (core.mode === 'menu' ? 0.25 : 0), Math.min(1, dt * 4));\n  camera.position.z = 6.7;\n  camera.lookAt(core.x * 0.28 + shakeX, 1.15, -9);",
  "  camera.position.y = lerp(camera.position.y, 2.75 + shakeY + (core.mode === 'menu' ? 0.25 : 0), Math.min(1, dt * 4));\n  camera.position.z = 6.0;\n  camera.lookAt(core.x * 0.28 + shakeX, 1.0, -9);"),
 ("  // warm rim glow under hero\n  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xffb066, transparent: true, opacity: 0.35, depthWrite: false }));\n  glow.position.set(0, -0.22, 0); glow.scale.set(2.3, 1.35, 1);\n  heroRoot.add(glow);\n}",
  "}"),
 ("  if (core.slideT > 0) { targetY = 0.34 + core.y; targetSY = 0.5; }", "  if (core.slideT > 0) { targetY = 0.3 + core.y; targetSY = 0.5; }"),
 ("    model = buildFallbackKaak();\n    model.scale.setScalar(4.5);", "    model = buildFallbackKaak();\n    model.scale.setScalar(6.8);"),
 ("const POOL_COUNT = { cart: 4, container: 3, palm: 4, barrier: 5, chair: 4, wall: 2, bar: 2, sesame: 80, kaak: 3 };\n",
  CHEESE_BUILDERS),
 ("function buildPools() {\n  for (const type of Object.keys(OB_BUILDERS)) {",
  "const PICKUP_BUILDERS = { cheeseCube: buildCheeseCubeMesh, akkawi: buildAkkawiMesh, cheeseTri: buildCheeseTriMesh };\nfunction buildPools() {\n  for (const type of Object.keys(OB_BUILDERS)) {"),
 ("  // sesame\n  const sesGeo = new THREE.SphereGeometry(0.125, 10, 8);",
  "  // cheese pickups\n  for (const type of Object.keys(PICKUP_BUILDERS)) {\n    const arr = [];\n    for (let i = 0; i < POOL_COUNT[type]; i++) {\n      const m = PICKUP_BUILDERS[type]();\n      m.visible = false;\n      scene.add(m);\n      arr.push(m);\n    }\n    pools[type] = arr;\n  }\n  // sesame\n  const sesGeo = new THREE.SphereGeometry(0.14, 10, 8);"),
 ("if (TPL.kaak) { k = TPL.kaak.clone(true); k.scale.setScalar(3.6); const s = TPL.kaak.userData.size; k.position.y = -(s.y * 3.6) / 2; }\n    else { k = buildFallbackKaak(); k.scale.setScalar(3.4); }",
  "if (TPL.kaak) { k = TPL.kaak.clone(true); k.scale.setScalar(4.2); const s = TPL.kaak.userData.size; k.position.y = -(s.y * 4.2) / 2; }\n    else { k = buildFallbackKaak(); k.scale.setScalar(3.8); }"),
 ("    kaak() { tone(660, 0.1, 'triangle', 0.11); tone(880, 0.1, 'triangle', 0.1, 0.08); tone(1320, 0.16, 'triangle', 0.1, 0.16); },",
  "    kaak() { tone(660, 0.1, 'triangle', 0.11); tone(880, 0.1, 'triangle', 0.1, 0.08); tone(1320, 0.16, 'triangle', 0.1, 0.16); },\n    cheese() { tone(760, 0.06, 'triangle', 0.08); tone(1180, 0.09, 'sine', 0.06, 0.045); },"),
 ("      case 'sesame': SFX.coin(); spawnParticles(ev.x, 0.9, ev.z, 4, 0xffd15a, 1.4, 1.6, 0.5); break;",
  "      case 'sesame': SFX.coin(); spawnParticles(ev.x, 0.9, ev.z, 4, 0xffd15a, 1.4, 1.6, 0.5); break;\n      case 'cheese': SFX.cheese(); spawnParticles(ev.x, 0.9, ev.z, 3, 0xfff0c8, 1.1, 1.3, 0.45); break;"),
 ("""    if (e.cat === 'sesame') {
      m.position.set(e.x, 0.88 + Math.sin(simTime * 3.2 + (e.ph || 0)) * 0.14, e.z);
      m.rotation.y = simTime * 2.6 + (e.ph || 0);
      m.rotation.z = Math.sin(simTime * 1.7 + (e.ph || 0)) * 0.3;
    } else if (e.cat === 'kaak') {""",
  """    if (e.cat === 'sesame') {
      m.position.set(e.x, 0.88 + Math.sin(simTime * 3.2 + (e.ph || 0)) * 0.14, e.z);
      m.rotation.y = simTime * 2.6 + (e.ph || 0);
      m.rotation.z = Math.sin(simTime * 1.7 + (e.ph || 0)) * 0.3;
    } else if (e.cat === 'cheese') {
      m.position.set(e.x, 0.72 + Math.sin(simTime * 2.8 + (e.ph || 0)) * 0.13, e.z);
      m.rotation.y = simTime * 1.9 + (e.ph || 0);
      m.rotation.z = Math.sin(simTime * 1.5 + (e.ph || 0)) * 0.18;
    } else if (e.cat === 'kaak') {"""),
 ("      if (e.type === 'sesame' || e.type === 'kaak') {\n        // reset rotation\n        mesh.rotation.set(0, 0, 0);\n      }",
  "      if (e.cat === 'sesame' || e.cat === 'cheese' || e.cat === 'kaak') {\n        // reset rotation\n        mesh.rotation.set(0, 0, 0);\n      }"),
 ("    runSesame: core.runSesame, runKaak: core.runKaak, hearts: core.hearts, shield: core.shield,",
  "    runSesame: core.runSesame, runKaak: core.runKaak, runCheese: core.runCheese, hearts: core.hearts, shield: core.shield,"),
])

# ---------------- tools/logic.test.mjs
patch('kaak-runner/tools/logic.test.mjs', [
 ("// 18) ما في NaN",
  """// 19) جمع الجبنة (مكعب جبنة بيضا / شرائح عشقوان / مثلثات جبنة)
{
  const c = new RunnerCore({ seed: 19 }); c.startRun();
  c.spawnTimer = 99;
  const s0 = c.save.sesame;
  for (const t of ['cheeseCube', 'akkawi', 'cheeseTri']) {
    c.entities.length = 0;
    const e = c.spawnEntity(t, 1, -5);
    check('cheese_spawn_' + t, !!e && e.cat === 'cheese' && e.type === t, e && { cat: e.cat, type: e.type });
    step(c, 0.6);
  }
  check('cheese_collect_all_three', c.runCheese === 3 && c.save.sesame === s0 + 6, { n: c.runCheese, s: c.save.sesame });
  // spawnRow بيخلط جبنة مع سمسم
  let cheeseFromRows = 0, sesameFromRows = 0;
  for (let seed = 300; seed < 312; seed++) {
    const c2 = new RunnerCore({ seed });
    c2.startRun();
    step(c2, 25, true);
    cheeseFromRows += c2.runCheese;
    sesameFromRows += c2.runSesame;
  }
  check('rows_spawn_cheese', cheeseFromRows >= 20, { cheeseFromRows, sesameFromRows });
}

// 18) ما في NaN"""),
])

# ---------------- tools/test.mjs
patch('kaak-runner/tools/test.mjs', [
 ("""  r = await adv(page, 0.4, false);
  check('collect_kaak', r.runKaak === 1 && r.runSesame >= 11, { kaak: r.runKaak, sesame: r.runSesame });""",
  """  r = await adv(page, 0.4, false);
  check('collect_kaak', r.runKaak === 1 && r.runSesame >= 11, { kaak: r.runKaak, sesame: r.runSesame });
  // جمع الجبنة: مكعب جبنة بيضا + شرائح عشقوان + مثلث جبنة
  await page.evaluate(() => {
    const a = window.__kaakRunner;
    a.start();
    a.spawn('cheeseCube', 1, -5);
    a.spawn('akkawi', 1, -8);
    a.spawn('cheeseTri', 1, -11);
  });
  r = await adv(page, 0.95, false);
  check('collect_cheese_three_kinds', r.runCheese === 3 && r.runSesame === 6, { cheese: r.runCheese, sesame: r.runSesame });"""),
 ("""  await page.evaluate(() => {
    const a = window.__kaakRunner;
    a.start();
    a.spawn('cart', 1, -11);
    a.spawn('barrier', 0, -9);
    a.spawn('container', 2, -24);
    a.spawn('palm', 0, -32);
    for (let i = 0; i < 5; i++) a.spawn('sesame', 1, -16 - i * 2);
    a.spawn('kaak', 2, -14);
  });""",
  """  await page.evaluate(() => {
    const a = window.__kaakRunner;
    a.start();
    a.spawn('cart', 1, -11);
    a.spawn('barrier', 0, -9);
    a.spawn('container', 2, -24);
    a.spawn('palm', 0, -32);
    a.spawn('cheeseCube', 0, -13);
    a.spawn('akkawi', 2, -13);
    a.spawn('cheeseTri', 2, -16.5);
    a.spawn('kaak', 2, -19);
    a.spawn('sesame', 1, -15);
    a.spawn('sesame', 1, -17.2);
  });"""),
 ("  check('run60_collected', s60.runSesame >= 40, s60.runSesame);",
  "  check('run60_collected', s60.runSesame >= 40, s60.runSesame);\n  check('run60_cheese_collected', s60.runCheese >= 5, s60.runCheese);"),
])

# ---------------- README
patch('kaak-runner/README.md', [
 ("- جمع: سمسم (عملة) + كعكة نادرة (+10 سمسم، +نقطة، وترجّع قلب إذا ناقص).",
  "- جمع: سمسم (عملة +1) + مكعب جبنة بيضا وشرائح عشقوان ومثلث جبنة مثل البيكون (كل واحد +2، تتجمع متل العملات) + كعكة نادرة (+10 سمسم، +نقطة، وترجّع قلب إذا ناقص)."),
])
print('patch done')
