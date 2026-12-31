#!/usr/bin/env python3
# style-test3d fix 04: v4 look pass — smoke plume as a dense billowing column (not a chain of balls),
# brighter/larger burning ship + fill light, fire glow toned down, remove floating furled-sail pill,
# reframe shot 2 back-view boy, whiter face/shirt like the reference, smoother fringe, bolder brows, smaller teeth.
import os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app.js')
s = open(p, encoding='utf-8').read()

ok = 0
skip = []


def rep(old, new):
    global s, ok
    if old not in s:
        skip.append(old[:60].replace('\n', ' '))
        print('skip (not found):', old[:60].replace('\n', ' '))
        return
    s = s.replace(old, new, 1)
    ok += 1


# ---- character: whiter skin/shirt (closer to the reference mascot), smoother fringe, flatter top clumps
rep("    skin: std('#f9d3b0', 0.5),", "    skin: std('#f6ede0', 0.5),")
rep("    shirt: std('#f4efe2', 0.72),", "    shirt: std('#faf7f0', 0.72),")
rep("""  const fr1 = ball(hc, 0.17, M.hair, [-0.22, 0.425, 0.30], [1.15, 0.68, 0.85], 24); fr1.rotation.z = 0.35;
  const fr2 = ball(hc, 0.19, M.hair, [0.02, 0.465, 0.33], [1.1, 0.70, 0.9], 24); fr2.rotation.z = -0.2;
  const fr3 = ball(hc, 0.155, M.hair, [0.25, 0.41, 0.275], [1.0, 0.66, 0.85], 24); fr3.rotation.z = -0.45;""",
"""  const fr1 = ball(hc, 0.17, M.hair, [-0.21, 0.40, 0.285], [1.30, 0.52, 0.80], 24); fr1.rotation.z = 0.22;
  const fr2 = ball(hc, 0.19, M.hair, [0.02, 0.425, 0.315], [1.25, 0.50, 0.85], 24); fr2.rotation.z = -0.10;
  const fr3 = ball(hc, 0.155, M.hair, [0.25, 0.385, 0.27], [1.15, 0.50, 0.80], 24); fr3.rotation.z = -0.30;""")
rep("""  const t1 = ball(hc, 0.12, M.hair, [0.06, 0.535, 0.11], [1.3, 0.7, 1.0], 24); t1.rotation.z = -0.25;
  const t2 = ball(hc, 0.10, M.hair, [-0.16, 0.51, 0.05], [1.1, 0.75, 1.0], 24); t2.rotation.z = 0.25;""",
"""  const t1 = ball(hc, 0.13, M.hair, [0.05, 0.50, 0.12], [1.35, 0.5, 1.0], 24); t1.rotation.z = -0.25;
  const t2 = ball(hc, 0.11, M.hair, [-0.15, 0.485, 0.06], [1.2, 0.5, 1.0], 24); t2.rotation.z = 0.25;""")

# ---- bolder brows, slightly higher
rep("const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.15, 4, 10), M.black);",
    "const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.16, 4, 10), M.black);")
rep("bg.position.set(side * 0.172, 0.222, 0.445); hc.add(bg);",
    "bg.position.set(side * 0.172, 0.236, 0.452); hc.add(bg);")
rep("    bg.userData.baseY = 0.222;", "    bg.userData.baseY = 0.236;")

# ---- smaller, better seated teeth
rep("""  const teeth = new THREE.Mesh(new THREE.CapsuleGeometry(0.033, 0.23, 4, 12), M.teeth);
  teeth.rotation.z = Math.PI / 2; teeth.position.set(0, 0.028, 0.032); teeth.scale.set(1, 1, 0.65); mg.add(teeth);""",
"""  const teeth = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.16, 4, 12), M.teeth);
  teeth.rotation.z = Math.PI / 2; teeth.position.set(0, 0.014, 0.030); teeth.scale.set(1, 1, 0.6); mg.add(teeth);""")

# ---- boat: drop the boom + furled sail (the white capsule read as a floating pill in both shots)
rep("""  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 12), sideMat2);
  boom.rotation.z = Math.PI / 2 - 0.10; boom.position.set(-0.38, 2.62, -1.62); boom.castShadow = true; B.add(boom);
  const sailRoll = new THREE.Mesh(new THREE.CapsuleGeometry(0.10, 1.05, 6, 16), std('#e9dcc0', 0.9));
  sailRoll.rotation.z = Math.PI / 2 - 0.10; sailRoll.position.set(-0.38, 2.50, -1.62); sailRoll.castShadow = true; B.add(sailRoll);
""", "")

# ---- ship: lighter colors, slightly bigger/closer and tilted like the reference ferry
rep("  const hullM = std('#4a5262', 0.75), deckM = std('#c2b9a6', 0.85), cabM = std('#e8e2d4', 0.72), darkM = std('#2c313b', 0.6), redM = std('#c03c2d', 0.6), winM = std('#1a2028', 0.3);",
    "  const hullM = std('#6a7484', 0.75), deckM = std('#d8cfba', 0.85), cabM = std('#f5eedc', 0.72), darkM = std('#3a3f4a', 0.6), redM = std('#c03c2d', 0.6), winM = std('#25303c', 0.3);")
