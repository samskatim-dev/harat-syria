#!/usr/bin/env python3
# style-test3d fix 05: smoke charcoal instead of brown (less orange fire light + neutral puffs),
# toothy grin reads properly, shot 2 back-view boy nudged right/further back.
import os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app.js')
s = open(p, encoding='utf-8').read()
ok = 0


def rep(old, new):
    global s, ok
    if old not in s:
        print('skip (not found):', old[:60].replace('\n', ' '))
        return
    s = s.replace(old, new, 1)
    ok += 1


rep("const smokeMats = [std('#3c3c43', 0.95, { emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: 0.10 }), std('#4a4a51', 0.95, { emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: 0.08 }), std('#2f3036', 0.95, { emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: 0.12 })];",
    "const smokeMats = [std('#33343b', 0.95, { emissive: new THREE.Color('#3a2a22'), emissiveIntensity: 0.18 }), std('#404149', 0.95, { emissive: new THREE.Color('#33251f'), emissiveIntensity: 0.16 }), std('#282930', 0.95, { emissive: new THREE.Color('#3d2c24'), emissiveIntensity: 0.2 })];")
rep("fireLight.intensity = 950 + 220 * Math.sin(t * 15.0) + 140 * Math.sin(t * 8.6 + 1.2);",
    "fireLight.intensity = 420 + 110 * Math.sin(t * 15.0) + 70 * Math.sin(t * 8.6 + 1.2);")
rep("  ball(mg, 0.11, M.mouth, [0, 0, 0], [1.42, 0.66, 0.42], 26);",
    "  ball(mg, 0.11, M.mouth, [0, 0, 0], [1.34, 0.80, 0.42], 26);")
rep("  const teeth = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.16, 4, 12), M.teeth);\n  teeth.rotation.z = Math.PI / 2; teeth.position.set(0, 0.014, 0.030); teeth.scale.set(1, 1, 0.6); mg.add(teeth);",
    "  const teeth = new THREE.Mesh(new THREE.CapsuleGeometry(0.031, 0.19, 4, 12), M.teeth);\n  teeth.rotation.z = Math.PI / 2; teeth.position.set(0, 0.0, 0.034); teeth.scale.set(1, 1, 0.6); mg.add(teeth);")
rep("else { boy.setPose('stand'); boy.root.position.set(0.95, 0, 0.30); boy.root.rotation.y = Math.PI + 0.18; }",
    "else { boy.setPose('stand'); boy.root.position.set(1.03, 0, 0.42); boy.root.rotation.y = Math.PI + 0.20; }")

open(p, 'w', encoding='utf-8').write(s)
print('fix_05 applied:', ok, 'edits')
