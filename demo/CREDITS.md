# CREDITS — المشهد التجريبي (demo/)

كل مجسمات مجلد `demo/assets/` مع مصدرها ورخصتها. الملفات الأصلية تُنزَّل وتُحسَّن داخل GitHub Action (`download-demo-assets`) عبر `demo/tools/fetch_assets.py` (gltf-transform: join/simplify + خامات 512 WebP + Meshopt).

| الملف | المجسم | المؤلف / المصدر | الصفحة | الرخصة | التعديلات |
|---|---|---|---|---|---|
| `assets/soldier_desert.glb` | Desert Soldier — جندي صحراوي (SkinnedMesh، 17 عظمة، Idle/Walk/Run) | vinish.dev | https://vinish.dev/free-3d-models/soldiers · ملف: https://vinish-models.pages.dev/soldiers/desert-soldier.glb | **CC BY 4.0** — https://creativecommons.org/licenses/by/4.0/ | خامات 512 + WebP، ضغط Meshopt (الهيكل والأنيميشن محفوظان) |
| `assets/ak47.glb` | AK-47 (نسخة world، 24k مثلث) | taradavies (OpenGameArt) — تكييف world من AetherRadar/operation-steel-tide | https://opengameart.org/content/ak-47-1 · https://github.com/AetherRadar/operation-steel-tide/tree/main/assets/models/steel_tide_ak74 | **CC0 1.0** للهندسة (https://creativecommons.org/publicdomain/zero/1.0/) + **MIT** لخامات المشروع المولّدة وسكربت البناء (AetherRadar/operation-steel-tide) | دمج الأجزاء (join)، تقليل مثلثات 50%، خامات 512 + WebP، Meshopt |
| `assets/car_black.glb` | Realistic Car (سيارة سوداء) | Mint | https://mint.gg/free-3d-models/black-car | **CC0 1.0** | تقليل مثلثات 40%، خامات 512 + WebP، Meshopt |
| `assets/building_arabic_house.glb` | Traditional Arabic House (بيت عربي طيني) | Mint | https://mint.gg/free-3d-models/traditional-arabic-house | **CC0 1.0** | تقليل مثلثات 40%، خامات 512 + WebP، Meshopt |
| `assets/palm_date.glb` | Date Palm Tree (نخلة تمر) | Mint | https://mint.gg/free-3d-models/date-palm-tree | **CC0 1.0** | تقليل مثلثات 55%، خامات 512 + WebP، Meshopt |

## نسبة CC BY 4.0 (إلزامية للجندي)
"Desert Soldier" by vinish.dev (https://vinish.dev/free-3d-models/), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modified: textures resized to 512×512 and re-encoded as WebP; geometry and animation compressed with Meshopt.

## ملاحظات
- AK-47 القديم اللي كان بمجلد المشهد (`gun_ak47.glb` — 65 primitive، رخصة غير محددة) انستبدل بالكامل بالـAK هذا (CC0).
- تفاصيل الأحجام وعدد المثلثات لكل ملف بعد التحسين بـ`demo/assets_manifest.json`.
- محرك العرض: three.js 0.160 (MIT) + GLTFLoader + MeshoptDecoder من CDN.