rep("const SHIP_POS = new THREE.Vector3(1.1, 0, -52);", "const SHIP_POS = new THREE.Vector3(1.1, 0, -50);")
rep("""ship.rotation.y = 0.30;
ship.scale.setScalar(1.0);""", """ship.rotation.y = 0.40;
ship.rotation.z = 0.055;
ship.scale.setScalar(1.10);""")

# ---- fire: bigger flames, deeper colors, calmer glow
rep("  const F = new THREE.Group(); F.position.set(0.4, 2.05, 1.2); F.scale.setScalar(1.5); S.add(F); S.userData.fire = F;",
    "  const F = new THREE.Group(); F.position.set(0.4, 2.05, 1.2); F.scale.setScalar(1.75); S.add(F); S.userData.fire = F;")
rep("""  const fMat1 = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
  const fMat2 = new THREE.MeshBasicMaterial({ color: 0xffc23e });
  const fMat3 = new THREE.MeshBasicMaterial({ color: 0xffe58a });""",
"""  const fMat1 = new THREE.MeshBasicMaterial({ color: 0xff5f14 });
  const fMat2 = new THREE.MeshBasicMaterial({ color: 0xffa024 });
  const fMat3 = new THREE.MeshBasicMaterial({ color: 0xffe066 });""")
rep("opacity: 0.85 }));\n  glow.position.set(0.0, 1.5, 0.6); glow.scale.set(10, 8.5, 1); F.add(glow);",
    "opacity: 0.5 }));\n  glow.position.set(0.0, 1.5, 0.6); glow.scale.set(7.5, 6.5, 1); F.add(glow);")

# ---- smoke: 46 darker puff, slower rise, vertical billowing column with wider swirl
rep("const smokeMats = [std('#6b5a52', 0.95, { emissive: new THREE.Color('#2a1c15'), emissiveIntensity: 0.55 }), std('#7d6a60', 0.95, { emissive: new THREE.Color('#31211a'), emissiveIntensity: 0.5 }), std('#574841', 0.95, { emissive: new THREE.Color('#221713'), emissiveIntensity: 0.6 })];",
    "const smokeMats = [std('#3c3c43', 0.95, { emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: 0.10 }), std('#4a4a51', 0.95, { emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: 0.08 }), std('#2f3036', 0.95, { emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: 0.12 })];")
rep("for (let i = 0; i < 32; i++) {", "for (let i = 0; i < 46; i++) {")
rep("""      const p = ((t * 0.115 + i / puffs.length) % 1 + 1) % 1;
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
      puff.scale.set(sc, sc * 0.92, sc);""",
"""      const p = ((t * 0.105 + i / puffs.length) % 1 + 1) % 1;
      const ang = i * 2.399;
      const seedA = rnd(i * 1.7 + 3), seedB = rnd(i * 2.3 + 7);
      const puff = puffs[i];
      const fade = smooth(0, 0.05, p) * (1 - smooth(0.84, 1.0, p));
      const spread = 1.4 + 6.5 * p;
      const sc = (0.75 + 7.4 * Math.pow(p, 0.85)) * fade;
      puff.position.set(
        FIRE_W.x - 7.5 * p * p + 0.6 * p + Math.cos(ang + p * 3.2 + seedA * 6.28) * spread,
        FIRE_W.y + 1.0 + 23 * Math.pow(p, 1.12) + seedB * 1.2,
        FIRE_W.z + 0.8 + Math.sin(ang + p * 2.6 + seedB * 6.28) * spread * 0.6 + p * 4.0
      );
      puff.scale.set(sc, sc * 0.95, sc);""")

# ---- shot 2 lighting: warm fill from the camera side so the ship reads like the cream ferry, not a silhouette
rep("""    hemiSky: col('#9aa8d0'), hemiGnd: col('#7a5546'), hemiI: 0.8,
    dirCol: col('#ff9c58'), dirI: 2.8, dirPos: [6.5, 4.0, -12],
    rimCol: col('#8fa2d8'), rimI: 0.9, rimPos: [-4, 3, 7],""",
"""    hemiSky: col('#aab4d8'), hemiGnd: col('#8a5f4c'), hemiI: 1.15,
    dirCol: col('#ff9c58'), dirI: 2.8, dirPos: [6.5, 4.0, -12],
    rimCol: col('#ffd2a6'), rimI: 1.7, rimPos: [1.5, 5, 10],""")

# ---- shot 2: back-view boy further into frame (was only the top of his head at the edge)
rep("else { boy.setPose('stand'); boy.root.position.set(1.24, 0, 0.22); boy.root.rotation.y = Math.PI + 0.16; }",
    "else { boy.setPose('stand'); boy.root.position.set(0.95, 0, 0.30); boy.root.rotation.y = Math.PI + 0.18; }")

open(p, 'w', encoding='utf-8').write(s)
print('fix_04 applied:', ok, 'edits,', len(skip), 'skipped')
