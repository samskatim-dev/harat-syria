# ASSETS_NEEDED — المشهد التجريبي (demo/)

آخر تحديث: 2026-12-26 (أولي — قبل تشغيل الـAction)

المشهد التجريبي `demo/index.html` بيحمّل 5 مجسمات من `demo/assets/` حسب `demo/assets.json`. الـAction `download-demo-assets` بينزّل الروابط وبيعمل commit للملفات + `demo/assets_manifest.json` بالأحجام وعدد المثلثات. أي مجسم بيفشل تحميله، المشهد بيعرض مكانه مكعب أحمر مكتوب عليه اسمه (`بديل: <id>`) وبيكمّل الباقي.

| # | المجسم | الملف | الرابط المباشر | الصفحة/المصدر | الرخصة | الحالة |
|---|---|---|---|---|---|---|
| 1 | Desert Soldier (مرتبط العظام + Idle/Walk/Run) | `soldier_desert.glb` | https://vinish-models.pages.dev/soldiers/desert-soldier.glb | https://vinish.dev/free-3d-models/soldiers | CC BY 4.0 | ناطر الـAction |
| 2 | AK-47 PBR (مخفف 1.6MB) | `ak47.glb` | https://raw.githubusercontent.com/samskatim-dev/harat-syria/main/assets/gun_ak47.glb | CREDITS.md (من محمد) | غير محددة | ناطر الـAction |
| 3 | Realistic Car (سيارة سوداء) | `car_black.glb` | https://mint.gg/free-3d-models/download/black-car.glb | https://mint.gg/free-3d-models/black-car | CC0 1.0 | ناطر الـAction (بديل: assets/car_sedan.glb) |
| 4 | Traditional Arabic House (بيت عربي) | `building_arabic_house.glb` | https://mint.gg/free-3d-models/download/traditional-arabic-house.glb | https://mint.gg/free-3d-models/traditional-arabic-house | CC0 1.0 | ناطر الـAction |
| 5 | Date Palm Tree (نخلة تمر) | `palm_date.glb` | https://mint.gg/free-3d-models/download/date-palm-tree.glb | https://mint.gg/free-3d-models/date-palm-tree | CC0 1.0 | ناطر الـAction (بديل: assets/tree_palm.glb) |

## ملاحظات
- حدود الهدف: كل مجسم < 3MB، المجموع < 25MB، الشخصية < 12k مثلث، السلاح < 8k، السيارة < 15k، خامات 512–1024. القياسات الفعلية بتنكتب بـ`demo/assets_manifest.json` وبالنتيجة النهائية.
- ما في مجسم بلا رابط مباشر حالياً. إذا فشل رابط من mint.gg وقت التشغيل، الـAction بيكتب الخطأ بالـmanifest، والمشهد بيعرض المكعب البديل — والملف هذا بينحدّث بالنتيجة.
