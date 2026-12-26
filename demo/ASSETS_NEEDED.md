# ASSETS_NEEDED — المشهد التجريبي (demo/)

آخر تحديث: 2026-12-26 (v2 — تحسين المجسمات واستبدال الـAK)

المشهد التجريبي `demo/index.html` بيحمّل 5 مجسمات من `demo/assets/` حسب `demo/assets.json`. الـAction `download-demo-assets` بينزّل الروابط، يحسّنها بـgltf-transform (join/simplify + خامات 512 WebP + Meshopt)، ويعمل commit للملفات + `demo/assets_manifest.json`. أي مجسم بيفشل تحميله، المشهد بيعرض مكانه مكعب أحمر مكتوب عليه اسمه (`بديل: <id>`) وبيكمّل الباقي.

| # | المجسم | الملف | الرابط المباشر | الصفحة/المصدر | الرخصة | التحسين |
|---|---|---|---|---|---|---|
| 1 | Desert Soldier (مرتبط العظام + Idle/Walk/Run) | `soldier_desert.glb` | https://vinish-models.pages.dev/soldiers/desert-soldier.glb | https://vinish.dev/free-3d-models/soldiers | CC BY 4.0 | خامات 512 WebP + Meshopt (بلا flatten/join — عظام وأنيميشن) |
| 2 | AK-47 (CC0) — Steel Tide world | `ak47.glb` | https://raw.githubusercontent.com/AetherRadar/operation-steel-tide/main/assets/models/steel_tide_ak74/ak47_reloadable_world.glb | https://opengameart.org/content/ak-47-1 · https://github.com/AetherRadar/operation-steel-tide/tree/main/assets/models/steel_tide_ak74 | CC0 1.0 (هندسة) + MIT (خامات مولّدة) | join + simplify 50% + خامات 512 WebP + Meshopt |
| 3 | Realistic Car (سيارة سوداء) | `car_black.glb` | https://mint.gg/free-3d-models/download/black-car.glb | https://mint.gg/free-3d-models/black-car | CC0 1.0 | join + simplify 40% + خامات 512 WebP + Meshopt |
| 4 | Traditional Arabic House (بيت عربي) | `building_arabic_house.glb` | https://mint.gg/free-3d-models/download/traditional-arabic-house.glb | https://mint.gg/free-3d-models/traditional-arabic-house | CC0 1.0 | join + simplify 40% + خامات 512 WebP + Meshopt |
| 5 | Date Palm Tree (نخلة تمر) | `palm_date.glb` | https://mint.gg/free-3d-models/download/date-palm-tree.glb | https://mint.gg/free-3d-models/date-palm-tree | CC0 1.0 | join + simplify 55% + خامات 512 WebP + Meshopt |

## ملاحظات
- حدود الهدف: كل مجسم < 2MB، المجموع < 7MB، draw calls < 40، خامات 512، ضغط Meshopt. القياسات الفعلية بـ`demo/assets_manifest.json` وبـ`demo/test_report.json` (checks).
- الـAK القديم (من محمد، رخصة غير محددة، 65 primitive) انستبدل بالكامل.
- ما في مجسم بلا رخصة موثقة أو بلا رابط مباشر.
