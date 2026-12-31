#!/usr/bin/env python3
# style-test3d fix 03: v3 look pass (clouds, hair/brows/mouth, shot1/shot2 framing, smoke & fire, ship)
import os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app.js')
s = open(p, encoding='utf-8').read()


def rep(old, new):
    global s
    if old not in s:
        print('skip (not found):', old[:50].replace('\n', ' '))
        return
    s = s.replace(old, new, 1)


rep("""  x.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 16; i++) {
    const r1 = rnd(i * 5.3 + 1), r2 = rnd(i * 9.7 + 2), r3 = rnd(i * 3.1 + 3);
    const cx = 34 + r1 * 188, cy = 54 + (r2 - 0.5) * 30, rr = 26 + r3 * 30;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.55, 'rgba(255,255,255,0.62)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill();
  }""",
"""  x.clearRect(0, 0, 256, 128);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 16; i++) {
      const r1 = rnd(i * 5.3 + 1), r2 = rnd(i * 9.7 + 2), r3 = rnd(i * 3.1 + 3);
      const cx = 34 + r1 * 188, cy = 50 + (r2 - 0.5) * 28 + pass * 10, rr = 26 + r3 * 30;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
      if (pass === 0) { g.addColorStop(0, 'rgba(150,180,205,0.85)'); g.addColorStop(0.6, 'rgba(160,190,212,0.5)'); g.addColorStop(1, 'rgba(160,190,212,0)'); }
      else { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill();
    }
  }""")

rep("""const cloudDefs = [
  [-80, 20, -170, 64, 22], [-26, 13, -156, 50, 17], [26, 17, -162, 68, 23], [78, 22, -172, 58, 20],
  [-52, 9, -140, 42, 14], [8, 8, -142, 46, 15], [54, 10, -146, 44, 14], [-104, 16, -176, 54, 18]
];""",
"""const cloudDefs = [
  [-78, 26, -160, 66, 23], [-24, 17, -150, 52, 18], [28, 22, -156, 70, 24], [78, 27, -164, 60, 21],
  [-50, 12, -136, 44, 15], [8, 11, -138, 48, 16], [54, 13, -142, 46, 15], [-104, 22, -168, 56, 19]
];""")

rep("  const t1 = ball(hc, 0.165, M.hair, [0.07, 0.565, 0.09], [1.15, 0.85, 1.0], 24); t1.rotation.z = -0.3;\n  const t2 = ball(hc, 0.13, M.hair, [-0.14, 0.54, 0.03], [1.05, 0.9, 1.0], 24); t2.rotation.z = 0.3;",
    "  const t1 = ball(hc, 0.12, M.hair, [0.06, 0.535, 0.11], [1.3, 0.7, 1.0], 24); t1.rotation.z = -0.25;\n  const t2 = ball(hc, 0.10, M.hair, [-0.16, 0.51, 0.05], [1.1, 0.75, 1.0], 24); t2.rotation.z = 0.25;")
rep("    brow.rotation.z = Math.PI / 2 + side * 0.10;", "    brow.rotation.z = Math.PI / 2 - side * 0.12;")
rep("  const mg = new THREE.Group(); mg.position.set(0, -0.175, 0.43); hc.add(mg); C.mouth = mg;\n  ball(mg, 0.11, M.mouth, [0, 0, 0], [1.32, 0.62, 0.42], 26);\n  const teeth = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.215, 4, 12), M.teeth);",
    "  const mg = new THREE.Group(); mg.position.set(0, -0.18, 0.43); hc.add(mg); C.mouth = mg;\n  ball(mg, 0.11, M.mouth, [0, 0, 0], [1.42, 0.66, 0.42], 26);\n  const teeth = new THREE.Mesh(new THREE.CapsuleGeometry(0.033, 0.23, 4, 12), M.teeth);")

rep("    skyTop: col('#2f6fba'), skyMid: col('#7fb9e1'), skyHor: col('#dceef4'),\n    seaDeep: col('#0c4a66'), seaMid: col('#1e9bbd'), seaHor: col('#8ed2de'), foam: col('#ffffff'),",
    "    skyTop: col('#2f6fba'), skyMid: col('#69a8dc'), skyHor: col('#cfe6f2'),\n    seaDeep: col('#0c4a66'), seaMid: col('#1d97b8'), seaHor: col('#7fcbdb'), foam: col('#ffffff'),")
rep("    seaDeep: col('#1b3048'), seaMid: col('#3d5a74'), seaHor: col('#f2a273'), foam: col('#ffdcc0'),",
    "    seaDeep: col('#162a42'), seaMid: col('#35516c'), seaHor: col('#f0a070'), foam: col('#ffdcc0'),")

rep("""    camera.position.set(lerp(-0.22, 0.10, k), lerp(2.38, 2.27, k), lerp(5.30, 5.00, k));
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 1.44, 0);""",
"""    camera.position.set(lerp(-0.22, 0.10, k), lerp(2.36, 2.25, k), lerp(5.30, 5.02, k));
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 1.50, 0);""")

