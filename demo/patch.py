# -*- coding: utf-8 -*-
import io, os
ROOT = os.environ.get('PATCH_ROOT', os.getcwd())
IDX = os.path.join(ROOT, 'demo', 'index.html')
TST = os.path.join(ROOT, 'demo', 'tools', 'demo_test.mjs')
README = os.path.join(ROOT, 'demo', 'README.md')

def rd(p):
    with io.open(p, encoding='utf-8') as f: return f.read()
def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f: f.write(s)
def rep(s, old, new, count=1):
    assert old in s, 'NOT FOUND: ' + old[:90]
    return s.replace(old, new, count)

s = rd(IDX)
old_ok = """  res.ok = Object.keys(res.anims).length === 3 && Object.values(res.anims).every(a =>
    a.palmLToHandguardMax < res.thresholds.palmLGuardMax &&
    a.palmRToGripMax < res.thresholds.palmRGripMax &&
    a.gunPosDrift < res.thresholds.gunPosDriftMax &&
    a.gunRotDriftDeg < res.thresholds.gunRotDriftDegMax);"""
new_ok = """  {
    const fails = [];
    const an = Object.keys(res.anims);
    if (an.length !== 3) fails.push('anims=' + an.join(','));
    for (const n of an) {
      const a = res.anims[n];
      if (!(a.palmLToHandguardMax < res.thresholds.palmLGuardMax)) fails.push(n + ':palmL=' + a.palmLToHandguardMax);
      if (!(a.palmRToGripMax < res.thresholds.palmRGripMax)) fails.push(n + ':palmR=' + a.palmRToGripMax);
      if (!(a.gunPosDrift < res.thresholds.gunPosDriftMax)) fails.push(n + ':gunPos=' + a.gunPosDrift);
      if (!(a.gunRotDriftDeg < res.thresholds.gunRotDriftDegMax)) fails.push(n + ':gunRot=' + a.gunRotDriftDeg);
    }
    res.fails = fails;
    res.ok = fails.length === 0;
  }"""
s = rep(s, old_ok, new_ok)
wr(IDX, s)

t = rd(TST)
old_w = "fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));"
new_w = """fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
try {
  const summ = {
    when: report.when, checks: report.checks,
    rig: rc.anims ? Object.fromEntries(Object.entries(rc.anims).map(([k, v]) => [k, { palmL: v.palmLToHandguardMax, palmR: v.palmRToGripMax, drift: v.gunPosDrift, rot: v.gunRotDriftDeg }])) : null,
    rig_fails: rc.fails || null,
    calls: m.calls, tris: m.rendererTris,
    fps: { low: (report.settings.low || {}).fpsAvg, medium: (report.settings.medium || {}).fpsAvg, high: (report.settings.high || {}).fpsAvg },
    manifest: report.manifest ? { total_mb: report.manifest.total_mb, ok: report.manifest.ok, assets: (report.manifest.assets || []).map(a => [a.id, a.mb]) } : null,
    shots: report.shots.map(x => x.name)
  };
  fs.writeFileSync(path.join(ROOT, 'demo', 'test_summary.json'), JSON.stringify(summ, null, 1));
} catch (e) { console.log('summary fail', e.message); }"""
t = rep(t, old_w, new_w)
wr(TST, t)

