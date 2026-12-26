# المشهد التجريبي — «حارات سوريا»

مشهد صغير مستقل (ملف واحد + 5 مجسمات GLB) للتأكد من خط أنابيب المجسمات قبل ربطها باللعبة الكاملة.

- الرابط: https://samskatim-dev.github.io/harat-syria/demo/
- المحتوى: أرض + شارع، جندي صحراوي (Desert Soldier) مرتبط العظام مع أنيميشن Idle/Walk/Run وبـيده AK-47 (مربوط بعظمة الإيد اليمين، والإيد اليسرى ماسكة المقدمة عبر IK)، سيارة سوداء، بيت عربي، نخلة تمر.
- شاشة تحميل بالنسبة المئوية، وأي مجسم يفشل ما بيوقف الباقي: بينحط مكانه مكعب أحمر مكتوب عليه اسمه.
- إعدادات غرافيك: منخفض / متوسط (الافتراضي) / عالي — عبر `?g=low|medium|high`.
- ضباب (Fog) + ظلال خفيفة (متوسط: 1024 / عالي: 2048 / منخفض: بدون).
- أنيميشن: `?anim=idle|walk|run` و`?t=0.35` لتثبيت الزمن.
- اختبار: `demo/test_report.json` + لقطات `demo/shots/` (390×844) من GitHub Action «demo-test».
- قياس FPS: افتح `demo/?g=medium&bench=1`، واقرأ `window.__demo.fpsAvg`. قياسات `calls` و`rigChecks` بالـreport.

## الأهداف (مفروضة من الـAction ويتحقق منها الاختبار)
- كل مجسم < 2MB والمجموع < 7MB (بعد التحسين: خامات 512 + WebP + Meshopt + join/simplify).
- draw calls < 40 (دمج الأجزاء بنفس الخامة عبر gltf-transform join).
- السلاح ثابت بالإيد اليمين وبلا اختراق، والإيد اليسرى على المقدمة بفروق < 7سم خلال Idle/Walk/Run (فحص آلي: `rigChecks`).

## الملفات
- `demo/index.html` — المشهد (three.js 0.160 + GLTFLoader + MeshoptDecoder من CDN).
- `demo/assets.json` — روابط المجسمات المباشرة + المصدر والرخصة + إعدادات التحسين لكل مجسم.
- `demo/assets/` — المجسمات المحسّنة (من الـAction).
- `demo/assets_manifest.json` — حجم/مثلثات/primitives/خامات/extensions قبل وبعد التحسين.
- `demo/CREDITS.md` — مصدر ورخصة كل مجسم (الجندي CC BY 4.0).
- `demo/ASSETS_NEEDED.md` — حالة كل مجسم ومصادره.
- `demo/tools/fetch_assets.py` — تنزيل + تحسين (gltf-transform) + manifest.
- `demo/tools/demo_test.mjs` — قياس FPS + لقطات (puppeteer-core، 390×844) + فحوصات.
- `.github/workflows/download-assets.yml` — ينزّل ويحسّن ويعمل commit.
- `.github/workflows/demo-test.yml` — يشغّل الاختبار واللقطات ويعمل commit.

## اللقطات (390×844)
- `?shot=char&anim=idle|walk|run` قريبة للشخصية والـAK · `?shot=car` · `?shot=building` · `?shot=palm` · `?shot=wide`