rep("""    camera.position.set(lerp(0.34, 0.12, k), lerp(2.34, 2.26, k), lerp(5.05, 4.62, k));
    camera.up.set(0, 1, 0);
    camera.lookAt(lerp(0.95, 0.85, k), lerp(4.65, 4.95, k), -40);
    camera.rotateZ(lerp(0.05, 0.036, k));""",
"""    camera.position.set(lerp(0.52, 0.30, k), lerp(2.32, 2.24, k), lerp(5.55, 5.18, k));
    camera.up.set(0, 1, 0);
    camera.lookAt(lerp(0.45, 0.40, k), lerp(4.30, 4.58, k), -40);
    camera.rotateZ(lerp(0.05, 0.036, k));""")
rep("    else { boy.setPose('stand'); boy.root.position.set(0.78, 0, 0.50); boy.root.rotation.y = Math.PI + 0.12; }",
    "    else { boy.setPose('stand'); boy.root.position.set(1.24, 0, 0.22); boy.root.rotation.y = Math.PI + 0.16; }")

rep("const SHIP_POS = new THREE.Vector3(1.6, 0, -60);", "const SHIP_POS = new THREE.Vector3(1.1, 0, -52);")
rep("ship.rotation.y = -0.10;\nship.scale.setScalar(0.95);", "ship.rotation.y = 0.30;\nship.scale.setScalar(1.0);")
rep("  const hullM = std('#39414f', 0.75), deckM = std('#b6ad9c', 0.85), cabM = std('#ddd6c6', 0.72), darkM = std('#22262e', 0.6), redM = std('#b8382a', 0.6), winM = std('#1a2028', 0.3);",
    "  const hullM = std('#4a5262', 0.75), deckM = std('#c2b9a6', 0.85), cabM = std('#e8e2d4', 0.72), darkM = std('#2c313b', 0.6), redM = std('#c03c2d', 0.6), winM = std('#1a2028', 0.3);")
rep("  const F = new THREE.Group(); F.position.set(0.4, 2.05, 1.2); S.add(F); S.userData.fire = F;",
    "  const F = new THREE.Group(); F.position.set(0.4, 2.05, 1.2); F.scale.setScalar(1.5); S.add(F); S.userData.fire = F;")
rep("  glow.position.set(0.0, 1.6, 0.6); glow.scale.set(13, 11, 1); F.add(glow);",
    "  glow.position.set(0.0, 1.5, 0.6); glow.scale.set(10, 8.5, 1); F.add(glow);")

rep("const smokeMats = [std('#4d403c', 1.0), std('#5f4f48', 1.0), std('#3c322f', 1.0)];",
    "const smokeMats = [std('#6b5a52', 0.95, { emissive: new THREE.Color('#2a1c15'), emissiveIntensity: 0.55 }), std('#7d6a60', 0.95, { emissive: new THREE.Color('#31211a'), emissiveIntensity: 0.5 }), std('#574841', 0.95, { emissive: new THREE.Color('#221713'), emissiveIntensity: 0.6 })];")
rep("for (let i = 0; i < 26; i++) {", "for (let i = 0; i < 32; i++) {")
rep("const FIRE_W = new THREE.Vector3(SHIP_POS.x + 0.4, 4.4, SHIP_POS.z + 1.7);", "const FIRE_W = new THREE.Vector3(SHIP_POS.x + 0.4, 4.6, SHIP_POS.z + 1.9);")
rep("""    fireLight.intensity = 700 + 170 * Math.sin(t * 15.0) + 110 * Math.sin(t * 8.6 + 1.2);
    for (let i = 0; i < puffs.length; i++) {
      const p = ((t * 0.125 + i / puffs.length) % 1 + 1) % 1;
      const ang = i * 2.399;
      const puff = puffs[i];
      const fade = smooth(0, 0.07, p) * (1 - smooth(0.72, 1.0, p));
      const sc = (0.7 + 8.2 * Math.pow(p, 0.9)) * fade;
      puff.position.set(
        FIRE_W.x - 11 * p * p + 1.2 * p + 0.8 * Math.sin(ang + p * 4.0),
        FIRE_W.y + 0.6 + 26 * Math.pow(p, 1.12),
        FIRE_W.z + 1.4 + 1.8 * Math.cos(ang + p * 3.0) + p * 4.0
      );
      puff.scale.set(sc, sc * 0.92, sc);
      puff.visible = sc > 0.02;
    }""",
"""    fireLight.intensity = 950 + 220 * Math.sin(t * 15.0) + 140 * Math.sin(t * 8.6 + 1.2);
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
    }""")

open(p, 'w', encoding='utf-8').write(s)
print('fix_03 applied, bytes=', len(s))
