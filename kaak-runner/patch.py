#!/usr/bin/env python3
# kaak-runner patch v4: رجّع شكل الكعكة الأصلي — تكبير موحّد uniform، وجه الكعكة عمودي على نظر الكاميرا
# (دوران 90° ناقص ميل نظر الكاميرا)، وقفة ثابتة بلا لفّ جانبي، والكعكة الجامَعة بترجع مسطّحة مثل المجسم الأصلي
import sys

def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for a, b in pairs:
        if a not in s:
            print('MISSING in', path, ':', a[:100].replace('\n', '\\n'))
            sys.exit(1)
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8').write(s)
    print('patched', path, len(s.encode('utf-8')))

# ---------------- main.js
patch('kaak-runner/js/main.js', [
 ("const HERO = { baseY: 1.02, scale: 11.5, radius: 0.9 };",
  "// faceTilt: زاوية نظر الكاميرا للبطل (~١٥°) — بتميل الكعكة لورا قد ما لازم حتى يكون وجهها عمودي تماماً على نظر الكاميرا\nconst HERO = { baseY: 1.04, scale: 11.5, radius: 0.9, faceTilt: Math.atan2(2.35 - 1.04, 4.9) };"),
 ("""  let model;
  if (TPL.kaak) {
    model = TPL.kaak.clone(true);
    model.scale.setScalar(HERO.scale);
    // وقوف عمودي: الكعكة واقفة على حرفها ووجهها للكاميرا (المستوى XY) بدل ما تكون ممدودة عالأرض
    model.rotation.x = Math.PI / 2;
    const s = TPL.kaak.userData.size;
    model.position.set(0, 0, -(s.y * HERO.scale) / 2);
  } else {
    model = buildFallbackKaak();
    model.scale.setScalar(12.0);
  }
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  heroSpin.add(model);
  heroModel = model;""",
  """  let model;
  if (TPL.kaak) {
    model = TPL.kaak.clone(true);
    // تكبير موحّد (uniform) على المحاور الثلاثة — نفس نسبة المجسم الأصلي بلا أي تشويه
    model.scale.setScalar(HERO.scale);
    const s = TPL.kaak.userData.size;
    // توسيط سماكة الرغيف على المحور (المجسم الأصلي قاعدته بـy=0) حتى يدور على مركزه
    model.position.set(0, -(s.y * HERO.scale) / 2, 0);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    // وقوف صحيح: دوران 90° حول X يخلّي وجه الكعكة (الوجه اللي بصورة الكعك) للكاميرا،
    // وناقص زاوية نظر الكاميرا يخلّي الوجه عمودي تماماً على نظر الكاميرا متل المجسم الأصلي
    const stand = new THREE.Group();
    stand.add(model);
    stand.rotation.x = Math.PI / 2 - HERO.faceTilt;
    heroSpin.add(stand);
    heroModel = model;
  } else {
    model = buildFallbackKaak();
    model.scale.setScalar(12.0);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    heroSpin.add(model);
    heroModel = model;
  }"""),
 ("    if (TPL.kaak) { k = TPL.kaak.clone(true); k.scale.setScalar(4.8); k.rotation.x = Math.PI / 2; const s = TPL.kaak.userData.size; k.position.z = -(s.y * 4.8) / 2; }",
  "    if (TPL.kaak) { k = TPL.kaak.clone(true); k.scale.setScalar(4.6); const s = TPL.kaak.userData.size; k.position.y = -(s.y * 4.6) / 2; } // الكعكة الجامَعة بنفس اتجاه المجسم الأصلي: رغيف مسطّح يدور مثل العملة"),
 ("  heroRoot.rotation.y = Math.sin(simTime * 2.1) * 0.1;",
  "  heroRoot.rotation.y = Math.sin(simTime * 2.1) * 0.035; // لفة خفيفة جداً — الوجه يضل للكاميرا"),
 ("    heroRoot.rotation.y = Math.sin(simTime * 0.9) * 0.4;",
  "    heroRoot.rotation.y = Math.sin(simTime * 0.9) * 0.12;"),
 ("    return { size: [+sz.x.toFixed(2), +sz.y.toFixed(2), +sz.z.toFixed(2)], screenH: +((maxY - minY) / 2).toFixed(3), screenW: +((maxX - minX) / 2).toFixed(3), cameraZ: +camera.position.z.toFixed(2), cameraY: +camera.position.y.toFixed(2), boxMinY: +b.min.y.toFixed(2), boxMaxY: +b.max.y.toFixed(2) };",
  """    const q = new THREE.Quaternion(); heroModel.getWorldQuaternion(q);
    const faceN = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize(); // وجه الكعكة = +Y بالمجسم الأصلي
    const ctr = b.getCenter(new THREE.Vector3());
    const toCam = camera.position.clone().sub(ctr).normalize();
    const sc = heroModel.scale;
    return { size: [+sz.x.toFixed(2), +sz.y.toFixed(2), +sz.z.toFixed(2)], screenH: +((maxY - minY) / 2).toFixed(3), screenW: +((maxX - minX) / 2).toFixed(3), cameraZ: +camera.position.z.toFixed(2), cameraY: +camera.position.y.toFixed(2), boxMinY: +b.min.y.toFixed(2), boxMaxY: +b.max.y.toFixed(2),
      faceDotCam: +faceN.dot(toCam).toFixed(3), uniformScale: Math.abs(sc.x - sc.y) < 1e-6 && Math.abs(sc.y - sc.z) < 1e-6, scale: +sc.x.toFixed(2), aspectW: +(sz.x / sz.y).toFixed(3) };"""),
])

# ---------------- test.mjs
patch('kaak-runner/tools/test.mjs', [
 ("  check('camera_close', !!hd && hd.cameraZ <= 5.2, hd && hd.cameraZ);",
  """  check('camera_close', !!hd && hd.cameraZ <= 5.2, hd && hd.cameraZ);
  check('hero_face_camera', !!hd && hd.faceDotCam >= 0.98, hd && hd.faceDotCam);
  check('hero_uniform_scale', !!hd && hd.uniformScale === true, hd && hd.scale);
  check('hero_original_ratio', !!hd && hd.aspectW >= 0.66 && hd.aspectW <= 0.80, hd && hd.aspectW);"""),
])

# ---------------- README
patch('kaak-runner/README.md', [
 ("- البطل: كعكة كبيرة واقفة عمودية ووجهها للكاميرا، والكاميرا أقرب عالشاشة.",
  "- البطل: الكعكة الأصلية (kaak.glb) بنفس نسبتها بلا تشويه — تكبير موحّد uniform، واقفة عمودية ووجهها (الوجه اللي بصورة الكعك) عمودي على نظر الكاميرا متل المجسم الأصلي، كبيرة وواضحة بالكادر."),
])
print('patch done')