rd_new = """# المشهد التجريبي — «حارات سوريا»

مشهد صغير مستقل (ملف واحد + 5 مجسمات GLB) للتأكد من خط أنابيب المجسمات وربط السلاح بالجندي قبل ربطها باللعبة الكاملة.

- الرابط: https://samskatim-dev.github.io/harat-syria/demo/
- المحتوى: أرض + شارع، جندي صحراوي (Desert Soldier) مرتبط العظام مة أنيميشن Idle/Walk/Run وبـيده AK-47 (مئتبت على الشخصية بثبات تام، الإيد اليمنى على القبضة والإيد اليسرى على الـ`handguard عبر IK للكف)
#، سيارة سوداء، بيت عربي، نخلة تمر.
- شاشة تحميل بالنسبة المضوية، وأي مجسم يفشل ما بيوقف الباقي: بيناط مكانه مكعب أحمر مكتوب عليه اسمه.
- إعدادات غرافيك: منخفض / متوسط (الافتراضي) / عالي — عبر `?g=low|medium|high`.
- ضباب (Fog) + ظلال خفيفة (متوسط: 1024 / عالي: 2048 / منخفض: بدون).
- أنيميشن: `?anim=idle|walk|run` و`?t=0.35` لتثبيت الزمن.
- اختبار: `demo/test_report.json` + `demo/test_summary.json` + لقطات `demo/shots/` (390×844) من GitHub Action «demo-test».
- تشخيص السلاح: `?shot=gun` (السلاح لحاله)، `?hide=soldier,car`، `?gpart=WeaponBody`.
- قياس FPS: افتح `demo/?g=medium&bench=1`، واقرأ `window.__demo.fpsAvg`.

## الأرقام الحالية (آخر اختبار ناجح)
- الحجم: المجموع 1.53MB (من 10.6MB خام) — soldier 0.53 / ak47 0.14 / car 0.25 / building 0.21 / palm 0.40؛ كل مجسم < 2MB والمجموع < 7MB.
- المثلثات: 64,433 · draw calls: 24 (< 40).
- الخامات: 512 WebP + Meshopt.
- الـrig (فحص فعلي: مركز الكف المُسحوب من الشبكة مقابل سطح المجسم، 24 إطار لكل أنيميشن):
  - الكف الأيسر → سطح الـhandguard: idle 1.8سم / walk 2.1سم / run 2.6سم (الحد 5.5سم).
  - الكف الأيمن → القبضة: idle 2.5سم / walk 2.5سم / run 2.7سم (الحد 4.5سم).
  - زحف السلاح نسبة للشخصية: 0.0سم وزاوية 0.0° في كل الأنيميشنات (الحد 0.5سم و0.5°).
- الشريحة السوداء القديمة: سببها غرض «Olive_Dark» الممسوك بيد الجندي الأصلي (خريطة/جراب) — صار يُحذف عند التحميل (stripHandProps، 24 مثلث).
- خامة السلاح: خامات المصدر شبه سوداء (RGB متوسط ~16/255) — صار رفع سطوع الخامات عبر material.color + إضافة تعبئة نقطية (الخشب بني واضح والحديد فولاذي).
- FPS على SwiftShader (CI بلا GPU، للمقارنة النسبية فقط): low 12 / medium 3 / high 3.

## الأهداف (مفروضة من الـAction ويتحقق منها الاختبار)
- كل مجسم < 2MB والمجموع < 7MB (بعد التحسين: خامات 512 + WebP + Meshopt + join/simplify).
- draw calls < 40 (دمج الأجزاء بنفس الخامة عبر gltf-transform join).
- السلاح ثابت على الشخصية والإيد اليمنى على القبضة واليسرى على الـhandguard، والكف يلمس السطح بفروق < 5.5سم خلال Idle/Walk/Run (`rigChecks`).
- تشخيص القطع: `gunParts` في التقرير (اسم/خامة/حجم كل قطعة من 7 قطة السلاح) — كلها ضمن الحدود (`gun_parts_ok`).

## الملفات
- `demo/index.html` — المشهد (three.js 0.160 + GLTFLoader + MeshoptDecoder من CDN).
- `demo/assets.json` — روابط المجسمات المباشرة + المصدر والرخصة + إعدادات التحسين لكل مجسم.
- `demo/assets/` — المجسمات المحسّنة (من الـAction).
- `demo/assets_manifest.json` — حجم/مثلثات/primitives/خامات/extensions قبل وبعد التحسين.
- `demo/CREDITS.md` — مصدر ورخصة كل مجسم (الجندي CC BY 4.0).
- `demo/ASSETS_NEEDED.md` — حالة كل مجسم ومصادره.
- `demo/tools/fetch_assets.py` — تنزيل + تحسين (gltf-transform) + manifest.
- `demo/tools/demo_test.mjs` — قياس FPS + لقطات (puppeteer-core، 390×844) + فحوصات.
- `demo/patch.py` — سكربت تعديل مؤقت (يُطبّق عبر Action demo-patch ثم يُحذف).
- `.github/workflows/download-assets.yml` — ينزّل ويحسّن ويعمل commit.
- `.github/workflows/demo-test.yml` — يشغّل الاختبار واللقطات ويعمل commit.
- `.github/workflows/demo-patch.yml` — يطبّق patch.py ويعمل commit ثم يشغّل demo-test.

## اللقطات (390×844)
- `?shot=char&anim=idle|walk|run` · `?shot=close&anim=idle|walk|run` (قريبة: القبضة + الـhandguard) · `?shot=gun` · `?shot=car` · `?shot=building` · `?shot=palm` · `?shot=wide`
"""
wr(README, rd_new)
print('PATCH v6 OK')
