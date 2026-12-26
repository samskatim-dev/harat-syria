# المشهد التجريبي — «حارات سوريا»

مشهد صغير مستقل (ملف واحد + 5 مجسمات GLB) للتأكد من خط أنابيب المجسمات قبل ربطها باللعبة الكاملة.

- الرابط: https://samskatim-dev.github.io/harat-syria/demo/
- المحتوى: أرض + شارع، جندي صحراوي (Desert Soldier) مرتبط العظام مع أنيميشن Idle وبـيده AK-47، سيارة سوداء، بيت عربي، نخلة تمر.
- شاشة تحميل بالنسبة المئوية، وأي مجسم يفشل ما بيوقف الباقي: بينحط مكانه مكعب أحمر مكتوب عليه اسمه.
- إعدادات غرافيك: منخفض / متوسط (الافتراضي) / عالي — عبر `?g=low|medium|high`.
- ضباب (Fog) + ظلال خفيفة (متوسط: 1024 / عالي: 2048 / منخفض: بدون).
- اختبار: `demo/test_report.json` + لقطات `demo/shots/` (390×844) من GitHub Action «demo-test».
- قياس FPS: افتح `demo/?g=medium&bench=1`، واقرأ `window.__demo.fpsAvg`.

## الملفات
- `demo/index.html` — المشهد (three.js 0.160 + GLTFLoader من CDN).
- `demo/assets.json` — روابط المجسمات المباشرة + المصدر والرخصة.
- `demo/assets/` — المجسمات المنزّلة (من الـAction).
- `demo/assets_manifest.json` — حجم وعدد مثلثات كل مجسم بعد التنزيل.
- `demo/ASSETS_NEEDED.md` — أي مجسم فشل/انستبدل/ناقص.
- `demo/tools/fetch_assets.py` — سكربت التنزيل + الإحصائيات.
- `demo/tools/demo_test.mjs` — قياس FPS + لقطات (puppeteer-core، 390×844).
- `.github/workflows/download-assets.yml` — ينزّل المجسمات ويعمل commit.
- `.github/workflows/demo-test.yml` — يشغّل الاختبار واللقطات ويعمل commit.

## اللقطات (390×844)
- `?shot=char` قريبة للشخصية ماسكة الـAK · `?shot=car` · `?shot=building` · `?shot=palm` · `?shot=wide`
